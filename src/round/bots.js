// Practice partners for playing alone. They are plainly called bots, and exist only when nobody else is on the line.
import * as THREE from 'three';
import { G } from '../core/g.js';
import { Creature } from '../creatures/base.js';
import { MONSTERS } from './monsters.js';
import { SCHEMES, PLAIN } from '../player/looks.js';
import { BRUTE_EYE } from './brute.js';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = v3(0, 1, 0), E = new THREE.Euler(), NAMES = ['Bot Pickle', 'Bot Mango', 'Bot Waffle'];
class Bot extends Creature {
  constructor(id, name, beast, look) { super({ id, type: 'bot', pos: v3() }); Object.assign(this, { name, beast, look, bot: true, head: v3(), quat: new THREE.Quaternion(), eyes: beast ? BRUTE_EYE : .62, grounded: true, step: 0, eyeY: beast ? BRUTE_EYE : .55, opensDoors: false }); this.hands = [0, 1].map(() => ({ pos: v3(), quat: new THREE.Quaternion(), grip: 0 })); this.reach = null;
    this.pass = (n) => !(beast && n.tags.includes('small')) && !(!beast && n.tags.some((t) => t.startsWith('planks:') && !G.game.state.broken.includes(t.slice(7)))) && !n.tags.some((t) => t.startsWith('gate:') && !G.level.gateOpen?.(t.slice(5))); }
  put(p, yaw) { this.pos.copy(p); this.yaw = yaw; this.path = null; this.pose(1); }
  pose(dt) {
    const S = this.beast ? 2 : 1, was = this.head.clone(); this.head.copy(this.pos); this.head.y += this.eyes; this.vel.copy(this.head).sub(was).divideScalar(Math.max(dt, .001)); if (this.vel.length() > 14) this.vel.set(0, 0, 0); this.quat.setFromEuler(E.set(this.tilt ?? 0, this.yaw, 0, 'YXZ')); const sp = Math.hypot(this.vel.x, this.vel.z); this.step += sp * dt / (.75 * S);
    this.hands.forEach((h, i) => { const s = i ? 1 : -1, a = (this.step + i * .5) * Math.PI * 2, w = Math.min(1, sp / 1.2), to = this.reach?.[i] ? v3().copy(this.reach[i]) : v3(s * .27 * S, -this.eyes + .07 * S + Math.max(0, Math.sin(a)) * .2 * S * w, (-.16 - Math.cos(a) * .3 * w) * S).applyAxisAngle(UP, this.yaw).add(this.head); h.pos.lerp(to, dt >= 1 ? 1 : 1 - Math.exp(-(this.reach?.[i] ? 16 : 28) * dt)); h.quat.setFromEuler(E.set(-.4, this.yaw, s * .1, 'YXZ')); });
  }
}
export class Bots {
  constructor(round) { this.R = round; G.events.on('noise', (n) => { const b = this.list.find((x) => x.beast); if (b && n.loud > .55 && n.by !== b.id && n.pos.distanceTo(b.pos) < 10 + n.loud * 22) b.heard = { pos: n.pos.clone(), t: 7 }; }); }
  get list() { return this.R.bots; }
  cast(playerIsMonster) { const L = [...SCHEMES.values()], monkey = (i) => { const { name: _, ...c } = L[(i * 5 + 3) % L.length]; return new Bot(`b${i}`, NAMES[i - 1], false, { ...PLAIN, ...c, hat: 'none' }); }; return playerIsMonster ? [1, 2, 3].map(monkey) : [new Bot('b0', 'Bot Brute', true), monkey(1), monkey(2)]; }
  place() { const s = this.R.state, c = G.level.marks.cage[0]; for (const b of this.list) if (b.beast) b.put(c.pos, c.yaw); else { const p = G.level.spawns[(s.crew.indexOf(b.id) + 1) % G.level.spawns.length]; b.put(p.pos, p.yaw); } }
  update(dt) {
    const R = this.R, s = R.state; if (!this.list.length || G.levelId !== 'plant') return;
    for (const b of this.list) { b.t += dt; b.reach = null; if (R.live && !R.lost(b.id)) { if (R.falls.some((f) => f.m === b.id && f.t < 2.6)) b.speedNow = 0; else if (b.beast) { if (s.phase !== 'prep') this.beast(b, dt); } else this.monkey(b, dt); } b.pose(dt); }
  }
  prey() { return this.R.alive().map((id) => this.R.person(id)).filter((p) => p?.head); }
  id(p) { return p.local ? this.R.me : p.id; }
  // ------------------------------------------------------------ the bot Brute: wander, listen, chase, charge, swing
  beast(b, dt) {
    const R = this.R, M = MONSTERS.brute, T = G.time, dir = v3(0, 0, -1).applyAxisAngle(UP, b.yaw); if (b.heard && (b.heard.t -= dt) < 0) b.heard = null; if (T < (b.dizzy ?? 0)) { b.speedNow = 0; return; }
    if (b.rush) { // straight on, whatever is there
      const r = b.rush; r.t += dt; const step = dir.clone().multiplyScalar(M.charge.speed * dt), from = b.pos.clone().setY(b.pos.y + .8); for (const q of G.level.barricades) if (!R.state.broken.includes(q.id) && q.pos.distanceTo(b.pos) < 2.6) R.smashed(q.id, b.id); const hit = G.physics.sweep(from, from.clone().add(step).addScaledVector(dir, .3), .4); const v = this.prey().find((p) => p.head.distanceTo(b.head) < 1.9); if (v) { b.rush = null; return R.hit(b.id, this.id(v)); } if (hit) { b.rush = null; b.dizzy = T + M.charge.stun; R.tellAct2(b.id, 'stun', M.charge.stun); return; } b.pos.add(step); b.pos.y = b.floor(b.pos); if (r.t > M.charge.sec) b.rush = null; return;
    }
    if (b.wind) { b.wind.t += dt; const i = b.wind.i, k = Math.min(1, b.wind.t / .45), q = i ? 1 : -1, out = b.wind.t > .45; b.reach = []; b.reach[i] = v3(q * (out ? .1 : .9 * k), out ? -.6 : .6 * k, out ? -1.7 : -.4).applyAxisAngle(UP, b.yaw).add(b.head); if (b.wind.t > .55 && !b.wind.hit) { b.wind.hit = true; const v = this.prey().map((p) => [p, p.head.distanceTo(b.head)]).filter(([p, d]) => d < 2.25 && p.head.clone().sub(b.head).setY(0).normalize().dot(dir) > .35).sort((x, y) => x[1] - y[1])[0]; if (v) R.hit(b.id, this.id(v[0])); } if (b.wind.t > 1) { b.wind = null; b.rest = T + .7; } return; }
    let best = null; for (const p of this.prey()) { const d = p.head.distanceTo(b.head), a = p.head.clone().sub(b.head).setY(0).normalize().dot(dir); if (d < 17 && (a > .25 || d < 3.5) && G.physics.clear(b.head, p.head) && (!best || d < best.d)) best = { p, d, a }; }
    if (best) { b.last = { pos: best.p.head.clone().setY(best.p.head.y - .55), t: 4.5 }; if (best.d < 2 && T > (b.rest ?? 0) && Math.abs(best.p.head.y - b.head.y) < 1.7) { b.faceTo(best.p.head, 12, dt); b.wind = { t: 0, i: Math.random() < .5 ? 0 : 1 }; G.audio?.play('brute_swing', { pos: b.head.clone() }); return; }
      if (best.d > 4 && best.d < 9.5 && T > (b.next ?? 0) && Math.abs(best.p.head.y - b.pos.y) < 1.4) { b.next = T + M.charge.cool + 3; b.yaw = Math.atan2(b.head.x - best.p.head.x, b.head.z - best.p.head.z); b.rush = { t: 0 }; R.tellAct2(b.id, 'charge', M.charge.sec); return; } }
    const rage = R.state.phase === 'escape' ? 1.08 : 1; if (b.last && (b.last.t -= dt) > 0) { if (b.walk(b.last.pos, 4.35 * rage, dt, best ? 1.2 : .6) && !best) b.last = null; return; } if (b.heard) { if (b.walk(b.heard.pos, 3.8 * rage, dt, 1.4)) b.heard = null; return; }
    if (!b.goal || b.t > 24) { const L = G.level.tasks.filter((t) => !R.state.done.includes(t.id) && (R.state.phase === 'escape' ? t.final : !t.final)), t = L[Math.floor(Math.random() * L.length)]; b.goal = t && Math.random() < .6 ? (t.stand ?? t.pos).clone() : b.randomNode(6, 40); b.t = 0; } if (b.walk(b.goal, 2.7 * rage, dt, .8)) { b.wait = (b.wait ?? 1.6) - dt; b.yaw += Math.sin(T * 1.3) * dt * 1.2; if (b.wait < 0) { b.goal = null; b.wait = 1 + Math.random() * 2; } }
  }
  // ------------------------------------------------------------ bot monkeys: repair, run away, leave
  monkey(b, dt) {
    const R = this.R, s = R.state, m = R.person(s.monster), T = G.time; const near = m?.head && s.phase !== 'prep' ? m.head.distanceTo(b.head) : 99, sees = near < 9 && G.physics.clear(b.head, m.head); if (sees && near < 6.5) b.scared = T + 2.6;
    if (s.phase === 'escape' && s.gate >= 1.5) { const z = G.level.exit; if (b.walk(z, 4.4, dt, 1.1)) R.fled(b.id); return; }
    if (T < (b.scared ?? 0) && m?.head) { if (!b.run || b.pos.distanceTo(b.run) < 1.2 || T > b.runT) { let w = null; for (const n of G.level.nav) { if (!b.pass(n)) continue; const d = n.pos.distanceTo(b.pos); if (d < 3 || d > 16) continue; const k = n.pos.distanceTo(m.head) - d * .55 + Math.random() * 3; if (!w || k > w.k) w = { k, p: n.pos }; } b.run = (w?.p ?? b.pos).clone(); b.runT = T + 3.5; } b.walk(b.run, 4.7, dt, .8); return; } b.run = null;
    const open = G.level.tasks.filter((t) => !s.done.includes(t.id) && (s.phase === 'escape' ? t.final : !t.final && !t.high)); if (!open.length) { if (s.phase === 'escape') b.walk(G.level.exit, 3.4, dt, 4); return; }
    if (!b.job || !open.includes(b.job)) { const mates = this.list.filter((x) => x !== b).map((x) => x.job); const free = open.filter((t) => !mates.includes(t)); b.job = (free.length ? free : open).sort((x, y) => x.pos.distanceTo(b.pos) - y.pos.distanceTo(b.pos))[0]; b.busy = 0; }
    const at = b.job.stand ?? b.job.pos; if (b.walk(at, 3.2, dt, .7)) { b.faceTo(b.job.pos, 6, dt); b.busy += dt; const k = Math.sin(T * 7), side = v3(.18, .1 + k * .12, -.45).applyAxisAngle(UP, b.yaw).add(b.head); b.reach = [v3(-.18, .1 - k * .12, -.45).applyAxisAngle(UP, b.yaw).add(b.head), side]; if (b.busy > (b.job.final ? 4 : 14 / Math.max(1, (b.job.steps ?? 1) * .8))) { b.busy = 0; R.worked(b.job.id, b.id); } }
  }
}
