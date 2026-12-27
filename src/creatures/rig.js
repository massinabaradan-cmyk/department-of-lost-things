// What the creatures share: a skeleton that costs very few draw calls, springs, one-off cues, looping voices
// and a grip on real items.
//
// Rig: parts are modelled and animated as a hierarchy of rigid joints, but every frame the CPU moves their corners into one
// mesh per texture. That is how the old console did it, and it turns forty draw calls into two.
import * as THREE from 'three';
import { G } from '../core/g.js';
import { Geo } from '../render/geo.js';
import { mat, rgb } from '../render/psx.js';
import { Creature } from './base.js';
const NONE = new THREE.Matrix4(), v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class Rig {
  constructor() { this.root = new THREE.Object3D(); this.object = new THREE.Group(); this.j = {}; this.drawn = []; this.sheets = []; this.soft = []; this.skins = []; }
  /** A joint under another one (null = the feet), with what is modelled on it: joint('elbow', 'arm', [0, -.4, 0], (g) => g.box(...)). */
  joint(name, parent, at = [0, 0, 0], draw = null, rot = null) {
    const o = new THREE.Object3D(); o.rotation.order = 'YXZ'; o.position.set(...at); if (rot) o.rotation.set(...rot); o.rest = o.position.clone(); (parent ? this.j[parent] : this.root).add(o); this.j[name] = o;
    if (draw) { const g = new Geo(); draw(g); this.drawn.push({ o, g }); } return o;
  }
  /** The same without a name: part(parentJoint | null, [x, y, z], (g) => ...) returns the joint itself. */
  part(parent, at = [0, 0, 0], draw = null, rot = null) { const o = new THREE.Object3D(); o.rotation.order = 'YXZ'; o.position.set(...at); if (rot) o.rotation.set(...rot); o.rest = o.position.clone(); (parent ?? this.root).add(o); if (draw) { const g = new Geo(); draw(g); this.drawn.push({ o, g }); } return o; }
  build() { return this.bake().object; }
  update() { this.pose(); }
  /**
   * Loose skin between joints: `n` points that move(points) places every frame, in the creature's own space.
   * quads: [a, b, c, d, [u0, v0, u1, v1], color] as point numbers, counter-clockwise from the front.
   */
  sheet({ tex, mat: mo, n, quads, move }) { this.sheets.push({ tex, mo, C: new Float32Array(n * 3), quads, move }); }
  /**
   * Smooth skin: a mesh of `n` points sharing light across their edges. uv and cols (0..1 a channel) per point, idx = triangles, weld = pairs of
   * points in the same place (a seam) that must share their light. move(points) places them every frame.
   */
  skin({ tex, mat: mo, n, uv, cols = null, idx, weld = [], move }) { this.soft.push({ tex, mo, C: new Float32Array(n * 3), N: new Float32Array(n * 3), n, uv, cols, idx, weld, move }); }
  bake() {
    const B = new Map(), of = (tex, mo) => { const k = `${tex}|${JSON.stringify(mo ?? 0)}`; if (!B.has(k)) B.set(k, { tex, mo, p: [], n: [], u: [], c: [], i: [], runs: [], sheets: [], soft: [] }); return B.get(k); };
    for (const { o, g } of this.drawn) for (const K of g.b.values()) { const s = of(K.tex, K.mo), a = s.p.length; for (const k of ['p', 'n', 'u', 'c']) for (const x of K[k]) s[k].push(x); for (const x of K.i) s.i.push(x + a / 3); s.runs.push({ o, a, b: s.p.length, off: false }); }
    for (const t of this.sheets) { const s = of(t.tex, t.mo), at = s.p.length; for (const [, , , , [u0, v0, u1, v1], col = 0xffffff] of t.quads) { const b = s.p.length / 3, c = rgb(col); for (let k = 0; k < 4; k++) { s.p.push(0, 0, 0); s.n.push(0, 1, 0); s.c.push(...c); } s.u.push(u0, v0, u1, v0, u1, v1, u0, v1); s.i.push(b, b + 1, b + 2, b, b + 2, b + 3); } s.sheets.push({ ...t, at }); }
    for (const t of this.soft) { const s = of(t.tex, t.mo), at = s.p.length, b = at / 3; for (let i = 0; i < t.n; i++) { s.p.push(0, 0, 0); s.n.push(0, 1, 0); s.u.push(t.uv[i * 2], t.uv[i * 2 + 1]); if (t.cols) s.c.push(t.cols[i * 3], t.cols[i * 3 + 1], t.cols[i * 3 + 2]); else s.c.push(1, 1, 1); } for (const i of t.idx) s.i.push(b + i); s.soft.push({ ...t, at }); }
    for (const s of B.values()) {
      const geo = Geo.toBuffer(s), P = geo.attributes.position, N = geo.attributes.normal; P.setUsage(THREE.DynamicDrawUsage); N.setUsage(THREE.DynamicDrawUsage); geo.boundingBox = new THREE.Box3(); geo.boundingSphere = new THREE.Sphere();
      this.skins.push({ geo, P, N, p: new Float32Array(s.p), n: new Float32Array(s.n), runs: s.runs, sheets: s.sheets, soft: s.soft }); this.object.add(new THREE.Mesh(geo, mat(s.tex, s.mo ?? {})));
    }
    this.drawn = null; this.pose(); return this;
  }
  /** Move every corner to where its joint is now. Call after animating. Invisible joints fold away to nothing. */
  pose() {
    this.solve();
    for (const s of this.skins) {
      const P = s.P.array, N = s.N.array, A = s.p, B = s.n; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      const see = (x, y, z) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; };
      for (const r of s.runs) {
        if (!r.o.on) { if (!r.off) { P.fill(0, r.a, r.b); r.off = true; } continue; } r.off = false; const e = r.o.matrixWorld.elements;
        for (let i = r.a; i < r.b; i += 3) {
          let x = A[i], y = A[i + 1], z = A[i + 2]; const X = P[i] = e[0] * x + e[4] * y + e[8] * z + e[12], Y = P[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13], Z = P[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; see(X, Y, Z);
          x = B[i]; y = B[i + 1]; z = B[i + 2]; N[i] = e[0] * x + e[4] * y + e[8] * z; N[i + 1] = e[1] * x + e[5] * y + e[9] * z; N[i + 2] = e[2] * x + e[6] * y + e[10] * z;
        }
      }
      for (const t of s.sheets) {
        t.move(t.C, this.j); const C = t.C; let o = t.at;
        for (const q of t.quads) { const [a, b, c, d] = q, ax = C[a * 3], ay = C[a * 3 + 1], az = C[a * 3 + 2], ux = C[c * 3] - ax, uy = C[c * 3 + 1] - ay, uz = C[c * 3 + 2] - az, wx = C[d * 3] - C[b * 3], wy = C[d * 3 + 1] - C[b * 3 + 1], wz = C[d * 3 + 2] - C[b * 3 + 2], nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
          for (let k = 0; k < 4; k++, o += 3) { const i = q[k] * 3; P[o] = C[i]; P[o + 1] = C[i + 1]; P[o + 2] = C[i + 2]; N[o] = nx; N[o + 1] = ny; N[o + 2] = nz; see(C[i], C[i + 1], C[i + 2]); } }
      }
      for (const t of s.soft) {
        t.move(t.C, this.j); const C = t.C, M = t.N, I = t.idx, l = I.length; M.fill(0);
        for (let q = 0; q < l; q += 3) {
          const a = I[q] * 3, b = I[q + 1] * 3, c = I[q + 2] * 3, ax = C[a], ay = C[a + 1], az = C[a + 2], ux = C[b] - ax, uy = C[b + 1] - ay, uz = C[b + 2] - az, wx = C[c] - ax, wy = C[c + 1] - ay, wz = C[c + 2] - az, nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
          M[a] += nx; M[a + 1] += ny; M[a + 2] += nz; M[b] += nx; M[b + 1] += ny; M[b + 2] += nz; M[c] += nx; M[c + 1] += ny; M[c + 2] += nz;
        }
        for (const [a, b] of t.weld) for (let k = 0; k < 3; k++) M[a * 3 + k] = M[b * 3 + k] = M[a * 3 + k] + M[b * 3 + k];
        P.set(C, t.at); N.set(M, t.at); for (let i = 0; i < C.length; i += 3) see(C[i], C[i + 1], C[i + 2]);
      }
      s.P.needsUpdate = s.N.needsUpdate = true; const b = s.geo.boundingBox; if (x1 < x0) x0 = x1 = y0 = y1 = z0 = z1 = 0; b.min.set(x0, y0, z0); b.max.set(x1, y1, z1); b.getBoundingSphere(s.geo.boundingSphere);
    }
  }
  /** Joint matrices only, in creature space. */
  solve() { const go = (o, M, on) => { o.on = on && o.visible; o.updateMatrix(); o.matrixWorld.multiplyMatrices(M, o.matrix); for (const c of o.children) go(c, o.matrixWorld, o.on); }; go(this.root, NONE, true); }
  /** Where a point on a joint is, in creature space. */
  at(name, p = [0, 0, 0]) { return v3(...p).applyMatrix4(this.j[name].matrixWorld); }
  dispose() { for (const s of this.skins) s.geo.dispose(); }
}

export const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, TAU = Math.PI * 2;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** 0 to 1 with a bit of overshoot at the end: things popping out. */
export const pop = (x) => { const t = clamp(x, 0, 1) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };
/** 0 at both ends, 1 in the middle. */
export const hump = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return Math.sin(t * Math.PI); };
export const round = (x, n = 100) => Math.round(x * n) / n;
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const rand = (a, b) => a + Math.random() * (b - a);
/** Rectangle of a painted sheet as uv, in pixels from its top left corner. */
export const area = (W, H = W) => (x, y, w, h) => [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H];

export class Beast extends Creature {
  /** Override: model(rig) adds the joints, pose(dt, t) animates them on every machine, onCue(name) reacts to cue(name). */
  model() {} pose() {} onCue() {}
  build() { this.rig = new Rig(); this.model(this.rig); this.rig.bake(); this.j = this.rig.j; this.object.add(this.rig.object); this.sp = {}; this.loops = {}; this.later = []; this.dt = 1 / 60; }
  dispose() { for (const k of Object.keys(this.loops)) this.voice(k, 0); this.rig.dispose(); const it = this.cargo; if (it) this.letGo(); }
  animate(dt, t) {
    this.dt = dt; const c = this.data.cue ?? {}; if (!this.heard) this.heard = { ...c }; else for (const k in c) if (c[k] !== this.heard[k]) { this.heard[k] = c[k]; this.onCue(k); }
    if (this.later.length) { const now = this.later.filter((l) => (l.t -= dt) <= 0); if (now.length) { this.later = this.later.filter((l) => l.t > 0); for (const l of now) l.f(); } }
    if (!this.hidden) { this.pose(dt, t); this.rig.pose(); } for (const h of Object.values(this.loops)) h.setPos?.(this.mouth()); this.glue();
  }
  /** Something every player should see or hear once. Host only; onCue(name) then runs on every machine. */
  cue(name) { this.data.cue = { ...this.data.cue, [name]: (this.data.cue?.[name] ?? 0) + 1 }; }
  after(t, f) { this.later.push({ t, f }); }
  mouth() { return this.pos.clone().setY(this.pos.y + (this.height ?? .8)); }
  /** A looping sound at volume vol; 0 stops it. Call every frame from pose(). */
  voice(name, vol, o = {}) { const h = this.loops[name]; if (vol <= .01) { if (h) { h.stop?.(.4); delete this.loops[name]; } return; } if (!h) { const n = this.sound(name, { loop: true, vol, ...o }); if (n) this.loops[name] = n; } else { h.setVol?.(vol); if (o.rate) h.setRate?.(o.rate); } }
  /** Damped spring: w = speed, z = damping (1 = none left over, .3 = wobbly). Stable at any frame time. */
  spring(k, to, w = 10, z = .6) { const s = this.sp[k] ??= { x: to, v: 0 }, dt = this.dt, a = w * w * dt, d = 1 / (1 + 2 * dt * z * w + dt * a), x = ((1 + 2 * dt * z * w) * s.x + dt * s.v + dt * a * to) * d; s.v = (s.v + a * (to - s.x)) * d; return s.x = x; }
  /** Kick a spring, so that a part jumps and settles. */
  kick(k, v) { (this.sp[k] ??= { x: 0, v: 0 }).v += v; }

  // ---- places
  /** Creature space to world and back. */
  out(p) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return v3(p.x * c + p.z * s + this.pos.x, p.y + this.pos.y, -p.x * s + p.z * c + this.pos.z); }
  into(p) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), x = p.x - this.pos.x, z = p.z - this.pos.z; return v3(x * c - z * s, p.y - this.pos.y, x * s + z * c); }
  roof(p = this.pos, max = 9) { const h = G.physics.ray({ x: p.x, y: p.y + .3, z: p.z }, { x: 0, y: 1, z: 0 }, max); return h ? h.t + .3 : max; }
  open(m) { if (!m || m.locked || !m.closed) return; const l = m.local?.(this.pos); m.auto = (m.both && l ? Math.sign(l.z || 1) : 1) * (m.max ?? 1) * .82; m.touched?.(); m.sync?.(); }
  doors(max) { return [...G.interact.mechs.values()].filter((m) => m.pivot && m.wp.distanceTo(this.pos) < max); }

  // ---- players
  /** 1 when somebody looks straight at p, less further off; walls count. */
  looks(p, at, far = 30) { const d = at.clone().sub(p.head), l = d.length(); if (l > far || l < .01) return -1; const k = d.divideScalar(l).dot(v3(0, 0, -1).applyQuaternion(p.quat)); return k > 0 && G.physics.clear(p.head, at) ? k : -1; }
  /** Seconds somebody has hardly moved their head. */
  still(p, dt = 0) { const M = this.calmed ??= new Map(), s = M.get(p.id) ?? { p: p.head.clone(), t: 0, at: 0 }; if (s.at !== G.time) { s.at = G.time; if (s.p.distanceTo(p.head) > .16) { s.p.copy(p.head); s.t = 0; } else s.t += dt; } M.set(p.id, s); return s.t; }
  holding(p) { return [...G.interact.items.values()].filter((it) => it.holders.some((h) => (p.local ? h.local : !h.local && h.player === p.id))); }
  holderOf(it) { return G.players().find((p) => it.holders.some((h) => (p.local ? h.local : !h.local && h.player === p.id))) ?? null; }

  // ---- real items in its grip: data.c = item id. Whoever held the thing lets go, the host moves the body, everyone glues the picture to grip().
  /** Override: { p (creature space), q } where the carried thing sits; box = its size in its own space. */
  grip() { return { p: v3(0, this.height ?? 1, 0), q: null }; }
  get cargo() { return this.data.c ? G.interact.items.get(this.data.c) ?? null : null; }
  take(it) { this.data.c = it.id; it.carrier = this.id; it.wake?.(); this.tookT = G.time; }
  letGo(vel = null) { const it = this.cargo; this.data.c = 0; if (!it) return null; it.carrier = null; if (it.mine && !it.held) { it.body.setGravityScale(1, true); it.body.setLinvel(vel ?? { x: 0, y: 0, z: 0 }, true); it.body.setAngvel({ x: 0, y: 0, z: 0 }, true); } return it; }
  glue() {
    const it = this.cargo; if (this.data.c !== this.hadC) { this.hadC = this.data.c; if (it) for (const h of [...it.holders]) if (h.local) G.interact.release(h.i, true); } if (!it) { if (this.data.c && G.net?.isHost !== false) this.data.c = 0; return; }
    const host = G.net?.isHost !== false; if (it.held) { if (host && G.time - this.tookT > .7) { const p = this.holderOf(it); this.data.c = 0; it.carrier = null; this.onSnatched?.(it, p); } return; }
    const g = this.grip(boxOf(it)), q = new THREE.Quaternion().setFromAxisAngle(UP, this.yaw), p = this.out(g.p); if (g.q) q.multiply(g.q); it.owner = null;
    if (host) { it.body.setLinvel(ZERO, true); it.body.setAngvel(ZERO, true); it.body.setGravityScale(0, true); it.setPose(p, q); } else { it.object.position.copy(p); it.object.quaternion.copy(q); }
  }
}
const UP = v3(0, 1, 0), ZERO = { x: 0, y: 0, z: 0 };
/** Size of an item in its own space. */
export function boxOf(it) { if (!it.box) { const b = it.box = new THREE.Box3(), t = new THREE.Box3(); it.object.traverse((o) => { if (!o.geometry) return; o.geometry.computeBoundingBox(); o.updateMatrix(); t.copy(o.geometry.boundingBox); if (o !== it.object) t.applyMatrix4(o.matrix); b.union(t); }); if (b.isEmpty()) b.set(v3(-.1, -.1, -.1), v3(.1, .1, .1)); } return it.box; }
