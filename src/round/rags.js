// Limp monkeys. Whoever is caught is not removed by an animation: the body stays, soft and heavy, and anybody can do what they like with it.
// Seven points held together by strings (verlet), swept against the walls, so nothing goes through anything. Whoever touched it last does the sums
// for it and tells the others where the points are. The same dolls hang about in the lobby to be thrown.
import * as THREE from 'three';
import { G } from '../core/g.js';
import { bleed, burst, gory, gib, puddle } from '../render/gore.js';
import { Geo } from '../render/geo.js';
import { puff } from './puff.js';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, UP = v3(0, 1, 0), D = v3(), A = v3(), N = v3(), M4 = new THREE.Matrix4(), X = v3(), Y = v3(), Z = v3();
export const HEAD = 0, NECK = 1, RUMP = 2, HL = 3, HR = 4, FL = 5, FR = 6;
const R = [.13, .09, .11, .05, .05, .05, .05], MASS = [1.3, 1.6, 2.2, .5, .5, .6, .6];
// a, b, rest, 1 = only a string (may be shorter), -1 = only a stick (may be longer)
const JOINTS = [[HEAD, NECK, .2, 0], [NECK, RUMP, .33, 0], [HEAD, RUMP, .34, -1], [NECK, HL, .58, 1], [NECK, HR, .58, 1], [RUMP, FL, .31, 1], [RUMP, FR, .31, 1], [HL, HR, .16, -1], [FL, FR, .15, -1], [NECK, HL, .14, -1], [NECK, HR, .14, -1], [RUMP, FL, .13, -1], [RUMP, FR, .13, -1]];
const TEAR = [HR, FL, HL, FR];
class Rag {
  constructor(id, { look, name, head, yaw = 0, vel = v3(), toy = false }) {
    Object.assign(this, { id, name, look, toy, torn: new Set(), own: null, still: 0, asleep: false, right: v3(Math.cos(yaw), 0, -Math.sin(yaw)), hitT: 0, bonkT: 0, sentT: 0, age: 0 }); const at = (x, y, z) => v3(x, y, z).applyAxisAngle(UP, yaw).add(head);
    this.p = [at(0, 0, 0), at(0, -.17, .08), at(0, -.42, .2), at(-.3, -.3, -.1), at(.3, -.3, -.1), at(-.12, -.55, .16), at(.12, -.55, .16)]; this.o = this.p.map((p) => p.clone()); this.to = null; for (const p of this.o) p.addScaledVector(vel, -1 / 90).add(v3((Math.random() - .5) * .02, (Math.random() - .5) * .02, (Math.random() - .5) * .02));
    this.pose = { head: this.p[0], quat: new THREE.Quaternion(), vel: v3(), grounded: false, hands: [], mood: 'silly', rag: this }; this.doll = G.avatars?.make({ look, name, pose: this.pose }); if (this.doll) G.scene.add(this.doll.object);
  }
  get head() { return this.p[0]; }
  get speed() { return this.p[2].distanceTo(this.o[2]) * 90; }
  wake() { this.asleep = false; this.still = 0; }
  push(v, only = null) { this.wake(); this.o.forEach((o, i) => { if (only === null || only === i) o.addScaledVector(v, -1 / 90); }); }
  step(pulls) {
    const P = this.p, O = this.o, h = 1 / 90; let hard = 0, at = null;
    for (let i = 0; i < 7; i++) { D.subVectors(P[i], O[i]).multiplyScalar(.996).clampLength(0, .3); O[i].copy(P[i]); P[i].add(D); P[i].y -= 9.8 * h * h; }
    for (let k = 0; k < 6; k++) { for (const [a, b, l, way] of JOINTS) { if (this.torn.has(a) || this.torn.has(b)) continue; D.subVectors(P[b], P[a]); const d = D.length() || .001; if (way > 0 && d < l || way < 0 && d > l) continue; const w = MASS[a] + MASS[b], q = (d - l) / d; P[a].addScaledVector(D, q * MASS[b] / w); P[b].addScaledVector(D, -q * MASS[a] / w); } for (const u of pulls) P[u.i].lerp(u.at, .8); }
    for (let i = 0; i < 7; i++) { // what each point did in this step, against the walls
      if (this.torn.has(i)) { P[i].copy(P[i > 4 ? RUMP : NECK]); O[i].copy(P[i]); continue; } const c = G.physics.sweep(O[i], P[i], R[i]); if (c) { D.subVectors(P[i], O[i]); const into = -D.dot(c.normal); if (into / h > hard) { hard = into / h; at = c.pos.clone(); N.copy(c.normal); } P[i].copy(c.pos).addScaledVector(c.normal, .003); D.multiplyScalar(1 - c.t).addScaledVector(c.normal, into * (1 - c.t)).multiplyScalar(.45); const e = G.physics.sweep(P[i], A.copy(P[i]).add(D), R[i]); if (!e) P[i].add(D); O[i].lerp(P[i], .35); if (into / h > 2.5) O[i].copy(P[i]).addScaledVector(c.normal, -into * .28); }
    }
    G.physics.unstick(P[RUMP], [{ off: [0, 0, 0], r: .1 }]); return hard > 2.8 ? { hard, at, normal: N.clone() } : null;
  }
  frame() { // which way is its right? the arms and legs have a say, the spine decides
    const P = this.p, u = Y.subVectors(P[NECK], P[RUMP]).normalize(), r = this.right; if (!this.torn.has(HL) && !this.torn.has(HR)) r.addScaledVector(A.subVectors(P[HR], P[HL]), .12); if (!this.torn.has(FL) && !this.torn.has(FR)) r.addScaledVector(A.subVectors(P[FR], P[FL]), .2); r.addScaledVector(u, -r.dot(u)); if (r.lengthSq() < 1e-4) r.set(u.z, 0, -u.x + .01); r.normalize();
    const y = Y.subVectors(P[HEAD], P[NECK]).normalize(); X.copy(r).addScaledVector(y, -r.dot(y)).normalize(); Z.crossVectors(X, y); M4.makeBasis(X, y, Z); this.pose.quat.setFromRotationMatrix(M4); // nods a little forward at rest
  }
  dispose() { this.doll?.dispose(); this.doll?.object.removeFromParent(); }
}
export class Rags {
  constructor(round) {
    this.R = round; this.list = new Map(); this.grips = new Map(); this.acc = 0; this.wind = null; this.saveT = 0; const on = (t, f) => G.net?.on(t, f), fwd = (t, d) => { if (G.net?.isHost) G.net.send(t, d); };
    on('rag', (d, from) => { const r = this.list.get(String(d?.v)); if (!r || !Array.isArray(d.p) || d.p.length !== 21 || !d.p.every((x) => Number.isFinite(x) && Math.abs(x) < 50000)) return; const o = from === 'p0' && !G.net.isHost ? String(d.o) : from; if (o === round.me || r.own === round.me && this.heldByMe(r)) return; r.own = o; r.wake(); r.to = d.p.map((x) => x / 100); r.toT = G.time; fwd('rag', { v: d.v, o, p: d.p }); });
    on('tear', (d, from) => { const r = this.list.get(String(d?.v)); if (r) this.tear(r, d.i | 0, false); if (r && from !== round.me) fwd('tear', { v: d.v, i: d.i | 0 }); }); on('bonk', (d) => { if (!d) return; if (d.w === round.me || round.host && round.bots.some((b) => b.id === d.w)) this.bonked(d); else fwd('bonk', d); });
    G.events.on('level:unload', () => this.clear()); G.events.on('level:ready', () => { (G.level.dummies ?? []).forEach((m, i) => this.add(`doll${i}`, { look: m.look, name: m.name, head: m.pos.clone(), yaw: m.yaw ?? 0, toy: true })); });
  }
  clear() { for (const r of this.list.values()) r.dispose(); this.list.clear(); this.grips.clear(); this.wind = null; }
  add(id, o) { this.remove(id); const r = new Rag(id, o); this.list.set(id, r); return r; }
  remove(id) { const r = this.list.get(id); if (!r) return; r.dispose(); this.list.delete(id); for (const [k, g] of this.grips) if (g.r === r) this.grips.delete(k); }
  // ------------------------------------------------------------ hands: a grip is { r, i, pos() }, one for each hand of whoever
  key(who, hand) { return `${who}/${hand}`; }
  heldByMe(r) { return [0, 1].some((h) => this.grips.get(this.key(this.R.me, h))?.r === r); }
  held(r) { for (const [k, g] of this.grips) if (g.r === r) return k.split('/')[0]; return null; }
  grab(who, hand, r, i = NECK, pos) { if (r.torn.has(i)) i = NECK; for (const [k, g] of this.grips) if (g.r === r && !k.startsWith(who)) this.grips.delete(k); this.grips.set(this.key(who, hand), { r, i, pos }); r.own = who.startsWith('b') ? this.R.me : who; r.to = null; r.wake(); G.audio?.play('rag_grab', { pos: r.p[i].clone() }); }
  drop(who, hand, vel = null) { const k = this.key(who, hand), g = this.grips.get(k); if (!g) return; this.grips.delete(k); g.r.wake(); if (vel) { g.r.push(vel); g.r.thrown = who; g.r.fly = 1.6; if (vel.length() > 5) G.audio?.play('rag_throw', { pos: g.r.head.clone() }); } }
  letGo(who) { this.drop(who, 0); this.drop(who, 1); }
  nearest(p, max, only = null) { let b = null; for (const r of this.list.values()) { if (only && !only(r)) continue; for (let i = 0; i < 7; i++) { if (r.torn.has(i)) continue; const d = r.p[i].distanceTo(p) - R[i]; if (d < max && (!b || d < b.d)) b = { r, i, d }; } } return b; }
  /** The one you look at: the nearest to the line of sight. */
  aimed(reach, wide) { const p = G.player, f = p.forward(v3()); let b = null; for (const r of this.list.values()) for (let i = 0; i < 7; i++) { if (r.torn.has(i)) continue; const d = D.subVectors(r.p[i], p.head), t = d.dot(f); if (t < 0 || d.length() > reach) continue; const off = d.addScaledVector(f, -t).length(); if (off < wide && (!b || off < b.off)) b = { r, i, off }; } return b; }
  tear(r, i, tell = true) {
    if (i < 3 || i > 6 || r.torn.has(i)) return; r.torn.add(i); r.wake(); const at = r.p[i > 4 ? RUMP : NECK].clone(); G.audio?.play('gore_tear', { pos: at }); G.audio?.play('gore_bone', { pos: at }); if (gory()) { bleed(at, { n: 34, spread: 2.4, size: 1 }); burst(at, { n: 10 }); this.leak(r, 5); } else puff(at, { n: 16, colors: [0xfff4dc, 0xf6e4bc], size: .12, speed: 3 });
    const g = new Geo(); gib(g, i > 4 ? 'spine' : 'hand', [0, 0, 0], .24, { tint: r.look?.body ?? 0xffffff }); this.fly(g.build({}), r.p[i].clone(), v3((Math.random() - .5) * 3, 3.5, (Math.random() - .5) * 3)); this.R.jolt(at, .4); if (tell && G.net?.online) G.net.send('tear', { v: r.id, i });
  }
  fly(o, at, vel) { o.position.copy(at); G.level.group.add(o); let rest = false; G.level.tick((_, dt) => { if (rest) return; vel.y -= 9.8 * dt; const to = o.position.clone().addScaledVector(vel, dt), h = G.physics.sweep(o.position, to, .05); if (h) { if (h.normal.y > .5) { rest = true; bleed(o.position, { n: 2, spread: .3 }); } else { vel.x *= -.3; vel.z *= -.3; } } else o.position.copy(to); o.rotation.x += 7 * dt; o.rotation.z += 5 * dt; }); }
  leak(r, sec) { r.leak = Math.max(r.leak ?? 0, sec); }
  /** A body in the face. Monkeys go over, monsters see stars. */
  bonk(r, dir, by) {
    const Q = this.R, s = Q.state; if (G.time < r.bonkT) return; for (const p of G.players()) { const id = p.local ? Q.me : p.id; if (!p.head || id === by || id === r.id || Q.playing && Q.lost(id)) continue; const reach = id === s.monster ? 1.1 : .5; if (p.head.distanceTo(r.p[RUMP]) > reach && p.head.distanceTo(r.p[HEAD]) > reach) continue; r.bonkT = G.time + .8; G.punch?.(.08); const d = { w: id, d: [dir.x, dir.z].map((x) => Math.round(x * 100) / 100) }; G.audio?.play('bonk', { pos: p.head.clone() }); r.push(v3(-dir.x * .5, 2, -dir.z * .5)); const b = Q.bots.find((x) => x.id === id); if (id === Q.me) this.bonked(d); else if (b && Q.host) this.botBonk(b, d); else G.net?.send('bonk', d); return; }
  }
  botBonk(b, d) { b.dizzy = G.time + (b.beast ? 1.6 : 1.8); b.shove = v3(d.d[0], 0, d.d[1]).multiplyScalar(b.beast ? .15 : .4); if (!b.beast) b.jump(2.6); else { this.letGo(b.id); this.R.tellAct2(b.id, 'stun', 1.6); } }
  bonked(d) { const Q = this.R, b = Q.bots.find((x) => x.id === d.w); if (b) return this.botBonk(b, d); if (!Array.isArray(d.d) || !d.d.every((x) => Math.abs(x) < 30)) return; const p = G.player, k = Q.iAmMonster ? .2 : .6; p.vel.set(d.d[0] * k, Q.iAmMonster ? 1 : 3.4, d.d[1] * k); Q.jolt(null, .9); this.letGo(Q.me); G.toast?.('BONK.', 'warn'); if (Q.iAmMonster) { Q.dizzy = G.time + 1.6; Q.tellAct({ k: 'stun', s: 1.6 }); } }
  // ------------------------------------------------------------ every frame
  update(dt) {
    if (!G.level) return; this.mine(dt); const Q = this.R, me = Q.me; for (const [k, g] of this.grips) { const who = k.split('/')[0]; if (!who.startsWith('b') && who !== me && !G.net?.peers?.has(who)) this.grips.delete(k); }
    this.acc = Math.min(this.acc + dt, .06); const n = Math.floor(this.acc * 90); this.acc -= n / 90;
    for (const r of this.list.values()) {
      r.age += dt; const mine = r.own === null ? Q.host : r.own === me || (Q.host && (r.own.startsWith('b') || !G.net?.online)); if (r.leak > 0) { r.leak -= dt; if ((r.leakT = (r.leakT ?? 0) - dt) < 0) { r.leakT = .16; if (gory()) bleed(r.p[RUMP], { n: 1, spread: .4 }); } }
      if (mine) {
        const pulls = []; for (const [, g] of this.grips) if (g.r === r) { const at = g.pos?.(); if (at) { g.was ??= at.clone(); pulls.push({ i: g.i, at: at.clone(), from: g.was.clone(), g }); } } if (pulls.length) r.wake();
        if (!r.asleep) { for (let k = 0; k < n; k++) { const L = pulls.map((u) => ({ i: u.i, at: u.from.clone().lerp(u.at, (k + 1) / n) })), c = r.step(L); if (c) this.thud(r, c); } for (const u of pulls) u.g.was.copy(u.at);
          if (pulls.length === 2 && pulls[0].i !== pulls[1].i && pulls[0].at.distanceTo(pulls[1].at) > 1.05 && G.time > (r.tearT ?? 0)) { const l = pulls.find((u) => u.i > 2); if (l) { r.tearT = G.time + .4; this.tear(r, l.i); this.grips.forEach((g, k) => { if (g === l.g) this.grips.delete(k); }); } }
          if (r.fly > 0) { r.fly -= dt; D.subVectors(r.p[RUMP], r.o[RUMP]).multiplyScalar(90); if (D.length() > 4) this.bonk(r, D.clone(), r.thrown); }
          if (r.speed < .12 && !pulls.length) { r.still += dt; if (r.still > .8) r.asleep = true; } else r.still = 0;
          if (G.net?.online && G.time > r.sentT) { r.sentT = G.time + .07; G.net.send('rag', { v: r.id, o: me, p: r.p.flatMap((p) => [p.x, p.y, p.z].map((x) => Math.round(x * 100))) }); } }
      } else if (r.to) { const k = 1 - Math.exp(-14 * dt); r.p.forEach((p, i) => { r.o[i].copy(p); p.lerp(D.set(r.to[i * 3], r.to[i * 3 + 1], r.to[i * 3 + 2]), k); }); if (r.own !== null && G.time - r.toT > 2.5 && Q.host) { r.own = null; r.to = null; } }
      if (r.p[0].y < G.level.killY + 5 || !Number.isFinite(r.p[0].x)) { const at = (G.level.spawns[0]?.pos ?? v3()).clone().add(v3(0, 1, 0)); r.p.forEach((p, i) => { p.copy(at).add(v3(i * .03, i * .02, 0)); r.o[i].copy(p); }); }
      if (!r.asleep || !r.drawn) { r.frame(); r.drawn = true; } if (r.doll) { const far = r.head.distanceTo(G.player.head) > 45; r.doll.object.visible = !far; if (!far && (!r.asleep || (r.slowT = (r.slowT ?? 0) - dt) < 0)) { r.slowT = .12; r.doll.update(r.pose, dt); } }
    }
  }
  thud(r, c) { if (G.time < r.hitT) return; r.hitT = G.time + .12; const k = clamp((c.hard - 2.5) / 9, .1, 1); G.audio?.play(k > .45 ? 'rag_slam' : 'rag_thud', { pos: c.at, vol: .3 + k * .7 }); if (k > .3) { this.R.jolt(c.at, k * .8); if (k > .55 && (this.heldByMe(r) || r.thrown === this.R.me)) G.punch?.(.03 + k * .06); if (r.toy) puff(c.at, { n: 6, colors: [0xfff4dc, 0xf6e4bc], size: .09, speed: 2 }); else if (gory()) { bleed(c.at, { n: Math.round(4 + k * 16), dir: c.normal.multiplyScalar(2.2), spread: 1 + k * 1.4, size: .7 + k * .6 }); if (k > .7 && c.normal.y > .5) puddle(c.at, { size: 1 + k, sec: 3 }); this.leak(r, 2); } else puff(c.at, { n: 8, colors: [0xfff4dc, 0xffe6f0], size: .12, speed: 3 }); } }
  /** My own hands. Mouse: E picks up, left throws (hold for more), right slams, E tears. Headset: just do it. */
  mine(dt) {
    const Q = this.R, p = G.player, I = G.input, me = Q.me, big = Q.iAmMonster, S = p.size, free = !Q.ghosting && !p.frozen && (big ? Q.state.phase !== 'prep' : true) && G.playing && !G.menu?.open; if (!free) { this.letGo(me); this.wind = this.slam = null; return; } const g = this.grips.get(this.key(me, 1)) ?? this.grips.get(this.key(me, 0)), hand = this.grips.has(this.key(me, 1)) ? 1 : 0;
    if (G.xr) { for (const h of p.hands) { const k = this.key(me, h.i), has = this.grips.has(k); if (has) { if (h.grip < .35) this.drop(me, h.i, h.vel?.clone?.().multiplyScalar(big ? 1.35 : 1).clampLength(0, big ? 17 : 10) ?? v3()); } else if (h.grip > .6 && !G.interact.hold[h.i]) { const n = this.nearest(h.pos, .16 * S); if (n && !(this.grabbed ??= [])[h.i]) { this.grab(me, h.i, n.r, n.i, () => h.pos); G.input.haptic(h.i, .7, 40); } this.grabbed ??= []; this.grabbed[h.i] = true; } if (h.grip < .35) (this.grabbed ??= [])[h.i] = false; } return; }
    if (!g && this.had) for (const h of p.hands) h.reach = null; this.had = !!g; this.ready = null; if (!g) { this.wind = this.slam = null; const a = this.aimed(big ? 3.4 : 1.7, big ? .5 : .32); this.ready = a; if (a && I.hit('KeyE') && !(G.interact.seen?.target?.isMech)) this.take(a.r, a.i); return; }
    // where I hold it: in front of me, higher while I aim a throw, over my head and down for a slam
    const h = p.hands[hand], f = p.forward(v3()), rt = v3(f.z, 0, -f.x).normalize().negate(); h.reachT = 0; const base = big ? 1.5 : .62, W = this.wind, L = this.slam; let at = p.head.clone().addScaledVector(f, base).addScaledVector(rt, .16 * S).add(v3(0, big ? .05 : -.02, 0));
    if (L) { L.t += dt; const k = L.t < .28 ? L.t / .28 : 1 - (L.t - .28) / .13; at = p.head.clone().addScaledVector(f.clone().setY(0).normalize(), base * (L.t < .28 ? .5 : 1.25)); at.y += L.t < .28 ? .9 * S * .45 * k : (k > 0 ? .4 * k - (1 - k) * p.head.y * 0 - (1 - k) * (S * .55) : -S * .55); if (L.t > .62) { if (I.mouse.r) L.t = 0; else this.slam = null; } }
    else if (W) { W.t += dt; const k = Math.min(1, W.t / .7); at.addScaledVector(f, -base * 1.1 * k).addScaledVector(rt, .25 * S * k); at.y += .28 * S * k; if (!I.mouse.l) { this.wind = null; h.reach = null; const pow = (big ? 5 : 3) + k * (big ? 12 : 6); this.letGoAt(me, f.clone().multiplyScalar(pow).add(v3(0, 1.4 + k, 0)).add(p.realVel ?? v3())); return; } }
    else if (I.mouse.lp && G.time > (this.takenT ?? 0) + .15) this.wind = { t: 0 }; else if (I.mouse.rp && big) this.slam = { t: 0 }; else if (I.mouse.rp) { h.reach = null; this.letGo(me); return; } else if (I.hit('KeyE') && G.time > (this.takenT ?? 0) + .15) { if (big && !g.r.toy) { const i = TEAR.find((q) => !g.r.torn.has(q) && q !== g.i); if (i !== undefined) this.tear(g.r, i); else { G.toast?.('Nothing left to pull off.', 'no'); } } else { h.reach = null; this.letGo(me); return; } }
    const c = G.physics.sweep(p.head, at, .12); if (c && !L) at.copy(c.pos); h.reach = at.clone(); this.point ??= v3(); this.point.lerp(at, 1 - Math.exp(-(L ? 40 : 26) * dt)); if (this.point.distanceTo(at) > 3) this.point.copy(at); p.speedMul *= big ? 1 : .72;
  }
  letGoAt(who, vel) { for (const h of [0, 1]) this.drop(who, h, vel); }
  take(r, i = NECK, hand = 1) { this.point = r.p[i].clone(); this.takenT = G.time; this.wind = this.slam = null; if (G.xr) { const h = G.player.hands[hand]; if (h.grip > .5) this.grab(this.R.me, hand, r, i, () => h.pos); return; } this.grab(this.R.me, 1, r, i, () => this.point); if (!this.told) { this.told = true; G.toast?.(this.R.iAmMonster ? 'It is yours. LEFT throw (hold for more), RIGHT slam, E tear.' : 'LEFT throw, RIGHT or E let go.', 'good'); } }
  get carrying() { for (const h of [0, 1]) { const g = this.grips.get(this.key(this.R.me, h)); if (g) return g.r; } return null; }
}
