// How you move. In VR your arms are your legs: hands grip whatever they touch and the body goes the other way.
// On desktop the same body, collision and hands are driven by WASD, with hands planted for you.
//
// Written from scratch for this game. The idea (hands stick, body reacts, let go to launch) is the one
// arm-locomotion games share; the solver below is a swept collide-and-slide on Rapier.
import * as THREE from 'three';
import { CFG } from '../core/config.js';
import { G } from '../core/g.js';
import { HITS, RAPIER } from '../physics/physics.js';
const C = CFG.player, Y = new THREE.Vector3(0, 1, 0), v = () => new THREE.Vector3();
let BALLS = [{ off: [0, 0, 0], r: C.headR }, { off: [0, -C.bodyDrop, 0], r: C.bodyR }];
const SMALL = { headR: C.headR, bodyR: C.bodyR, bodyDrop: C.bodyDrop, eye: C.eye, handR: C.handR, armLen: C.armLen, maxStep: C.maxStep, unstick: C.unstick };
const clampV = (x) => Math.max(-.6, Math.min(.6, Math.atan2(Math.sin(x), Math.cos(x))));
export class Player {
  constructor(camera) {
    this.camera = camera; this.rig = new THREE.Group(); this.rig.add(camera);
    this.origin = v(); this.yaw = 0; this.pitch = 0; this.head = v(); this.headQuat = new THREE.Quaternion(); this.vel = v();
    this.hands = [0, 1].map((i) => ({ i, side: i ? 'right' : 'left', pos: v(), quat: new THREE.Quaternion(), target: v(), raw: v(), touching: false, normal: v(), surface: null, climb: null, grip: 0, trigger: 0, vel: v(), hist: [], plant: null, reach: null, swing: 0, tapped: 0 }));
    this.hist = []; this.grounded = false; this.air = 0; this.safe = v(); this.safeT = 0; this.frozen = false; this.assist = false; this.speedMul = 1; this.stride = 0; this.turnReady = true; this.phase = 0;
    this.moveMode = 'desktop'; this.size = 1; this.dash = null; this.ghost = null;
  }
  /** Grow or shrink the whole body: 1 is a monkey. In a headset the room shrinks or grows round you instead. */
  setSize(s) { if (s === this.size) return; this.size = s; for (const k in SMALL) C[k] = SMALL[k] * s; BALLS = [{ off: [0, 0, 0], r: C.headR }, { off: [0, -C.bodyDrop, 0], r: C.bodyR }]; if (this.bodiesIn && this.bodiesIn === G.physics.world) { G.physics.remove(this.body); for (const h of this.hands) G.physics.remove(h.body); } this.bodiesIn = null; this.rig.scale.setScalar(s); }
  /** Where the headset is, in the tracked space of this body's size. */
  tracked() { return G.input.head.pos.clone().multiplyScalar(this.size); }
  /** Put the player's feet at p looking along yaw. */
  teleport(p, yaw = this.yaw) {
    const x = Array.isArray(p) ? p[0] : p.x, y = Array.isArray(p) ? p[1] : p.y, z = Array.isArray(p) ? p[2] : p.z;
    this.head.set(x, y + C.eye + .02, z); this.vel.set(0, 0, 0); this.hist.length = 0;
    if (G.xr) { const e = new THREE.Euler().setFromQuaternion(G.input.head.quat, 'YXZ'); this.yaw = yaw - e.y; this.origin.copy(this.head).sub(this.tracked().applyAxisAngle(Y, this.yaw)); } else { this.yaw = yaw; this.pitch = 0; this.origin.copy(this.head); }
    for (const h of this.hands) { h.climb = null; h.touching = false; h.plant = null; h.pos.copy(this.head); h.pos.y -= .1; h.hist.length = 0; }
    this.safe.copy(this.head); this.buildBodies(); for (const h of this.hands) h.body?.setTranslation(h.pos, false); this.body?.setTranslation(this.head, false); this.syncRig();
  }
  buildBodies() { // small kinematic balls so that hands and body shove loose props
    if (this.bodiesIn === G.physics.world) return; this.bodiesIn = G.physics.world; const P = G.physics;
    for (const h of this.hands) { h.body = P.body('kinematic', h.pos); h.col = P.collider({ ball: C.handR }, [0, 0, 0], undefined, { grp: HITS.hand, body: h.body }); h.col.setEnabled(false); h.solid = false; }
    this.body = P.body('kinematic', this.head); P.collider({ ball: C.bodyR }, [0, -C.bodyDrop, 0], undefined, { grp: HITS.body, body: this.body });
  }
  syncRig() { this.rig.position.copy(this.origin); this.rig.rotation.y = this.yaw; if (!G.xr) { this.rig.position.copy(this.head); this.camera.position.set(0, 0, 0); this.camera.rotation.set(this.pitch + (this.jolt ?? 0), 0, this.roll ?? 0, 'YXZ'); this.headQuat.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ')); } else this.headQuat.setFromAxisAngle(Y, this.yaw).multiply(G.input.head.quat); }
  forward(out = v()) { return out.set(0, 0, -1).applyQuaternion(this.headQuat); }
  update(dt) {
    if (!G.physics || dt <= 0) return;
    if (this.ghost) { this.ghost(dt); this.realVel = v(); this.syncRig(); for (const h of this.hands) { h.pos.copy(this.head); h.grip = G.xr ? G.input.hands[h.i].grip : 0; } return; }
    const before = this.head.clone();
    if (this.dash && (this.dash.t -= dt) <= 0) this.dash = null;
    if (this.frozen) this.vel.set(0, 0, 0);
    if (G.xr) this.updateXR(dt); else this.updateDesktop(dt);
    this.realVel = this.head.clone().sub(before).divideScalar(dt);
    if (this.grounded) { this.air = 0; this.safeT += dt; if (this.safeT > 1) { this.safeT = 0; this.safe.copy(this.head); } } else this.air += dt;
    if (this.head.y < (G.level?.killY ?? -30) || !Number.isFinite(this.head.y)) { const s = this.safe.clone(); s.y -= C.eye - .1; this.teleport(s, this.yaw); G.events.emit('player:rescued'); }
    this.syncRig();
    for (const h of this.hands) { h.hist.push({ p: h.pos.clone(), q: h.quat.clone(), dt }); if (h.hist.length > 8) h.hist.shift(); h.body?.setNextKinematicTranslation(h.pos); const sp = h.hist.length > 1 ? h.pos.distanceTo(h.hist[h.hist.length - 2].p) / dt : 0; h.speed = sp; /* open, slow hands reach through small things so they can be picked up; fists and slaps hit */ if (h.grip < .5) h.fistT = 0; else h.fistT = (h.fistT ?? 0) + dt; const solid = !h.busy && (G.xr ? sp - this.vel.length() > 2.6 || h.fistT > .15 : !!h.punch); if (h.col && h.solid !== solid) { h.solid = solid; h.col.setEnabled(solid); } }
    this.body?.setNextKinematicTranslation(this.head);
  }
  /** Average speed of a hand over the last few frames; used for throwing. */
  handVelocity(i, out = v()) { const H = this.hands[i].hist; if (H.length < 2) return out.set(0, 0, 0); let best = 0; out.set(0, 0, 0); const d = v();
    for (let k = Math.max(1, H.length - 5); k < H.length - 1; k++) { d.subVectors(H[k + 1].p, H[k - 1].p).divideScalar(H[k + 1].dt + H[k].dt); if (d.length() > best) { best = d.length(); out.copy(d); } } if (H.length === 2) out.subVectors(H[1].p, H[0].p).divideScalar(H[1].dt); return out; }
  handSpin(i, out = v()) { const H = this.hands[i].hist; if (H.length < 4) return out.set(0, 0, 0); const a = H[H.length - 4], b = H[H.length - 1], q = b.q.clone().multiply(a.q.clone().invert()); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); const s = Math.sqrt(Math.max(1e-9, 1 - q.w * q.w)), ang = 2 * Math.acos(Math.min(1, q.w)), t = b.dt * 3; return out.set(q.x / s, q.y / s, q.z / s).multiplyScalar(ang / t); }

  // ---------------------------------------------------------------- VR
  updateXR(dt) {
    for (const h of this.hands) h.view = null;
    const I = G.input, W = (l, out) => out.copy(l).applyAxisAngle(Y, this.yaw).add(this.origin);
    // turning, about the head
    const st = I.hands[1].stick.x; if (Math.abs(st) > .7 && this.turnReady && !this.frozen) { this.turnReady = false; this.turn(-Math.sign(st) * C.snapTurn); } else if (Math.abs(st) < .4) this.turnReady = true;
    const want = W(this.tracked(), v());
    const sh = v();
    for (const h of this.hands) {
      const s = I.hands[h.i]; h.grip = s.grip; h.trigger = s.trigger; h.was = h.touching; h.seen = s.tracked;
      if (!s.tracked) { h.touching = false; h.climb = null; h.push = null; h.quat.copy(this.headQuat); h.local = null; continue; }
      h.quat.setFromAxisAngle(Y, this.yaw).multiply(s.quat); h.local = s.pos.clone().multiplyScalar(this.size);
      this.resolveHand(h, this.armTarget(h, want, sh));
    }
    const touching = this.hands.filter((h) => h.touching), climbing = touching.filter((h) => h.climb);
    const move = v();
    if (this.dash && !this.frozen) { this.vel.x = this.dash.x; this.vel.z = this.dash.z; this.vel.y = Math.max(-C.maxFall, this.vel.y - CFG.gravity * dt); move.copy(this.vel).multiplyScalar(dt); } else if (touching.length && !this.frozen) {
      const use = climbing.length ? climbing : touching; for (const h of use) move.add(h.push); move.divideScalar(use.length);
      if (move.length() > C.maxStep) move.setLength(C.maxStep);
      this.vel.set(0, 0, 0);
    } else if (!this.frozen) {
      if (this.hands.some((h) => h.was)) this.launch();
      this.vel.y = Math.max(-C.maxFall, this.vel.y - CFG.gravity * dt); this.vel.multiplyScalar(1 - C.airDrag * dt);
      if (this.assist) { const a = I.hands[0].stick; if (a.length() > .2) { const e = new THREE.Euler().setFromQuaternion(this.headQuat, 'YXZ'); const d = v().set(a.x, 0, a.y).applyAxisAngle(Y, e.y).multiplyScalar(2.2); this.vel.x += (d.x - this.vel.x) * Math.min(1, dt * 8); this.vel.z += (d.z - this.vel.z) * Math.min(1, dt * 8); } }
      move.copy(this.vel).multiplyScalar(dt);
    }
    // the real head may have moved too; both go through the same swept solver
    const p = this.head.clone(), delta = want.clone().sub(this.head).add(move); if (delta.length() > 2.5) { this.origin.add(this.head).sub(want); return; }
    const o0 = this.origin.clone();
    this.settle(p, delta, dt, touching.length > 0);
    this.origin.add(p).sub(want); this.head.copy(p);
    // speed of the body itself (not of a leaning head), for launches
    this.hist.push({ d: this.origin.clone().sub(o0), dt }); let t = 0; for (const h of this.hist) t += h.dt; while (t > C.velWindow && this.hist.length > 2) t -= this.hist.shift().dt;
    // hands end the frame where the arms really are, still kept out of walls
    for (const h of this.hands) if (h.local) {
      const to = this.armTarget(h, this.head, sh); h.target.copy(to); if (h.climb) { h.pos.copy(this.climbPoint(h)); if (h.pos.distanceTo(to) > C.unstick) h.climb = null; continue; }
      const hit = G.physics.sweep(h.pos, to, C.handR); if (hit) { h.pos.copy(hit.pos).addScaledVector(hit.normal, .002); if (h.pos.distanceTo(to) > C.unstick && G.physics.clear(this.head, to)) h.pos.copy(to); if (h.pos.distanceTo(this.head) > C.armLen * 1.5) h.pos.copy(this.head); } else h.pos.copy(to);
    } else { h.pos.copy(this.head).add(sh.set(h.i ? .25 : -.25, -.3, -.1).applyAxisAngle(Y, this.yaw)); }
  }
  armTarget(h, head, tmp) { const t = h.raw.copy(h.local).applyAxisAngle(Y, this.yaw).add(this.origin); tmp.copy(head); tmp.y -= .16; const d = t.clone().sub(tmp); if (d.length() > C.armLen) t.copy(tmp).add(d.setLength(C.armLen)); return t.clone(); }
  climbPoint(h) { const c = h.climb; return c.obj ? c.p.clone().applyMatrix4(c.obj.matrixWorld) : c.p; }
  /** Work out what a hand touches on its way to `to`, and how far that shoves the body. */
  resolveHand(h, to) {
    h.push = null; const P = G.physics;
    if (h.climb && (h.grip < .4 || h.busy)) h.climb = null;
    if (h.busy?.isMech) { h.pos.copy(to); h.touching = false; h.push = null; return; } // a hand on a wheel or a lever goes where the machine lets it, it does not push the body off
    if (h.climb) { h.touching = true; h.push = this.climbPoint(h).clone().sub(to); return; }
    if (h.grip > .6 && !h.busy && !h.gripUsed) { const c = this.findClimb(h.pos); if (c) { h.climb = c; h.gripUsed = true; h.touching = true; h.push = this.climbPoint(h).clone().sub(to); G.events.emit('hand:climb', { hand: h, surface: c.surface }); return; } }
    if (h.grip < .4) h.gripUsed = false;
    // lean a little into whatever we are already touching, so a resting hand stays in contact instead of buzzing
    const reach = to.clone(); if (h.was && h.normal.lengthSq() > .5) reach.addScaledVector(h.normal, -.014); else reach.y -= CFG.gravity * G.dt * G.dt * 2;
    const hit = P.sweep(h.pos, reach, C.handR);
    if (!hit) { h.touching = false; return; }
    const speed = h.pos.distanceTo(to) / Math.max(G.dt, 1e-3), contact = hit.pos.clone(), slip = hit.info.slip ?? C.slip;
    if (slip > 0) { const rest = to.clone().sub(contact); rest.addScaledVector(hit.normal, -rest.dot(hit.normal)).multiplyScalar(slip); const s = P.sweep(contact.clone().addScaledVector(hit.normal, .003), contact.clone().addScaledVector(hit.normal, .003).add(rest), C.handR); if (!s) contact.add(rest); }
    h.touching = true; h.normal.copy(hit.normal); h.surface = hit.info.surface ?? 'default'; h.push = contact.sub(to);
    const into = h.push.dot(hit.normal); if (into < 0 && hit.normal.y < .5) h.push.addScaledVector(hit.normal, -into);   // walls push, they never pull
    if (hit.info.mech?.push) { hit.info.mech.push(contact, h.push); h.push.multiplyScalar(hit.info.mech.locked || hit.info.mech.closed ? 1 : .35); }
    if (!h.was) this.tap(h, speed);
  }
  tap(h, speed) { h.tapped = G.time; G.events.emit('hand:contact', { hand: h, surface: h.surface, speed, pos: h.pos }); }
  findClimb(p) { let best = null; G.physics.overlap(p, C.handR + .05, (c, m) => { if (m.climb && !best) best = { surface: m.surface, obj: m.climbObj ?? null, p: p.clone() }; }, HITS.castWorld); if (best?.obj) best.p.applyMatrix4(best.obj.matrixWorld.clone().invert()); return best; }
  launch() { const d = v(); let t = 0; for (const h of this.hist) { d.add(h.d); t += h.dt; } if (t <= 0) return; d.divideScalar(t); const s = d.length(); if (s > C.launchMin) d.multiplyScalar(Math.min(C.launchGain * s, C.maxLaunch) / s); this.vel.copy(d); if (s > 1.6) G.events.emit('player:launch', { speed: this.vel.length() }); }
  turn(a) { const p = this.head.clone(); this.origin.sub(p).applyAxisAngle(Y, a).add(p); this.yaw += a; for (const h of this.hands) { h.pos.sub(p).applyAxisAngle(Y, a).add(p); h.climb = null; } }
  /** Move the body, then turn what it bumped into into velocity. */
  settle(p, delta, dt, held) {
    const hits = G.physics.slide(p, delta, BALLS); this.grounded = false; let slip = false;
    for (const h of hits) { if (h.normal.y > .6) { this.grounded = true; slip = (h.info.slip ?? 0) > .3; if (h.info.bounce && this.vel.y < -1) { this.vel.y = Math.min(9, -this.vel.y * h.info.bounce); G.events.emit('player:bounce', { pos: p }); this.grounded = false; continue; } if (this.vel.y < -3.5) G.events.emit('player:land', { speed: -this.vel.y, surface: h.info.surface }); } const m = h.info.mech; if (m?.push && !held) m.push(p, this.vel.clone().multiplyScalar(-dt), this.vel.length() > 3.6 ? 4 : 1); const k = this.vel.dot(h.normal); if (k < 0) this.vel.addScaledVector(h.normal, -k); }
    if (this.grounded && !held && G.xr) { const f = Math.exp(-(slip ? .6 : C.groundDrag) * dt); this.vel.x *= f; this.vel.z *= f; }
    return hits;
  }

  // ---------------------------------------------------------------- desktop
  updateDesktop(dt) {
    const I = G.input, M = I.mouse, P = G.physics;
    if (I.locked && !this.lookLock) { this.yaw -= M.dx * C.sens; this.pitch = THREE.MathUtils.clamp(this.pitch - M.dy * C.sens, -1.5, 1.5); }
    const f = this.frozen || G.typing ? 0 : 1, wish = v().set((I.down('KeyD') - I.down('KeyA')) * f, 0, (I.down('KeyS') - I.down('KeyW')) * f); if (wish.lengthSq() > 1) wish.normalize();
    const fwdHeld = wish.z < 0; wish.applyAxisAngle(Y, this.yaw).multiplyScalar((I.down('ShiftLeft') ? C.run : C.walk) * this.speedMul);
    const flat = v().set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); const wasG = this.grounded;
    // climbing: face something climbable and walk into it
    const ahead = P.sweep(this.head, this.head.clone().addScaledVector(flat, .45), .12) ?? P.sweep(this.head.clone().setY(this.head.y - .4), this.head.clone().setY(this.head.y - .4).addScaledVector(flat, .45), .12);
    this.climbing = !!(ahead && ahead.info.climb && fwdHeld);
    if (this.climbing) { this.vel.set(wish.x * .25, (this.pitch < -.7 ? -1 : 1) * C.climb, wish.z * .25); if (I.hit('Space')) { this.vel.copy(ahead.normal).multiplyScalar(3.2); this.vel.y = 3.4; } } else {
      const a = (wasG ? C.accel : C.airAccel) * dt, dx = wish.x - this.vel.x, dz = wish.z - this.vel.z, l = Math.hypot(dx, dz), k = l > a ? a / l : 1; this.vel.x += dx * k; this.vel.z += dz * k;
      if (I.down('Space') && f && (wasG || this.air < .1) && this.vel.y < 1) { this.vel.y = C.jump; this.air = 1; G.events.emit('player:launch', { speed: C.jump }); }
      // pull up onto a ledge the arms could reach
      if (I.down('Space') && fwdHeld && !wasG && this.vel.y < 2.5 && this.ledge(flat)) this.vel.y = 3.1;
      this.vel.y = Math.max(-C.maxFall, this.vel.y - CFG.gravity * dt);
    }
    if (this.dash) { this.vel.x = this.dash.x; this.vel.z = this.dash.z; }
    if (this.frozen) this.vel.set(0, 0, 0);
    const delta = this.vel.clone().multiplyScalar(dt); if (wasG && this.vel.y <= 0) delta.y -= .012;
    this.settle(this.head, delta, dt, false); this.origin.copy(this.head);
    this.poseHands(dt, flat);
  }
  ledge(flat) { const a = this.head.clone().addScaledVector(flat, .5); a.y += .55; if (!G.physics.clear(this.head, this.head.clone().setY(a.y))) return false; if (!G.physics.sweep(this.head.clone().setY(this.head.y - .35), this.head.clone().setY(this.head.y - .35).addScaledVector(flat, .35), .1)) return false; const h = G.physics.ray(a, { x: 0, y: -1, z: 0 }, 1.15); return h && h.normal.y > .7 && h.t > .02; }
  /** Hands walk for you: each plants on the floor, stays there while the body passes, then swings forward. Your own eyes would lose them down there, so h.view is where you see them: the same lope, kept above the lower edge of the picture. */
  poseHands(dt, flat) {
    const right = v().set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), sp = Math.hypot(this.vel.x, this.vel.z), moving = sp > .5 && this.grounded; this.moving = moving;
    const dir = moving ? v().set(this.vel.x / sp, 0, this.vel.z / sp) : flat, len = .34 * this.size + sp * .055; if (moving) this.stride += dt * sp / (len * 2);
    for (const h of this.hands) {
      const s = h.i ? 1 : -1; h.touching = false; h.grip = h.closed ? 1 : 0; const goal = v();
      const S = this.size, rest = v().set(s * .27 * S, -.23 * S, -.42 * S).applyQuaternion(this.headQuat).add(this.head);
      let q = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.pitch * .8 - .15, this.yaw, s * .12, 'YXZ')), speed = 16;
      if (h.reach) { goal.copy(h.reach); speed = 26; h.plant = null; } else if (h.busy) { goal.set(s * .24 * S, -.2 * S, -.52 * S).applyQuaternion(this.headQuat).add(this.head); h.plant = null; speed = 24; } else if (this.climbing) { const k = Math.sin(G.time * 7 + h.i * Math.PI); goal.copy(this.head).addScaledVector(flat, .3).addScaledVector(right, s * .2); goal.y += .12 + k * .22; } else if (moving) {
        const ph = (this.stride + h.i * .5) % 1, foot = this.head.y - C.eye + C.handR; q.setFromEuler(new THREE.Euler(-.35, Math.atan2(-dir.x, -dir.z), s * .1, 'YXZ'));
        if (ph < .55) { // planted
          if (!h.plant) { h.plant = this.head.clone().addScaledVector(dir, len).addScaledVector(right, s * .21 * S); const g = G.physics.ray(h.plant.clone().setY(this.head.y), { x: 0, y: -1, z: 0 }, 1.4 * S); h.plant.y = g ? g.pos.y + C.handR : foot; h.surface = g?.info.surface ?? 'default'; this.tap(h, sp * .6); h.touching = true; } goal.copy(h.plant); speed = 40; h.touching = true; if (goal.distanceTo(this.head) > C.armLen) goal.sub(this.head).setLength(C.armLen).add(this.head);
        } else { h.plant = null; const k = (ph - .55) / .45; goal.copy(this.head).addScaledVector(dir, THREE.MathUtils.lerp(-len * .7, len * 1.05, k)).addScaledVector(right, s * .23); goal.y = foot + Math.sin(k * Math.PI) * .26; speed = 30; }
      } else { h.plant = null; goal.copy(rest); goal.y += Math.sin(G.time * 1.7 + h.i) * .008; if (!this.grounded) { goal.y += .16; } }
      const hit = G.physics.sweep(this.head, goal, C.handR); if (hit) goal.copy(hit.pos);
      h.pos.lerp(goal, 1 - Math.exp(-speed * dt)); if (h.pos.distanceTo(this.head) > 1.4 * S) h.pos.copy(goal); h.quat.slerp(q, 1 - Math.exp(-18 * dt)); h.trigger = 0;
      h.lope = (h.lope ?? 0) + ((moving && !h.reach && !h.busy ? 1 : 0) - (h.lope ?? 0)) * (1 - Math.exp(-12 * dt)); const a = (this.stride + h.i * .5) * Math.PI * 2, w = Math.min(1, sp / C.run); (h.view ??= v()).set(s * (.26 - w * .02), -.235 + Math.max(0, -Math.sin(a)) * .07 * w, -.45 - Math.cos(a) * (.04 + w * .08)).multiplyScalar(S).lerp(v().copy(h.pos).sub(this.head).applyQuaternion(this.headQuat.clone().invert()), 1 - h.lope); if (!h.reach && !h.busy && !this.climbing) { const T = G.time, q = 1 - h.lope, lz = clampV((h.lagY = (h.lagY ?? this.yaw) + Math.atan2(Math.sin(this.yaw - (h.lagY ?? this.yaw)), Math.cos(this.yaw - (h.lagY ?? this.yaw))) * (1 - Math.exp(-9 * dt))) - this.yaw), fall = Math.max(-1, Math.min(1, -this.vel.y * .16)); h.view.x += (s * -.035 + (h.i ? 0 : -.03) + Math.sin(T * .53 + h.i * 2.2) * .009) * q * S - lz * .22 * S; h.view.y += ((h.i ? -.075 : -.045) + Math.sin(T * 1.35 + h.i * .9) * .008) * q * S + fall * .13 * S; h.view.z += (h.i ? .02 : -.04) * q * S; h.view.z = Math.min(h.view.z, -.22 * S); h.view.y = Math.max(h.view.y, h.view.z * .76); } h.view.applyQuaternion(this.headQuat).add(this.head); h.turn = (h.i ? .26 : -.12) * (1 - h.lope) + Math.sin(G.time * .7 + h.i * 3) * .04; h.idle = (h.idle ?? 0) + ((h.reach || h.busy ? 0 : 1) - (h.idle ?? 0)) * (1 - Math.exp(-14 * dt)); (h.viewQuat ??= new THREE.Quaternion()).copy(h.quat).slerp(q.setFromEuler(new THREE.Euler(.16 + (h.i ? -.1 : .06) * (1 - h.lope) - Math.cos(a) * .25 * w * h.lope, s * .3 + h.turn, s * -.3)).premultiply(this.headQuat), h.idle);
    }
  }
}
