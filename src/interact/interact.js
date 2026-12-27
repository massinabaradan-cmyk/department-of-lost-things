// Picking things up, carrying, throwing, poking. Items are never glued to a hand: each hand pulls with a limited force,
// so weight is something you feel. Heavy things sag, lag, need both hands, or need a friend.
import * as THREE from 'three';
import { CFG } from '../core/config.js';
import { G } from '../core/g.js';
import { HITS } from '../physics/physics.js';
const H = CFG.hold, v = () => new THREE.Vector3(), q = () => new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
let nextId = 1;
/** A physical thing. `body` is Rapier, `object` is Three. Create with interact.addItem. */
export class Item {
  constructor(o) { Object.assign(this, { holders: [], owner: null, data: {}, locked: false, asleep: false, sized: 1 }, o); this.pos = v(); this.quat = q(); this.vel = v(); }
  get held() { return this.holders.length > 0; }
  get mine() { return !G.net?.online || this.owner === G.net.id || (this.owner == null && G.net.isHost); }
  /** Tell the other players that it.data changed. */
  sync() { G.net?.sendItemData?.(this); }
  read() { const t = this.body.translation(), r = this.body.rotation(); this.pos.set(t.x, t.y, t.z); this.quat.set(r.x, r.y, r.z, r.w); const l = this.body.linvel(); this.vel.set(l.x, l.y, l.z); }
  setPose(p, r) { this.body.setTranslation(p, true); if (r) this.body.setRotation(r, true); this.read(); this.object.position.copy(this.pos); this.object.quaternion.copy(this.quat); }
}
export class Interact {
  constructor() { this.items = new Map(); this.mechs = new Map(); this.pokables = new Set(); this.hold = [null, null]; this.hover = [null, null]; this.charge = 0; G.physics.pre.add((dt) => this.drive(dt)); }
  clear() { for (const i of [...this.items.values()]) this.removeItem(i, true); this.items.clear(); this.mechs.clear(); this.pokables.clear(); this.hold = [null, null]; }
  /**
   * addItem({ id?, defId, def, object, shapes:[{box|cyl|ball|hull, at?, rot?}], mass, pos, quat, surface, friction, bounce })
   * object's origin is the body's origin.
   */
  addItem(o) {
    const P = G.physics, id = o.id ?? `i${nextId++}`, body = P.body('dynamic', o.pos, o.quat, { damp: o.damp ?? .12, spin: o.spin ?? .5, ccd: (o.mass ?? 1) < 4 }), it = new Item({ surface: 'plastic', ...o, id, body });
    const share = (o.mass ?? 1) / o.shapes.length; it.mass = o.mass ?? 1;
    it.colliders = o.shapes.map((s) => P.collider(s, s.at ?? [0, 0, 0], s.rot ? new THREE.Quaternion().setFromEuler(new THREE.Euler(...s.rot)) : undefined, { body, mass: share, grp: HITS.prop, friction: o.friction ?? .7, bounce: o.bounce ?? .15, meta: { item: it, surface: it.surface } }));
    (o.parent ?? G.level?.group ?? G.scene).add(o.object); it.read(); it.object.position.copy(it.pos); it.object.quaternion.copy(it.quat); this.items.set(id, it); G.events.emit('item:add', it); return it;
  }
  removeItem(it, quiet = false) { for (const h of [...it.holders]) if (h.local) this.release(h.i, true); it.onRemove?.(it); it.object.removeFromParent(); G.physics.remove(it.body); this.items.delete(it.id); if (!quiet) G.events.emit('item:remove', it); }
  setGroups(it, held) { for (const c of it.colliders) c.setCollisionGroups(held ? HITS.held : HITS.prop); }

  // ------------------------------------------------------------ hands
  update(dt) {
    if (this.idle) { this.seen = this.seenPoke = null; for (const i of [0, 1]) if (this.hold[i]) this.release(i, true); for (const p of [...this.pokables]) if (p.menu) this.poke(p); } else { if (G.xr) for (let i = 0; i < 2; i++) this.updateXRHand(i, dt); else this.updateDesktop(dt); for (const p of [...this.pokables]) this.poke(p); }
    for (const m of [...this.mechs.values()]) m.update(dt);
    for (const it of this.items.values()) { it.read(); if (it.remote && !it.mine) it.remote(dt); it.object.position.copy(it.pos); it.object.quaternion.copy(it.quat); it.tick?.(it, dt); if (it.pos.y < (G.level?.killY ?? -30)) { const s = it.home ?? G.player.safe; it.body.setLinvel({ x: 0, y: 0, z: 0 }, true); it.setPose({ x: s.x, y: s.y + .3, z: s.z }); } }
  }
  updateXRHand(i) {
    const h = G.player.hands[i], held = this.hold[i];
    if (held) { if (h.grip < .35) this.release(i); else { this.follow(i); if (h.trigger > .6 && !h.trig) { h.trig = true; this.use(i); } } if (h.trigger < .3) h.trig = false; return; }
    const c = h.climb ? null : this.nearest(h.pos, .1); if (c !== this.hover[i]) { this.hover[i] = c; if (c) G.input.haptic(i, .12, 12); }
    if (h.grip > .6 && !h.wasGrip && c) this.grab(i, c.target, c.point); h.wasGrip = h.grip > .5; h.trig = h.trigger > .6;
  }
  nearest(p, r) {
    let best = null; G.physics.overlap(p, r + CFG.player.handR, (c, m) => {
      const t = m.item ?? m.mech; if (!t || t.locked === 'hard' || t.noGrab) return; const pr = c.projectPoint(p, true); const d = pr ? Math.hypot(pr.point.x - p.x, pr.point.y - p.y, pr.point.z - p.z) : 0; const score = d + (m.item ? Math.min(.04, m.item.mass * .001) : -.02);
      if (!best || score < best.score) best = { target: t, score, point: p.clone() };
    }); return best;
  }
  look(max = CFG.player.reach) { // desktop crosshair
    const p = G.player, d = p.forward(); const skip = (c) => { const m = G.physics.info(c); return !(m.item && this.hold.includes(m.item)); };
    const hit = G.physics.ray(p.head, d, max, HITS.castGrab, skip); if (hit && (hit.info.item || hit.info.mech)) return { target: hit.info.item ?? hit.info.mech, point: hit.pos, t: hit.t };
    const fat = G.physics.sweep(p.head, p.head.clone().addScaledVector(d, max), .07, HITS.castGrab, (c) => { const m = G.physics.info(c); return !!(m.item || m.mech) && skip(c); }); if (fat && G.physics.clear(p.head, fat.pos)) return { target: fat.info.item ?? fat.info.mech, point: fat.pos.clone(), t: fat.t * max };
    return null;
  }
  updateDesktop(dt) {
    const I = G.input, p = G.player, M = I.mouse; const seen = I.locked ? this.look() : null; const poked = I.locked ? this.lookPoke() : null; this.seen = seen; this.seenPoke = poked && (!seen || poked.t < seen.t) ? poked : null;
    [[1, 'l'], [0, 'r']].forEach(([i, b]) => {
      const h = p.hands[i], down = M[b + 'p'], up = M[b + 'r'], held = this.hold[i];
      if (held) {
        if (held.isMech) { // hand rides the look ray, at the distance it grabbed
          h.reach = p.head.clone().addScaledVector(p.forward(), h.reachDist); this.follow(i); if (up || !M[b]) { const quick = G.time - h.grabT < .22; this.release(i); if (quick) held.tap?.(); } return;
        }
        if (h.reachT && G.time > h.reachT) { h.reach = null; h.reachT = 0; }
        this.follow(i);
        if (down) { h.chargeT = G.time; } if (h.chargeT && M[b]) this.charge = Math.min(1, (G.time - h.chargeT) / .8);
        if (up && h.chargeT) { const k = Math.min(1, (G.time - h.chargeT) / .8); h.chargeT = 0; this.charge = 0; const power = k < .16 ? 0 : 2.5 + k * 8.5; this.release(i, false, power ? p.forward().add(new THREE.Vector3(0, .13, 0)).normalize().multiplyScalar(power).add(p.vel) : p.vel.clone()); }
        return;
      }
      h.chargeT = 0;
      if (h.reach && !h.reachT) h.reach = null; if (h.reachT && G.time > h.reachT) { h.reach = null; h.reachT = 0; }
      if (down) {
        if (this.seenPoke) { h.reach = poked.point.clone(); h.reachT = G.time + .16; poked.target.press?.({ hand: h, uv: poked.uv, point: poked.point }); return; }
        const other = this.hold[1 - i]; // the free hand can take hold of what the other one already carries
        if (other && !other.isMech && (!seen || seen.target.isMech === undefined && seen.t > .9 || other.mass > 12)) { const side = new THREE.Vector3(i ? .2 : -.2, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw); this.grab(i, other, this.surfacePoint(other, other.pos.clone().add(side))); return; }
        if (seen) { h.grabT = G.time; h.reachDist = Math.max(.35, seen.t); this.grab(i, seen.target, seen.point); } else { h.reach = p.head.clone().addScaledVector(p.forward(), .8); h.reachT = G.time + .12; }
      }
    });
    if (I.hit('KeyE')) { const i = this.hold[1] && !this.hold[1].isMech ? 1 : this.hold[0] && !this.hold[0].isMech ? 0 : -1; if (seen?.target.isMech) seen.target.tap?.(); else if (i >= 0) this.use(i); }
  }
  surfacePoint(it, p) { let b = null, bd = 1e9; for (const c of it.colliders) { const q = c.projectPoint(p, true); if (!q) continue; const w = new THREE.Vector3(q.point.x, q.point.y, q.point.z), d = w.distanceTo(p); if (d < bd) { bd = d; b = w; } } return b ?? it.pos.clone(); }
  use(i) { const it = this.hold[i]; if (!it || it.isMech) return; it.use?.(it, G.player.hands[i]); G.events.emit('item:use', { item: it, hand: i }); }
  grab(i, t, point) {
    const h = G.player.hands[i]; if (t.canGrab && !t.canGrab(h)) return false; h.busy = t; h.closed = true;
    if (t.isMech) { this.hold[i] = t; t.grabStart(h, point); G.input.haptic(i, .3, 20); return true; }
    if (t.asleep) t.wake?.(); const inv = t.quat.clone().invert(); t.read();
    // remember where on the thing the hand is, so nothing snaps
    const rec = { i, local: true, player: G.net?.id ?? null, p: point.clone().sub(t.pos).applyQuaternion(inv), q: h.quat.clone().invert().multiply(t.quat), ease: 0, hp: h.pos, hq: h.quat, reach: 0 };
    if (!G.xr) { rec.p.multiplyScalar(.6); }
    t.holders.push(rec); t.owner = G.net?.id ?? null; this.hold[i] = t; this.setGroups(t, true); t.body.wakeUp(); t.body.setGravityScale(1, true); if (!G.xr) { h.reach = point.clone(); h.reachT = G.time + .1; }
    t.onGrab?.(t, h); G.input.haptic(i, Math.min(.8, .25 + t.mass * .03), 22); G.events.emit('item:grab', { item: t, hand: i, pos: point }); return true;
  }
  release(i, silent = false, throwVel = null) {
    const t = this.hold[i], h = G.player.hands[i]; if (!t) return; this.hold[i] = null; h.busy = null; h.closed = false; h.reach = null; h.reachT = 0; if (t.isMech) { t.grabEnd(h); return; }
    t.holders = t.holders.filter((r) => !(r.local && r.i === i)); if (t.holders.length) { G.events.emit('item:regrip', { item: t }); return; } this.setGroups(t, false);
    if (!silent) { const vel = throwVel ?? G.player.handVelocity(i).multiplyScalar(H.throwGain), w = throwVel ? v().set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(3) : G.player.handSpin(i);
      const cap = Math.min(H.maxThrow, 60 / Math.max(1, t.mass) + 1.2); if (vel.length() > cap) vel.setLength(cap); if (w.length() > 14) w.setLength(14); t.body.setLinvel(vel, true); t.body.setAngvel(w, true); t.vel.copy(vel); t.thrownAt = G.time; G.events.emit('item:release', { item: t, hand: i, speed: vel.length() }); t.onRelease?.(t, h, vel); }
  }
  follow(i) { const t = this.hold[i], h = G.player.hands[i]; if (t.isMech) { t.grabMove(h); return; } const r = t.holders.find((x) => x.local && x.i === i); if (!r) { this.hold[i] = null; h.busy = null; h.closed = false; return; }
    if (!t.held) return; const gp = r.p.clone().applyQuaternion(t.quat).add(t.pos); const d = gp.distanceTo(h.pos); r.reach = d; if (r.ease < 1) return; if (d > (G.xr ? H.breakDist : 1.7)) this.release(i); }
  /** Physics step: pull held things toward the hands holding them. Runs only for items this player simulates. */
  drive(dt) {
    for (const t of this.items.values()) {
      if (!t.held || !t.mine) continue; const B = t.body, pos = v().copy(B.translation()), rot = q().copy(B.rotation()), n = t.holders.length; const want = v(), wr = q();
      for (const r of t.holders) r.ease = Math.min(1, r.ease + dt * 7);
      const a = t.holders[0], b = t.holders[1]; const hq = (r) => q().copy(r.hq).multiply(r.q);
      if (n > 1) { const pa = a.p.clone().applyQuaternion(rot), pb = b.p.clone().applyQuaternion(rot), l1 = pb.clone().sub(pa), l2 = v().copy(b.hp).sub(a.hp); wr.copy(rot); if (l1.length() > .08 && l2.length() > .08) wr.premultiply(q().setFromUnitVectors(l1.normalize(), l2.normalize())); wr.slerp(hq(a), .08); } else wr.copy(hq(a));
      for (const r of t.holders) want.add(v().copy(r.hp).sub(r.p.clone().applyQuaternion(rot))); want.divideScalar(n);
      const F = H.force * n * (t.strength ?? 1), lv = v().copy(B.linvel()), dv = want.sub(pos).multiplyScalar(Math.min(1 / dt, 32) * (.25 + .75 * a.ease)); if (dv.length() > 16) dv.setLength(16); dv.sub(lv); const m = F / t.mass * dt, g = CFG.gravity * dt; dv.y += g;
      // enough strength to carry it? Then the weight comes first and the rest of the strength moves it: a load must not sag just because it also goes sideways
      if (dv.length() > m) { if (m > g) { dv.y -= g; dv.normalize(); const k = dv.y * g; dv.multiplyScalar(Math.sqrt(k * k + m * m - g * g) - k); dv.y += g; } else dv.setLength(m); } B.setLinvel(lv.add(dv), true);
      const dq = wr.multiply(rot.invert()); if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w); const s = Math.sqrt(Math.max(0, 1 - dq.w * dq.w)), ang = 2 * Math.acos(Math.min(1, dq.w)), w = s > 1e-4 ? v().set(dq.x / s, dq.y / s, dq.z / s).multiplyScalar(ang * Math.min(1 / dt, 26) * a.ease) : v(); if (w.length() > 22) w.setLength(22); const av = v().copy(B.angvel()), dw = w.sub(av), mt = H.torque * n / Math.max(.05, t.mass * .06) * dt; if (dw.length() > mt) dw.setLength(mt); B.setAngvel(av.add(dw), true);
    }
  }
  /** Force the owner's simulation to use another player's hand as a holder. Used by net. */
  setRemoteHolders(it, list) { it.holders = it.holders.filter((h) => h.local).concat(list); this.setGroups(it, it.holders.length > 0); }

  // ------------------------------------------------------------ poking: buttons and screens
  /** pokable: { object (Object3D whose +Z faces the player), w, h, depth?, press({hand, uv, point}), hoverable? } */
  addPokable(p) { this.pokables.add(p); return p; }
  poke(p) {
    if (!p.object.visible || (p.enabled && !p.enabled())) return; p.object.updateWorldMatrix(true, false); if (p.object.matrixWorld.elements[12] !== undefined) { const e = p.object.matrixWorld.elements, d = (e[12] - G.player.head.x) ** 2 + (e[13] - G.player.head.y) ** 2 + (e[14] - G.player.head.z) ** 2; if (d > 9 + p.w * p.w) return; }
    if (!G.xr) return; const inv = p.object.matrixWorld.clone().invert(); p.st ??= [1, 1];
    for (const h of G.player.hands) { if (h.busy) continue; const l = h.pos.clone().add(v().set(0, 0, -.05).applyQuaternion(h.quat)).applyMatrix4(inv), inX = Math.abs(l.x) < p.w / 2 + .02 && Math.abs(l.y) < p.h / 2 + .02; const R = CFG.player.handR + .012; const z = l.z; if (inX && z < R && z > -.12 && p.st[h.i] === 0) { p.st[h.i] = 1; G.input.haptic(h.i, .5, 18); p.press({ hand: h, uv: [THREE.MathUtils.clamp(l.x / p.w + .5, 0, 1), THREE.MathUtils.clamp(l.y / p.h + .5, 0, 1)], point: h.pos.clone() }); } else if (z > R + .025 || !inX) p.st[h.i] = 0; }
  }
  lookPoke() { let best = null; const o = G.player.head, d = G.player.forward(); for (const p of this.pokables) { if (!p.object.visible || (p.enabled && !p.enabled())) continue; p.object.updateWorldMatrix(true, false); const inv = p.object.matrixWorld.clone().invert(), a = o.clone().applyMatrix4(inv), b = d.clone().transformDirection(inv); if (b.z > -.05 || a.z < 0) continue; const s = v().setFromMatrixScale(p.object.matrixWorld).x || 1, t = -a.z / b.z; const x = a.x + b.x * t, y = a.y + b.y * t; if (Math.abs(x) > p.w / 2 || Math.abs(y) > p.h / 2) continue; const point = v().set(x, y, 0).applyMatrix4(p.object.matrixWorld), dist = point.distanceTo(o); if (dist > (p.range ?? 2.6) || (best && best.t < dist) || !G.physics.clear(o, point.clone().addScaledVector(d, -.12 * s))) continue; best = { target: p, point, t: dist, uv: [x / p.w + .5, y / p.h + .5] }; } return best; }
}
