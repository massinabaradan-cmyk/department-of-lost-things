// Everything red goes through here, so that one switch can turn it into ink and stuffing.
//   gory()                                              is gore on?
//   splat(L, 'pool', [x, y, z], { yaw, size })          thick wet blood with scraps in it; wall: true = a mark on a wall, facing +z at yaw 0
//   burst(pos, dir, n)                                  what flies when somebody is torn: spray, lumps, bone
//   bleed(pos, { n, dir, floor })                       drops that fall and stain, any time
//   drip(L, [x, y, z])                                  something up there is still leaking
//   gib(g, 'ribcage', [x, y, z], size, { rot, tint })   parts, for a Geo
import * as THREE from 'three';
import { G } from '../core/g.js';
import { Geo } from './geo.js';
import { mat } from './psx.js';
import { repaint } from './textures.js';
export const gory = () => G.gore !== false;
/** Called with the settings. Everything already hanging in the world changes on the spot. */
export function setGore(on) { on = !!on; if (on === gory()) { G.gore = on; return; } G.gore = on; repaint(/^gore_/); G.events.emit('gore', on); }

const CELL = { gore_pool: 0, gore_smear: 1, gore_hand: 2, gore_spray: 3, gore_drip: 4, gore_spot: 5 }, MARK = { blend: true, cut: .3, decal: true }, HP = Math.PI / 2;
const cell = (kind) => { const i = CELL[kind.startsWith('gore_') ? kind : 'gore_' + kind] ?? 0, x = i % 3 / 3, y = 1 - (i / 3 | 0) / 2, e = .004; return [x + e, y - .5 + e, x + 1 / 3 - e, y - e]; };
let lift = 0;
const WET = { gloss: .32, sat: .95, tint: 0xa08c8c };
/** Blood that lies there: a thick, uneven skin with a rounded edge and a few drops beside it. w, l: metres. */
function lake(g, w, l, r, bits = true) {
  const A = [r() * 6, r() * 6, r() * 6], N = 36, R = (a) => .8 + .1 * Math.sin(a * 2 + A[0]) + .07 * Math.sin(a * 3 + A[1]) + .05 * Math.sin(a * 5 + A[2]), H = Math.min(.02, .007 + Math.min(w, l) * .006), ring = [[0, 1], [.7, 1], [.9, .8], [.975, .4], [1, 0]], P = (j, i) => { const a = i / N * Math.PI * 2, k = R(a) * ring[j][0]; return [Math.cos(a) * k * w / 2, ring[j][1] * H, Math.sin(a) * k * l / 2]; };
  g.round(true, () => { for (let i = 0; i < N; i++) { g.tri(P(0, 0), P(1, i + 1), P(1, i), { tex: 'gore_wet' }); for (let j = 1; j < 4; j++) g.quad(P(j + 1, i), P(j, i), P(j, i + 1), P(j + 1, i + 1), { tex: 'gore_wet' }); } }, .3);
  if (bits) for (let i = 0; i < 7; i++) { const a = r() * 6.28, d = .55 + r() * .28, s = .02 + r() * .05; g.lathe({ profile: [[s, 0], [s * .8, .006], [0, .009]], seg: 9, caps: false, at: [Math.cos(a) * d * w, 0, Math.sin(a) * d * l], tex: 'gore_wet' }); }
}
/** Pieces that came off: a few wet lumps and a splinter of bone. */
function scraps(g, n, spread, r) { for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * spread, s = .025 + r() * .05, at = [Math.cos(a) * d, s * .5, Math.sin(a) * d]; if (i % 4 === 3) g.tube({ path: [[at[0] - s, at[1], at[2]], [at[0], at[1] + .012, at[2] + .01], [at[0] + s * 1.3, at[1], at[2] + s * .6]], r: .011, seg: 6, tex: 'gore_bone' }); else g.at(at, [r() * 3, r() * 3, r() * 3], () => { const k = r() * 6, R = 8; g.lathe({ profile: Array.from({ length: R + 1 }, (_, q) => { const e = Math.PI * q / R; return [q % R ? Math.sin(e) * s * (.72 + Math.sin(e * 2.3 + k) * .22) : 0, -Math.cos(e) * s * 1.1]; }), seg: 12, squash: .62, caps: false, color: 0xb0a0a0, tex: 'gore_flesh' }); }); } }
/** size: metres, or [width, length]. On floors the picture's top points north (-z) at yaw 0: a smear is thick at that end. tilt turns a mark on a wall. k: tint, for older marks. */
export function splat(L, kind, at, { yaw = 0, size = 1, wall = false, tilt = 0, color = 0xffffff } = {}) {
  const [w, h] = Array.isArray(size) ? size : [size, size], e = .006 + (lift = (lift + 1) % 7) * .0012;   // two marks that overlap must not share a height
  if (!wall) { const long = Array.isArray(size) && h > w * 1.4; L.dyn({ at, yaw, mat: WET, build: (g) => { if (!long) { lake(g, w * .62, h * .55, L.r); scraps(g, 5, w * .3, L.r); return; } for (let i = 0; i < 6; i++) { const k = 1 - i / 7; g.at([(L.r() - .5) * w * .3, 0, -h * .4 + i * h * .15], [0, L.r() - .5, 0], () => lake(g, w * .5 * k, h * .15 * (1.2 - k * .3), L.r, i % 2 === 0)); } scraps(g, 3, w * .3, L.r); } }); return; }
  L.at(at, yaw, () => L.deco((g) => { const o = { tex: 'gore_marks', color, uv: cell(kind), tess: .7, mat: MARK }; wall ? g.at([0, 0, 0], [0, 0, tilt], () => g.quad([-w / 2, -h / 2, e], [w / 2, -h / 2, e], [w / 2, h / 2, e], [-w / 2, h / 2, e], o)) : g.quad([-w / 2, e, h / 2], [w / 2, e, h / 2], [w / 2, e, -h / 2], [-w / 2, e, -h / 2], o); })); return L;
}

// ---------------------------------------------------------------- drops
const DROPS = 140, STAINS = 90, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), P0 = new THREE.Vector3(); let pool = null;
const inst = (g, o, n) => { const src = g.build(o).children[0], m = new THREE.InstancedMesh(src.geometry, src.material, n); m.count = 0; m.visible = false; m.frustumCulled = false; G.scene.add(m); return m; };
function wake() {
  const d = new Geo(); d.lathe({ profile: [[0, -.42], [.2, -.36], [.33, -.2], [.34, -.02], [.24, .22], [.11, .55], [0, .95]], seg: 12, caps: false, tex: 'gore_wet', color: 0xffffff }); const f = new Geo(); lake(f, 1, 1, Math.random, false);
  pool = { drops: inst(d, WET, DROPS), stains: inst(f, WET, STAINS), live: [], marks: [], next: 0, heard: -9 }; for (const k of ['drops', 'stains']) pool[k].instanceMatrix.setUsage(THREE.DynamicDrawUsage);
}
G.events.on('level:unload', () => { if (pool) { pool.live.length = pool.marks.length = 0; pool.next = 0; } chunks.length = 0; }); G.events.on('level:ready', (L) => { if (!pool) wake(); L.tick((t, dt) => { flow(dt); tumble(dt); }); });
/** n drops from pos (anything with x, y, z), thrown along dir (its length is the speed). floor: height to land on, looked up when left out; false = leave no stain. */
export function bleed(pos, { n = 8, dir = null, floor = null, spread = 1, size = 1 } = {}) {
  if (!pool || !G.level) return; const r = Math.random; P0.set(pos.x, pos.y, pos.z); if (floor === null) floor = G.physics?.ray(P0, { x: 0, y: -1, z: 0 }, 8)?.pos.y ?? -99;
  for (let i = 0; i < n; i++) { if (pool.live.length >= DROPS) pool.live.shift(); pool.live.push({ p: P0.clone(), v: new THREE.Vector3((dir?.x ?? 0) + (r() - .5) * 1.6 * spread, (dir?.y ?? 0) + r() * 1.3 * spread, (dir?.z ?? 0) + (r() - .5) * 1.6 * spread), s: (.006 + r() * r() * .024) * size, y: floor === false ? -99 : floor, t: 0 }); }
}
function flow(dt) {
  if (!pool.live.length && !pool.drops.count && !pool.marks.some((m) => m.t < 1)) { pool.stains.count = pool.marks.length; pool.stains.visible = !!pool.marks.length; return; }
  pool.live = pool.live.filter((d) => { d.t += dt; d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y > d.y + .01) return d.t < 3; if (d.y > -90) stain(d); return false; });
  pool.live.forEach((d, i) => { D.copy(d.v).negate().normalize(); Q.setFromUnitVectors(Y, D); M.compose(d.p, Q, S.set(d.s, d.s * (1 + d.v.length() * .6), d.s)); pool.drops.setMatrixAt(i, M); }); pool.drops.count = pool.live.length; pool.drops.visible = !!pool.live.length; pool.drops.instanceMatrix.needsUpdate = true;
  pool.marks.forEach((m, i) => { if (m.t >= 1 && !m.fresh) return; m.fresh = false; m.t = Math.min(1, m.t + dt * 5); const k = m.s * (.45 + .55 * m.t); Q.setFromAxisAngle(Y, m.a); M.compose(m.p, Q, S.set(k, .45, k)); pool.stains.setMatrixAt(i, M); pool.stains.instanceMatrix.needsUpdate = true; }); pool.stains.count = pool.marks.length; pool.stains.visible = !!pool.marks.length;
}
function stain(d) { const m = { p: d.p.clone().setY(d.y + .008 + (pool.next % 5) * .001), a: Math.random() * 6.28, s: d.s * (4 + Math.random() * 7), t: 0, fresh: true }; if (pool.marks.length < STAINS) pool.marks.push(m); else pool.marks[pool.next] = m; pool.next = (pool.next + 1) % STAINS; if (G.time - pool.heard > .12) { pool.heard = G.time; G.audio?.play('gore_drop', { pos: d.p.clone(), vol: Math.min(1, d.s * 16) }); } }
/** Lumps and splinters that fly, land and stay a while. */
export function burst(pos, { dir = null, n = 9, speed = 3 } = {}) {
  const L = G.level; if (!L || !gory()) return; for (let i = 0; i < n; i++) { const g = new Geo(); scraps(g, i % 4 === 3 ? 4 : 2, .02, Math.random); const o = g.build(WET), v = new THREE.Vector3((Math.random() - .5) * speed + (dir?.x ?? 0), 1.2 + Math.random() * speed, (Math.random() - .5) * speed + (dir?.z ?? 0)), y = (G.physics.ray(pos, { x: 0, y: -1, z: 0 }, 6)?.pos.y ?? pos.y - 1) + .02; o.position.copy(pos); L.group.add(o); const f = { o, v, y, t: 0 }; chunks.push(f); if (chunks.length > 48) { const x = chunks.shift(); x.o.traverse((m) => m.geometry?.dispose()); x.o.removeFromParent(); } }
}
const chunks = [];
function tumble(dt) { for (const f of chunks) { if (f.rest) continue; f.t += dt; f.v.y -= 9.8 * dt; f.o.position.addScaledVector(f.v, dt); f.o.rotation.x += 8 * dt; f.o.rotation.z += 6 * dt; if (f.o.position.y < f.y) { f.o.position.y = f.y; if (f.v.y < -1.5) { f.v.multiplyScalar(.35); f.v.y *= -.8; } else f.rest = true; } } }
/** A pool that appears and spreads while the game runs: { at: Vector3 on the floor, size, sec }. Goes with the place. */
export function puddle(at, { size = 1.2, sec = 6, kind = 'pool' } = {}) {
  const L = G.level; if (!L) return null; const g = new Geo(); lake(g, .9, .8, Math.random); const o = g.build(WET), t0 = G.time; o.position.set(at.x, at.y + .014, at.z); o.rotation.y = (at.x * 7 + at.z * 13) % 6.28; o.scale.setScalar(.01); L.group.add(o);
  let done = false; L.tick(() => { if (done) return; const u = Math.min(1, (G.time - t0) / sec); { const k = size * Math.max(.01, 1 - (1 - u) ** 3); o.scale.set(k, 1, k); } done = u === 1; }); return o;
}
/** Drops from at (local, under a ceiling) every second or two, into a pool that is a little larger each time you come back. from: how far along it is. */
export function drip(L, at, { size = 1.1, every = 1.7, from = .35 } = {}) {
  const p = L.w(at), g = new Geo(); lake(g, .9, .85, L.r); const o = g.build(WET); L.group.add(o); o.position.copy(p); o.rotation.y = p.x * 3; let floor = null, k = from, next = .5 + (p.x * p.x) % 1;
  L.tick((t, dt) => { floor ??= G.physics.ray(p, { x: 0, y: -1, z: 0 }, 9)?.pos.y ?? p.y - 2; o.position.y = floor + .013; k = Math.min(1, k + dt / 240); o.scale.set(size * k, 1, size * k); if ((next -= dt) > 0 || p.distanceToSquared(G.player.head) > 196) return; next = every * (.7 + Math.random() * .7); bleed(p, { n: 1, spread: .04, floor: floor + .004, size: 1.3 }); }); return o;
}

// ---------------------------------------------------------------- parts
/** kinds: ribcage organ eyeball hand spine stump husk. Origin at the middle, size = the longest side in metres, front +z. Under 60 triangles each. */
export function gib(g, kind, at = [0, 0, 0], size = .3, { rot = [0, 0, 0], tint = 0xffffff, skin = 'gore_skin' } = {}) {
  const T = (tex, o = {}) => ({ tex, color: tint, ...o }); return g.at(at, rot, () => PARTS[kind]?.(g, T, skin), size);
}
const PARTS = {
  /** a cage opened down the front: three pairs, one of them broken short, something dark behind them */
  ribcage(g, T) {
    g.box({ size: [.09, 1, .1], at: [0, 0, -.24], faces: 'sew', uv: [0, 0, .25, 1.6], ...T('gore_bone') }); g.lathe({ profile: [[.1, -.4], [.24, -.05], [.12, .42]], seg: 4, caps: false, squash: .6, at: [0, 0, -.12], ...T('gore_flesh') });
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const y = .36 - i * .28, w = .33 + (i % 2) * .07, h = .07, R = [[.04, .06, -.22], [w * .8, .07, -.2], [w, -.02, .02], [.17, -.13, .24]], o = { ...T('gore_bone'), uv: [.3, 0, .55, .7], mat: { double: true } }, broken = i === 2 && s > 0; for (let k = 0; k < (broken ? 2 : 3); k++) { const [a, b] = [R[k], R[k + 1]], e = k === 2 ? .7 : 1; g.quad([s * a[0], y + a[1] - h, a[2]], [s * b[0], y + b[1] - h * e, b[2]], [s * b[0], y + b[1] + h * e, b[2]], [s * a[0], y + a[1] + h, a[2]], o); } }
  },
  organ(g, T) { g.lathe({ profile: [[0, -.42], [.3, -.26], [.36, .06], [.16, .34], [0, .38]], seg: 6, squash: .72, uv: [0, 0, 1.4, 1], ...T('gore_guts') }); g.tube({ path: [[.03, .3, 0], [.14, .46, .02], [.3, .44, .08]], r: .07, seg: 4, ...T('gore_muscle') }); },
  eyeball(g, T) { g.ball({ r: .36, seg: 6, rings: 4, at: [0, 0, .1], uv: [.3, .3, .62, .72], ...T('gore_bone') }); g.lathe({ profile: [[.19, .4], [.1, .475]], seg: 5, rot: [HP, 0, 0], at: [0, 0, 0], caps: false, color: 0x2f7f86, tex: 'white' }); g.box({ size: [.17, .17, .02], at: [0, 0, .475], faces: 's', color: 0x14101e, tex: 'white' }); g.tube({ path: [[0, 0, -.2], [.08, -.1, -.42], [.02, -.2, -.6]], r: .07, seg: 3, ...T('gore_muscle') }); },
  /** three fingers and a thumb, palm up, like everybody's here */
  hand(g, T, skin) {
    const s = T(skin); g.box({ size: [.42, .16, .4], at: [0, 0, .02], faces: 'tewb', uv: [.45, .05, .95, .5], ...s }); for (let i = 0; i < 3; i++) g.box({ size: [.13, .13, .34], at: [-.145 + i * .145, .05, .36], rot: [-.35 - (i % 2) * .3, (i - 1) * -.18, 0], faces: 'tsew', uv: [.7, .55, .9, .9], ...s }); g.box({ size: [.12, .12, .28], at: [.28, .03, .08], rot: [-.2, .8, 0], faces: 'tsew', uv: [.7, .55, .9, .9], ...s });
    g.box({ size: [.36, .15, .04], at: [0, 0, -.19], faces: 'n', uv: [0, 0, .6, .3], ...T('gore_muscle') }); g.box({ size: [.09, .08, .16], at: [.03, .01, -.24], faces: 'nte', uv: [0, 0, .3, .3], ...T('gore_bone') });
  },
  spine(g, T) { for (let i = 0; i < 5; i++) { const y = -.4 + i * .2, z = Math.sin(i * .8) * .05; g.box({ size: [.17, .13, .15], at: [0, y, z], rot: [Math.cos(i * .8) * .2, 0, 0], faces: 'nsew', uv: [0, 0, .35, .3], ...T('gore_bone') }); g.tri([-.03, y, z - .07], [.03, y, z - .07], [0, y - .1, z - .22], T('gore_bone')); g.tri([.03, y, z - .07], [-.03, y, z - .07], [0, y - .1, z - .22], T('gore_bone')); } },
  /** a colleague, emptied, folded over nothing: hangs from its top, opened down the front */
  husk(g, T, skin) {
    const s = { ...T(skin), mat: { double: true } }, q = (a, b, c, d, o) => g.quad(a, b, c, d, { ...s, ...o }); g.lathe({ profile: [[.1, -.48], [.2, -.3], [.17, .12], [.08, .2]], seg: 6, squash: .3, caps: false, uv: [.1, 0, 1.1, 1], ...s }); g.box({ size: [.44, .17, .07], at: [0, .28, .02], rot: [.5, 0, .08], faces: 'sewt', taper: [.9, 1], uv: [.55, .02, .95, .3], ...s });
    for (const k of [-1, 1]) { g.box({ size: [.075, .055, .02], at: [k * .12, .28, .065], rot: [.5, 0, 0], faces: 's', tex: 'gore_wet' }); q([k * .14, .02, .02], [k * .22, .04, .02], [k * .24, .16, 0], [k * .1, .18, 0], { uv: [.6, 0, .8, .3] }); q([k * .17, -.5, .06], [k * .25, -.5, .05], [k * .22, .06, .02], [k * .14, .04, .02], { uv: [.6, .1, .8, .9] }); q([k * .13, -.66, .08], [k * .28, -.64, .06], [k * .25, -.48, .05], [k * .16, -.48, .06], { uv: [.6, .5, .9, .7] }); }
    q([-.05, -.36, .075], [.06, -.36, .075], [.07, .1, .06], [-.04, .1, .06], { tex: 'gore_flesh', uv: [0, 0, .3, 1] });
  },
  /** the end of something that used to go on. Axis +y, cut face up */
  stump(g, T, skin) { g.lathe({ profile: [[.36, -.5], [.32, .1], [.4, .22]], seg: 6, caps: false, uv: [0, 0, 1, 1], ...T(skin) }); g.lathe({ profile: [[.4, .22], [.12, .16]], seg: 6, caps: false, uv: [0, 0, 2, .4], ...T('gore_flesh') }); g.cyl({ r: .12, r2: .09, h: .34, at: [.02, .12, 0], base: true, seg: 4, ...T('gore_bone') }); },
};
PARTS.cut = PARTS.stump;
