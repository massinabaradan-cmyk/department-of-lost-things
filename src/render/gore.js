// Everything red goes through here, so that one switch can turn it into ink and stuffing.
//   gory()                                              is gore on?
//   splat(L, 'gore_pool', [x, y, z], { yaw, size })     baked mark on a floor; wall: true = on a wall, facing +z at yaw 0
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
/** size: metres, or [width, length]. On floors the picture's top points north (-z) at yaw 0: a smear is thick at that end. tilt turns a mark on a wall. k: tint, for older marks. */
export function splat(L, kind, at, { yaw = 0, size = 1, wall = false, tilt = 0, color = 0xffffff } = {}) {
  const [w, h] = Array.isArray(size) ? size : [size, size], e = .006 + (lift = (lift + 1) % 7) * .0012;   // two marks that overlap must not share a height
  L.at(at, yaw, () => L.deco((g) => { const o = { tex: 'gore_marks', color, uv: cell(kind), tess: .7, mat: MARK }; wall ? g.at([0, 0, 0], [0, 0, tilt], () => g.quad([-w / 2, -h / 2, e], [w / 2, -h / 2, e], [w / 2, h / 2, e], [-w / 2, h / 2, e], o)) : g.quad([-w / 2, e, h / 2], [w / 2, e, h / 2], [w / 2, e, -h / 2], [-w / 2, e, -h / 2], o); })); return L;
}

// ---------------------------------------------------------------- drops
const DROPS = 60, STAINS = 90, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), P0 = new THREE.Vector3(); let pool = null;
const inst = (g, o, n) => { const src = g.build(o).children[0], m = new THREE.InstancedMesh(src.geometry, src.material, n); m.count = 0; m.visible = false; m.frustumCulled = false; G.scene.add(m); return m; };
function wake() {
  const d = new Geo(); d.lathe({ profile: [[0, -.5], [.4, -.18], [0, .9]], seg: 4, caps: false, tex: 'gore_wet', color: 0xffd0d0 }); const f = new Geo(); f.quad([-.5, 0, .5], [.5, 0, .5], [.5, 0, -.5], [-.5, 0, -.5], { tex: 'gore_marks', uv: cell('spot') });
  pool = { drops: inst(d, {}, DROPS), stains: inst(f, MARK, STAINS), live: [], marks: [], next: 0, heard: -9 }; for (const k of ['drops', 'stains']) pool[k].instanceMatrix.setUsage(THREE.DynamicDrawUsage);
}
G.events.on('level:unload', () => { if (pool) { pool.live.length = pool.marks.length = 0; pool.next = 0; } }); G.events.on('level:ready', (L) => { if (!pool) wake(); L.tick((t, dt) => flow(dt)); });
/** n drops from pos (anything with x, y, z), thrown along dir (its length is the speed). floor: height to land on, looked up when left out; false = leave no stain. */
export function bleed(pos, { n = 8, dir = null, floor = null, spread = 1, size = 1 } = {}) {
  if (!pool || !G.level) return; const r = Math.random; P0.set(pos.x, pos.y, pos.z); if (floor === null) floor = G.physics?.ray(P0, { x: 0, y: -1, z: 0 }, 8)?.pos.y ?? -99;
  for (let i = 0; i < n; i++) { if (pool.live.length >= DROPS) pool.live.shift(); pool.live.push({ p: P0.clone(), v: new THREE.Vector3((dir?.x ?? 0) + (r() - .5) * 1.6 * spread, (dir?.y ?? 0) + r() * 1.3 * spread, (dir?.z ?? 0) + (r() - .5) * 1.6 * spread), s: (.022 + r() * .03) * size, y: floor === false ? -99 : floor, t: 0 }); }
}
function flow(dt) {
  if (!pool.live.length && !pool.drops.count && !pool.marks.some((m) => m.t < 1)) { pool.stains.count = pool.marks.length; pool.stains.visible = !!pool.marks.length; return; }
  pool.live = pool.live.filter((d) => { d.t += dt; d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y > d.y + .01) return d.t < 3; if (d.y > -90) stain(d); return false; });
  pool.live.forEach((d, i) => { D.copy(d.v).negate().normalize(); Q.setFromUnitVectors(Y, D); M.compose(d.p, Q, S.set(d.s, d.s * (1 + d.v.length() * .35), d.s)); pool.drops.setMatrixAt(i, M); }); pool.drops.count = pool.live.length; pool.drops.visible = !!pool.live.length; pool.drops.instanceMatrix.needsUpdate = true;
  pool.marks.forEach((m, i) => { if (m.t >= 1 && !m.fresh) return; m.fresh = false; m.t = Math.min(1, m.t + dt * 5); const k = m.s * (.45 + .55 * m.t); Q.setFromAxisAngle(Y, m.a); M.compose(m.p, Q, S.set(k, 1, k)); pool.stains.setMatrixAt(i, M); pool.stains.instanceMatrix.needsUpdate = true; }); pool.stains.count = pool.marks.length; pool.stains.visible = !!pool.marks.length;
}
function stain(d) { const m = { p: d.p.clone().setY(d.y + .008 + (pool.next % 5) * .001), a: Math.random() * 6.28, s: d.s * (5 + Math.random() * 4), t: 0, fresh: true }; if (pool.marks.length < STAINS) pool.marks.push(m); else pool.marks[pool.next] = m; pool.next = (pool.next + 1) % STAINS; if (G.time - pool.heard > .12) { pool.heard = G.time; G.audio?.play('gore_drop', { pos: d.p.clone(), vol: Math.min(1, d.s * 16) }); } }
/** A pool that appears and spreads while the game runs: { at: Vector3 on the floor, size, sec }. Goes with the place. */
export function puddle(at, { size = 1.2, sec = 6, kind = 'pool' } = {}) {
  const L = G.level; if (!L) return null; const g = new Geo(); g.quad([-.5, 0, .5], [.5, 0, .5], [.5, 0, -.5], [-.5, 0, -.5], { tex: 'gore_marks', uv: cell(kind) }); const o = g.build(MARK), t0 = G.time; o.position.set(at.x, at.y + .014, at.z); o.rotation.y = (at.x * 7 + at.z * 13) % 6.28; o.scale.setScalar(.01); L.group.add(o);
  let done = false; L.tick(() => { if (done) return; const u = Math.min(1, (G.time - t0) / sec); o.scale.setScalar(size * Math.max(.01, 1 - (1 - u) ** 3)); done = u === 1; }); return o;
}
/** Drops from at (local, under a ceiling) every second or two, into a pool that is a little larger each time you come back. from: how far along it is. */
export function drip(L, at, { size = 1.1, every = 1.7, from = .35 } = {}) {
  const p = L.w(at), g = new Geo(); g.quad([-.5, 0, .5], [.5, 0, .5], [.5, 0, -.5], [-.5, 0, -.5], { tex: 'gore_marks', uv: cell('pool') }); const o = g.build(MARK); L.group.add(o); o.position.copy(p); o.rotation.y = p.x * 3; let floor = null, k = from, next = .5 + (p.x * p.x) % 1;
  L.tick((t, dt) => { floor ??= G.physics.ray(p, { x: 0, y: -1, z: 0 }, 9)?.pos.y ?? p.y - 2; o.position.y = floor + .013; k = Math.min(1, k + dt / 240); o.scale.setScalar(size * k); if ((next -= dt) > 0 || p.distanceToSquared(G.player.head) > 196) return; next = every * (.7 + Math.random() * .7); bleed(p, { n: 1, spread: .04, floor: floor + .004, size: 1.3 }); }); return o;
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
