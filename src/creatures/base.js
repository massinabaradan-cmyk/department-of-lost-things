// Shared brain parts for creatures: walking the nav graph, seeing, hearing, and the host/client split.
import * as THREE from 'three';
import { G } from '../core/g.js';
import { HITS } from '../physics/physics.js';
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), DOWN = { x: 0, y: -1, z: 0 };
export const TYPES = new Map();
/** register('collector', class extends Creature { ... }) */
export function register(type, cls) { TYPES.set(type, cls); }
export class Creature {
  constructor(o) { this.id = o.id; this.type = o.type; this.opts = o; this.pos = v().copy(o.pos); this.yaw = o.yaw ?? 0; this.home = this.pos.clone(); this.state = 'idle'; this.t = 0; this.vel = v(); this.data = {}; this.path = null; this.object = new THREE.Group(); this.r = Math.random; this.speedNow = 0; }
  /** Override: create meshes under this.object (origin at the feet, facing -Z). */ build() {}
  /** Override: decide and move. Runs only on the host, with this.t = seconds in the current state. */ think() {}
  /** Override: pose the parts. Runs on every machine, from pos, yaw, state, speedNow and data only. */ animate() {}
  /** Override: heard a noise { pos, loud }. Host only. */ hear() {}
  /** Override: a player's hand touched it. Called on the toucher's machine; use this.tell(...) to reach the host. */ touched() {}
  /** Override: host receives what touched() told. */ told() {}
  tell(what, data) { if (G.net && !G.net.isHost) G.net.send('creature-tell', { id: this.id, what, data }); else this.told(what, data, G.net?.id); }
  go(state, data) { if (this.state === state) return; const from = this.state; this.state = state; this.t = 0; if (data) Object.assign(this.data, data); this.onState?.(state, from); }
  sound(name, o = {}) { return G.audio?.play(name, { pos: this.pos.clone().add(v(0, this.height ?? .8, 0)), ...o }); }
  /** Its shadow on the floor: [x, y, z, width, depth = width, yaw = its own] each. shade = [width, depth]. */
  shades() { const [w, d] = this.shade ?? [.8, .8]; return [[this.pos.x, this.pos.y, this.pos.z, w, d]]; }
  // ---- senses
  players() { return G.players().map((p) => ({ ...p, dist: p.head.distanceTo(this.pos) })).sort((a, b) => a.dist - b.dist); }
  nearest(max = 99) { const p = this.players()[0]; return p && p.dist < max ? p : null; }
  eye() { return this.pos.clone().add(v(0, this.eyeY ?? this.height ?? 1, 0)); }
  canSee(p, max = 18) { return p.head.distanceTo(this.pos) < max && G.physics.clear(this.eye(), p.head); }
  /** Is anybody looking at me? cos .72 is about 44 degrees off centre. */
  watched(cos = .72, max = 30) { const e = this.eye(); return G.players().some((p) => { const d = e.clone().sub(p.head), l = d.length(); if (l > max) return false; return d.divideScalar(l).dot(v(0, 0, -1).applyQuaternion(p.quat)) > cos && G.physics.clear(p.head, e); }); }
  // ---- moving
  floor(p, up = .7) {   // t = 0: a door is swinging through it
    const h = G.physics.ray({ x: p.x, y: p.y + up, z: p.z }, DOWN, up + 3); return h && h.t > .01 ? h.pos.y : p.y; }
  face(yaw, k, dt) { let d = (yaw - this.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; this.yaw += d * (1 - Math.exp(-k * dt)); }
  faceTo(p, k, dt) { this.face(Math.atan2(-(p.x - this.pos.x), -(p.z - this.pos.z)), k, dt); }
  /** Walk toward target by the nav graph. Returns true on arrival. */
  walk(target, speed, dt, near = .35) {
    const flat = Math.hypot(target.x - this.pos.x, target.z - this.pos.z); if (flat < near && Math.abs(target.y - this.pos.y) < 1.6) { this.path = null; this.speedNow = 0; return true; }
    if (!this.path || this.pathTo.distanceTo(target) > 1.2 || G.time > this.repath) { this.path = findPath(this.pos, target, this.pass); this.pathTo = target.clone(); this.repath = G.time + 2.5 + Math.random(); }
    while (this.path.length > 1 && Math.hypot(this.path[0].x - this.pos.x, this.path[0].z - this.pos.z) < .4) this.path.shift(); const n = this.path[0] ?? target, d = v(n.x - this.pos.x, 0, n.z - this.pos.z), l = d.length() || 1; d.divideScalar(l); const s = Math.min(speed * dt, l);
    const from = this.pos.clone(); from.y += .45; const to = from.clone().addScaledVector(d, s + .25), hit = G.physics.sweep(from, to, .18, HITS.castWorld); if (hit && hit.info.mech?.tap && !hit.info.mech.locked && this.opensDoors !== false && hit.info.mech.closed) hit.info.mech.tap(); let blocked = false;
    if (hit) {   // slide along what is in the way; straight into it, feel the way round, now left, now right
      const nn = hit.normal.clone().setY(0), into = d.dot(nn); if (into < 0) d.addScaledVector(nn, -into); this.stuck = (this.stuck ?? 0) + dt;
      if (d.length() < .3) { d.set(-nn.z, 0, nn.x).normalize().multiplyScalar(Math.floor(this.stuck / 1.1) % 2 ? -1 : 1); const h = G.physics.sweep(from, from.clone().addScaledVector(d, s + .25), .18, HITS.castWorld); blocked = !!h && h.normal.dot(d) < -.3; }
      if (this.stuck > .8 && flat < 1.7 && Math.abs(target.y - this.pos.y) < 1.6) { this.path = null; this.stuck = this.speedNow = 0; return true; }   // as near as it gets
      if (this.stuck > 3.2) { this.stuck = 0; const n = nearestNode(this.pos)?.pos; if (n && !this.watched(.3)) this.pos.copy(n); this.path = n ? [n.clone(), ...findPath(n, target, this.pass)] : null; this.repath = G.time + 4; }
    } else this.stuck = Math.max(0, (this.stuck ?? 0) - dt);
    if (!blocked) { this.pos.x += d.x * s; this.pos.z += d.z * s; this.pos.y += (this.floor(this.pos) - this.pos.y) * Math.min(1, dt * (12 + speed * 5)); }
    this.speedNow = speed; this.face(Math.atan2(-d.x, -d.z), 9, dt); return false;
  }
  stop() { this.path = null; this.speedNow = 0; }
  randomNode(min = 4, max = 30) { const L = G.level.nav.filter((n) => { const d = n.pos.distanceTo(this.pos); return d > min && d < max; }); return L.length ? L[Math.floor(Math.random() * L.length)].pos.clone() : this.home.clone(); }
  mark(name) { const m = G.level.marks[name]; return m?.length ? m[Math.floor(Math.random() * m.length)] : null; }
}
export function nearestNode(p) { let b = null, bd = 1e9; for (const n of G.level.nav) { const d = n.pos.distanceToSquared(p) + Math.abs(n.pos.y - p.y) * 6; if (d < bd) { bd = d; b = n; } } return b; }
/** Leave out the first point when the second is in plain reach: nobody walks back to a crossing first. Three lines at knee height, a body apart. */
function trim(a, P) {
  const far = (p) => Math.hypot(p.x - P[1].x, p.z - P[1].z); if (P.length === 2 && far(a) < far(P[0]) && Math.abs(P[1].y - a.y) < .5) return [P[1]];   // the last stretch: no going back for another run at it
  while (P.length > 1 && Math.abs(P[1].y - a.y) < .3) { const b = P[1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, x = (b.z - a.z) / l * .3, z = -(b.x - a.x) / l * .3; if (l > 14 || ![-1, 0, 1].every((k) => G.physics.clear({ x: a.x + x * k, y: a.y + .3, z: a.z + z * k }, new THREE.Vector3(b.x + x * k, b.y + .3, b.z + z * k)))) break; P.shift(); } return P;
}
/** A* over the level's path graph; ends with the exact target. */
export function findPath(a, b, pass = null) {
  const N = G.level.nav; if (!N.length || (a.distanceTo(b) < 3 && G.physics.clear({ x: a.x, y: a.y + .5, z: a.z }, new THREE.Vector3(b.x, b.y + .5, b.z)))) return [b.clone()];
  const s = nearestNode(a), e = nearestNode(b); if (s === e) return trim(a, [s.pos.clone(), b.clone()]); const open = [s.i], g = new Map([[s.i, 0]]), from = new Map(), f = new Map([[s.i, 0]]);
  while (open.length) { let k = 0; for (let i = 1; i < open.length; i++) if (f.get(open[i]) < f.get(open[k])) k = i; const c = open.splice(k, 1)[0]; if (c === e.i) { const out = [b.clone()]; let q = c; while (q !== undefined) { out.unshift(N[q].pos.clone()); q = from.get(q); } return trim(a, out); } for (const m of N[c].links) { if (pass && !pass(N[m])) continue; const t = g.get(c) + N[c].pos.distanceTo(N[m].pos); if (t < (g.get(m) ?? 1e9)) { from.set(m, c); g.set(m, t); f.set(m, t + N[m].pos.distanceTo(e.pos)); if (!open.includes(m)) open.push(m); } } }
  return [b.clone()];
}
