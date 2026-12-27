// The clerks: what players look like, to others and to themselves. A small monkey species of our own, bred by long service: whiskers like
// mutton chops, dark forearms like oversleeves, a pale shirt front, ink on the fingertips, and a tail that carries the luggage tag.
// One skeleton per clerk (creatures/rig.js) and four draw calls: skin, hat sheet, name tag, shadow. Body, arms, legs, tail, lids and snout
// are loose skin whose corners are worked out every frame; the rest are rigid parts. All sums are relative to the head.
//
// Hand space, everywhere in the game: fingers point to -Z, the back of the hand to +Y.
import * as THREE from 'three';
import { CFG } from '../core/config.js';
import { G } from '../core/g.js';
import { mat } from '../render/psx.js';
import { Painter, canvasTexture } from '../render/textures.js';
import { SKIN, paintClerk, paintTag } from '../render/paint/avatar.js';
import { HEAD, EYE as SOCKET, MOUTH, ease, front, lock, pebble, sausage, solid, tubeMesh } from './sculpt.js';
import { Rig, area, clamp, lerp, smooth } from '../creatures/rig.js';
import { HATS, dressNeck } from './hats.js';
import { FACES } from './faces.js';
import { SCHEMES, EARS, TUFTS, TAILS, NECKS, PLAIN, cleanLook as clean } from './looks.js';
const EYE = CFG.player.eye, TAU = Math.PI * 2, A = area(256), UV = Object.fromEntries(Object.entries(SKIN).map(([k, [x, y, w, h]]) => [k, A(x + .6, y + .6, w - 1.2, h - 1.2)])), v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = v3(0, 1, 0), num = Number.isFinite, T = { tex: 'clerk' };
const part = (uv, u0, v0, u1, v1) => [uv[0] + (uv[2] - uv[0]) * u0, uv[1] + (uv[3] - uv[1]) * v0, uv[0] + (uv[2] - uv[0]) * u1, uv[1] + (uv[3] - uv[1]) * v1], damp = (r, dt) => 1 - Math.exp(-r * dt);
export { SCHEMES };
export const cleanLook = (l) => clean(l, { HATS, FACES });

// Skins are shared by everyone with the same colours and thrown away with the last wearer.
const skins = new Map();
function wear(l) { const k = `${l.body},${l.belly},${l.skin},${l.eyes},${l.tail}`; let s = skins.get(k); if (!s) { const cv = document.createElement('canvas'); cv.width = cv.height = 256; paintClerk(new Painter(cv, 'clerk'), l); s = { k, n: 0, tex: canvasTexture(cv, true) }; s.mat = mat(s.tex, { unique: true }); skins.set(k, s); } s.n++; return s; }
function shed(s) { if (s && --s.n === 0) { skins.delete(s.k); s.tex.dispose(); s.mat.dispose(); } }

// ------------------------------------------------------------ the pattern pieces
const EYES = [{ x: -SOCKET.x, r: SOCKET.r, b: .031 }, { x: SOCKET.x, r: SOCKET.r, b: .032 }], EYEY = SOCKET.y, EYEZ = SOCKET.z, HEADZ = .16, S1 = MOUTH.S;
/** Eyeball: rings from the front to where the head hides it. */
const ball = (r) => (g) => solid(g, 7, 12, (j, i) => { const t = j / 6 * 1.9, f = i / 12 * TAU; return [Math.cos(f) * Math.sin(t) * r, Math.sin(f) * Math.sin(t) * r, -Math.cos(t) * r]; }, { ...T, uv: [UV.white[0], UV.white[3], UV.white[2], UV.white[1]] });
/** Iris and pupil: a lens that lies on the eyeball. */
const lens = (r, b) => (g) => solid(g, 4, 12, (j, i) => { const t = j / 3 * Math.asin(b / r), f = i / 12 * TAU; return [Math.cos(f) * Math.sin(t) * r, Math.sin(f) * Math.sin(t) * r, -Math.cos(t) * r * 1.012 + r]; }, { ...T, uv: (j, i) => { const f = i / 12 * TAU, k = j / 3 * .48, c = UV.iris; return [lerp(c[0], c[2], .5 - Math.cos(f) * k), lerp(c[1], c[3], .5 + Math.sin(f) * k)]; } });
/** A tuft of hair, thick at the root, bending over to a point. */
const spike = (g, uv, at, tip, w) => lock(g, at, tip, w * .85, { ...T, uv: UV[uv] });
/** Eight points of the rim, from the lower root round to the upper one, as reach. */
const EAR = { round: [.09, [1, 1, 1, 1, 1, 1, 1, 1]], large: [.122, [.85, 1, 1, 1.03, 1.05, 1.05, 1, .85]], folded: [.096, [1, 1, 1, 1, .8, .62, .7, .9]], notched: [.096, [1, 1.05, 1, .62, 1.06, 1.05, 1, 1]], small: [.062, [1, 1, 1, 1, 1, 1, 1, 1]] };
/** Rings: the hollow, the bowl, the lip that rolls over, the back of the ear. */
const SHELL = [[0, .026], [.3, .02], [.62, .006], [.8, -.014], [.93, -.016], [1, -.004], [.96, .012], [.7, .026], [0, .034]];
const ear = (s, kind) => (g) => { const [r, k] = EAR[kind], c = UV.ear, N = 14; solid(g, SHELL.length, N, (j, i) => { const a = i / N * TAU, f = ((a + 2.6 + TAU) % TAU) / TAU * 8, q = Math.floor(f) % 8, m = lerp(k[q], k[(q + 1) % 8], f - Math.floor(f)), [u, z] = SHELL[j], w = r * lerp(1, m, u); return [s * (r * .72 + Math.cos(a) * w * u * .92), Math.sin(a) * w * u, z + (Math.cos(a) > 0 ? Math.cos(a) * u * .018 : 0)]; }, { ...T, uv: (j, i) => [lerp(c[0], c[2], i / N), lerp(c[3], c[1], j / (SHELL.length - 1))] }); };
const TUFT = {
  none: () => {}, slept: (g) => { spike(g, 'fur', [.03, .112, .03], [.125, .222, .09], .066); spike(g, 'fur', [-.035, .115, -.01], [-.075, .235, .035], .062); spike(g, 'fur', [.02, .115, -.06], [.075, .2, -.1], .05); },
  parting: (g) => { spike(g, 'fur', [.045, .118, -.05], [-.13, .15, -.135], .05); spike(g, 'fur', [.04, .12, .02], [-.15, .165, -.03], .05); spike(g, 'fur', [.07, .11, -.03], [.165, .115, -.09], .035); },
  fin: (g) => { for (const [z, h, l] of [[-.075, .19, -.1], [-.015, .245, -.01], [.055, .225, .1]]) spike(g, 'fur', [0, .11, z], [0, h, l], .048); },
  fringe: (g) => { for (const [x, d] of [[-.07, -.02], [0, -.005], [.07, -.028]]) spike(g, 'fur', [x, .125, -.07], [x * 1.35, .088 + d, -.172], .046); },
  bun: (g) => { pebble(g, [.052, .048, .052], [0, .178, .03], { ...T, uv: UV.fur }); },
};
/** Right hand for s = 1: four fingers and, on the side of the other hand, a thumb. fine: the version for looking at from 40 cm. */
function hand(rig, s, fine) {
  const N = fine ? 10 : 7, h = rig.part(null), c = UV.palm, up = (o) => ({ ...T, uv: (j, i) => [lerp(c[0], c[2], (i + .5) / (N + 3)), lerp(c[1], c[3], j / (fine ? 8 : 6))] });
  const body = rig.part(h, [0, 0, 0], (g) => pebble(g, [.053, .0255, .056], [0, 0, .014], up(), { R: fine ? 9 : 7, S: N + 3, e: .72, bend: (p) => { const k = (p[2] + .056) / .112; p[0] *= lerp(1.04, .74, k); p[1] += p[1] < 0 ? -.004 + Math.abs(p[0]) * .07 : -Math.abs(p[0]) * .1; if (p[0] * s < -.02 && p[1] < 0) p[1] -= .006 * Math.sin(k * Math.PI); } }));
  const F = UV.finger, seg = (l, r, tip) => (g) => { const Z = tip ? [[-.006, r * .8], [0, r], [l * .45, r * .97], [l * .75, r * .9], [l * .95, r * .62], [l * 1.04, 0]] : [[-.012, r * .82], [0, r * 1.02], [l * .5, r * .94], [l + .002, r]], v0 = tip ? .52 : 1, v1 = tip ? 1 : .5; sausage(g, Z, { ...T, uv: (j, i) => [lerp(F[0], F[2], (i + .5) / N), lerp(F[1], F[3], tip ? lerp(.52, 1, clamp(Z[j][0] / l, 0, 1)) : lerp(0, .5, clamp(Z[j][0] / l, 0, 1)))] }, N, .92); };
  const R = .0165, f = [-1.5, -.5, .5, 1.5].map((i) => { const l = [.041, .048, .047, .036][Math.round(i * s + 1.5)], a = rig.part(body, [i * .0272, .001, -.034], seg(l, R, false)); return { i, a, b: rig.part(a, [0, 0, -l], seg(l * .95, R * .97, true)) }; });
  const t = rig.part(body, [-s * .04, -.007, .022], seg(.046, R * 1.14, false)); body.scale.setScalar(fine ? 1 : 1.16); return { h, body, f, t, t2: rig.part(t, [0, 0, -.044], seg(.038, R * 1.08, true)) };
}
const foot = (s) => (g) => { const o = { ...T, uv: [UV.foot[0], UV.foot[1], UV.foot[2], UV.foot[3]] }; pebble(g, [.04, .026, .07], [0, .024, -.018], o, { R: 7, S: 8, e: .85, bend: (p) => { const k = (p[2] + .07) / .14; p[0] *= lerp(1.08, .8, k); p[1] += .008 * k; if (p[1] < -.018) p[1] = -.022; } }); [-1.5, -.5, .5, 1.5].forEach((i) => pebble(g, [.0118, .0125, .023], [i * .0185, .0145, -.088 + Math.abs(i - s * -.5) * .006], { ...T, uv: UV.finger }, { R: 4, S: 5 })); pebble(g, [.013, .0135, .03], [-s * .048, .0155, -.028], { ...T, uv: UV.finger }, { R: 4, S: 5, bend: (p) => { p[0] += p[2] * s * .5; } }); };
// Trunk: [how far down, half width, half depth, how far the belly hangs forward]
const TRUNK = [[-.16, .05, .046, 0], [0, .076, .07, 0], [.1, .098, .086, 0], [.2, .124, .1, .004], [.32, .137, .112, .01], [.46, .135, .116, .016], [.6, .136, .124, .026], [.74, .144, .134, .034], [.87, .137, .128, .026], [.97, .106, .1, .012], [1.04, .05, .048, .004]], SEG = 16, HIP = .125, SHOULDER = .2;
const ARM = [[-.13, .02], [-.09, .05], [0, .068], [.12, .07], [.26, .06], [.4, .05], [.5, .049], [.6, .056], [.72, .058], [.84, .047], [.95, .037], [1.05, .031]], LEG = [[-.3, .03], [-.14, .07], [.08, .086], [.3, .08], [.5, .063], [.7, .053], [.9, .043], [1.08, .036]];
const TAG_L = .24, CORD = .012, LINKS = 6, LINK = .152;
// Which way each length of tail wants to go: x = the clerk's right, z = behind. A question mark with the tag on its hook.
const CURL = [[.15, .05, 1], [.45, .7, .7], [.5, 1, .1], [.55, 1, -.1], [.8, .8, -.1], [1, .1, -.1]].map((d) => v3(...d).normalize()), STREAM = [[.05, .25, 1], [.1, .6, 1], [.25, .9, .9], [.35, .9, .7], [.5, .6, .5], [.9, 0, .2]].map((d) => v3(...d).normalize());
const OWN = [[.9, -.5, .5], [1, -.2, -.3], [.6, 0, -1], [.1, .05, -1], [-.4, .15, -.9], [-.9, .4, -.1]].map((d) => v3(...d).normalize());
const MOODS = { scared: 'terrified', terrified: 'terrified', happy: 'delighted', delighted: 'delighted', effort: 'straining', straining: 'straining', suspicious: 'suspicious', bored: 'sleepy', sleepy: 'sleepy', silly: 'silly', neutral: 'neutral', talking: 'neutral' };

export class Clerk {
  /** first: your own body seen from inside: no head, finer hands, and the trunk kept clear of the camera. */
  constructor({ look, name, first = false, pose = null } = {}) {
    this.object = new THREE.Group(); this.object.name = 'clerk'; this.first = first; this.name = name ?? 'Unclaimed'; this.t = Math.random() * 50; this.talk = 0; this.saying = 0;
    this.pos = v3(0, EYE, 0); this.q = new THREE.Quaternion(); this.yaw = 0; this.vel = v3(); this.lastVy = 0; this.sp = {}; this.fresh = true; this.still = 0; this.gone = 0; this.fear = 0; this.doubt = 0; this.silly = 0; this.run = 0;
    this.hands = [0, 1].map(() => ({ p: v3(), q: new THREE.Quaternion(), grip: 0, curl: .2, wave: 0, was: v3(), side: 0, on: true, a: v3(), b: v3(), k: v3(), bend: v3(0, 0, 1) }));
    this.legs = [0, 1].map(() => ({ p: v3(), v: v3(), from: v3(), t: 1, on: true, a: v3(), b: v3(), k: v3(), bend: v3(0, 0, -1) }));
    this.links = Array.from({ length: LINKS + 1 }, () => ({ p: v3(), v: v3() })); this.tip = this.links[LINKS].p; this.rump = v3(); this.rumpV = v3(); this.bob = v3(); this.bobV = v3(); this.tagN = v3(0, 0, -1); this.gaze = [0, 0]; this.gazeTo = [0, 0]; this.gazeT = 0; this.blinkT = 1 + Math.random() * 3; this.blinks = [0, 0]; this.twitch = [0, 0]; this.mood = { terrified: 0, straining: 0, delighted: 0, suspicious: 0, sleepy: 0, silly: 0 }; this.feels = 'neutral';
    this.shape(cleanLook(look)); this.update(pose ?? this.idlePose(), 1 / 60);
  }
  /** Standing at the origin of whatever the object hangs in, leaning on its knuckles. Good for a portrait. */
  idlePose() { return { head: v3(0, EYE, 0), quat: new THREE.Quaternion(), vel: v3(), grounded: true, hands: [-1, 1].map((s) => ({ pos: v3(s * .29, .075, -.06), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(-.5, -s * .2, s * .12, 'YXZ')), grip: 0 })) }; }
  shape(look) {
    this.unmake(); this.look = look; const rig = this.rig = new Rig(), first = this.first, H = this.headJ = rig.part(null); this.neckJ = rig.part(null, [0, 0, 0], (g) => dressNeck(g, look.neck !== 'none' ? look.neck : FACES.get(look.face).neck ?? 'none'));
    if (!first) {
      this.eyes = EYES.map((e) => { const s = e.x < 0 ? -1 : 1, j = rig.part(H, [e.x, EYEY, EYEZ], ball(e.r)), look = rig.part(j); return { ...e, s, j, look, btn: rig.part(look, [0, 0, -e.r], lens(e.r, e.b)), lid: 0, bag: 0, tilt: 0 }; });
      this.brows = EYES.map((e, i) => rig.part(H, [e.x, .108, -.158], (g) => pebble(g, [.043, .011 + i * .001, .014], [0, 0, 0], { ...T, uv: UV.brow }, { R: 4, S: 8, bend: (p) => { p[1] -= p[0] * p[0] * 5; } })));
      this.ears = [-1, 1].map((s) => rig.part(H, [s * .15, .022, .012], ear(s, look.ears)));
      const hat = HATS.get(look.hat); this.hatJ = rig.part(H, [0, .116, 0], (g) => hat.build(g)); if (look.hat === 'none') rig.part(H, [0, 0, 0], TUFT[look.tuft]); rig.part(H, [0, 0, 0], (g) => { if (!FACES.get(look.face).neck) FACES.get(look.face).build(g); });
    }
    this.trunkSheet(rig); this.mitts = [hand(rig, -1, first), hand(rig, 1, first)]; for (const h of this.hands) this.limbSheet(rig, h, first ? 12 : 9, ARM, 'arm'); for (const l of this.legs) this.limbSheet(rig, l, 9, LEG, 'leg'); this.feet = [-1, 1].map((s) => rig.part(null, [s * .08, 0, 0], foot(s))); this.tailSheet(rig, 7);
    if (look.tail === 'pompom') this.puffJ = rig.part(null, [0, 0, 0], (g) => pebble(g, [.055, .055, .055], [0, 0, 0], { ...T, uv: part(UV.tail, .76, 0, 1, 1) })); else this.puffJ = null;
    if (!first) { this.lidSheet(rig); this.headSheet(rig); this.tagSheet(rig); }
    rig.build(); this.skin = wear(look); this.object.add(rig.object); for (const m of rig.object.children) { m.frustumCulled = !first; if (m.material === mat('clerk')) m.material = this.skin.mat; else if (m.material === mat('clerk_tag')) this.tagMesh = m; }
    if (!first) for (const s of rig.skins) for (const r of s.runs) if (this.eyes.some((e) => e.j === r.o || e.btn === r.o)) s.geo.attributes.color.array.fill(1.25, r.a, r.b); // eyes catch what light there is
    if (this.tagMesh) { this.tagCv = document.createElement('canvas'); this.tagTex = canvasTexture(this.tagCv); this.tagMesh.material = mat(this.tagTex, { unique: true }); this.writeTag(); }
    const q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); q.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3)); this.shadow = new THREE.Mesh(q, mat('clerk_shadow', { unlit: true, alpha: .85 })); this.shadow.renderOrder = -1; this.object.add(this.shadow);
  }
  writeTag() { if (!this.tagTex) return; paintTag(this.tagCv, this.name, this.look.tag); this.tagTex.dispose(); this.tagTex.needsUpdate = true; }
  setName(s) { s = String(s ?? 'Unclaimed'); if (s === this.name) return; this.name = s; this.writeTag(); }
  setLook(l) { l = cleanLook(l); if (JSON.stringify(l) === JSON.stringify(this.look)) return; const on = this.shadow.visible; this.shape(l); this.shadow.visible = on; this.solve(0); }
  /** How loud this player is talking, 0..1. */
  say(level) { this.saying = clamp(+level || 0, 0, 1); }
  unmake() { if (!this.rig) return; this.rig.dispose(); this.shadow.geometry.dispose(); this.rig.object.removeFromParent(); this.shadow.removeFromParent(); shed(this.skin); this.skin = null; if (this.tagTex) { this.tagTex.dispose(); this.tagMesh.material.dispose(); this.tagTex = this.tagMesh = null; } }
  dispose() { this.unmake(); this.rig = null; this.object.removeFromParent(); }

  // ---------------------------------------------------------- loose skin
  trunkSheet(rig) {
    const R = TRUNK.length, w = SEG + 1, uv = [], cols = []; for (const [t, , , f] of TRUNK) for (let i = 0; i <= SEG; i++) { uv.push(lerp(UV.body[0], UV.body[2], i / SEG), lerp(UV.body[3], UV.body[1], clamp((t + .16) / 1.2, 0, 1))); const c = t < 0 ? .5 : t < .12 ? .72 : t > .95 ? .6 : t > .85 ? .85 : 1; cols.push(c, c, c); }
    this.trunk = { p: new Float32Array(R * w * 3) }; rig.skin({ ...T, n: R * w, uv, cols, ...tubeMesh(R, SEG, true), move: (C) => C.set(this.trunk.p) });
  }
  /** An arm or a leg: two bones under one skin that bends softly at the joint. L = { a: root, k: joint, b: end, bend: where the joint points, on }; rings = [how far along, radius]. */
  limbSheet(rig, L, n, rings, cell) {
    const m = rings.length, uv = [], c = UV[cell]; for (const [t] of rings) for (let k = 0; k <= n; k++) uv.push(lerp(c[0], c[2], k / n), lerp(c[3], c[1], clamp(t, 0, 1)));
    const d1 = v3(), d2 = v3(), d = v3(), s = v3(), u = v3(), p = v3(), P = Array.from({ length: m }, () => v3()), B = .2; rig.skin({ ...T, n: m * (n + 1), uv, ...tubeMesh(m, n), move: (C) => {
      d1.subVectors(L.k, L.a); if (d1.lengthSq() < 1e-8) d1.set(0, -1, 0); d2.subVectors(L.b, L.k); if (d2.lengthSq() < 1e-8) d2.copy(d1); s.crossVectors(d.copy(d1).add(d2), L.bend); if (s.lengthSq() < 1e-6) s.crossVectors(d1, UP); if (s.lengthSq() < 1e-6) s.set(1, 0, 0); s.normalize();
      const along = (t, o) => { if (t <= .5 - B) return o.copy(L.a).addScaledVector(d1, t * 2); if (t >= .5 + B) return o.copy(L.k).addScaledVector(d2, t * 2 - 1); const q = (t - .5 + B) / (2 * B); return o.copy(L.k).addScaledVector(d1, -2 * B * (1 - q) ** 2).addScaledVector(d2, 2 * B * q * q); };
      for (let j = 0; j < m; j++) along(rings[j][0], P[j]);
      for (let j = 0; j < m; j++) {
        d.subVectors(P[Math.min(m - 1, j + 1)], P[Math.max(0, j - 1)]); if (d.lengthSq() < 1e-9) d.copy(d1); d.normalize(); u.crossVectors(s, d); p.copy(P[j]); const r = L.on ? rings[j][1] : 0;
        for (let i = 0; i <= n; i++) { const g = (i % n + .5) / n * TAU, x = Math.cos(g) * r, y = Math.sin(g) * r, o = (j * (n + 1) + i) * 3; C[o] = p.x + s.x * x + u.x * y; C[o + 1] = p.y + s.y * x + u.y * y; C[o + 2] = p.z + s.z * x + u.z * y; }
      }
    } });
  }
  tailSheet(rig, n) {
    const R = LINKS * 2 + 1, uv = [], rad = [.036, .032, .029, .027, .026, .0255, .025, .025, .026, .0275, .028, .024, .008]; for (let j = 0; j < R; j++) for (let k = 0; k <= n; k++) uv.push(lerp(UV.tail[0], UV.tail[2], j / (R - 1)), lerp(UV.tail[1], UV.tail[3], k / n));
    const d = v3(), s = v3(), u = v3(), Q = Array.from({ length: R }, () => v3()); rig.skin({ ...T, n: R * (n + 1), uv, ...tubeMesh(R, n), move: (C) => {
      const K = this.links; for (let j = 0; j < R; j++) { const i = j >> 1; if (!(j & 1)) Q[j].copy(K[i].p); else { const a = K[Math.max(0, i - 1)].p, b = K[i].p, c = K[i + 1].p, e = K[Math.min(LINKS, i + 2)].p; Q[j].set((9 * (b.x + c.x) - a.x - e.x) / 16, (9 * (b.y + c.y) - a.y - e.y) / 16, (9 * (b.z + c.z) - a.z - e.z) / 16); } }
      s.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); for (let j = 0; j < R; j++) { const p = Q[j]; d.subVectors(Q[Math.min(R - 1, j + 1)], Q[Math.max(0, j - 1)]); if (d.lengthSq() < 1e-8) d.set(0, 1, 0); d.normalize(); s.addScaledVector(d, -s.dot(d)); if (s.lengthSq() < 1e-4) s.set(d.y, -d.x, 0); if (s.lengthSq() < 1e-4) s.set(1, 0, 0); s.normalize(); u.crossVectors(s, d); const r = rad[j] * (1 + this.mood.terrified * (j > 1 ? .7 : 0)); for (let i = 0; i <= n; i++) { const g = (i % n) / n * TAU, x = Math.cos(g) * r, y = Math.sin(g) * r, o = (j * (n + 1) + i) * 3; C[o] = p.x + s.x * x + u.x * y; C[o + 1] = p.y + s.y * x + u.y * y; C[o + 2] = p.z + s.z * x + u.z * y; } }
    } });
  }
  /** Lids are shells that slide over the eyeball: the upper one comes down to a line that moves, the lower one comes up to another. */
  lidSheet(rig) {
    const N = 10, L = N + 1, R = 4, n = L * R * 4, uv = [], idx = []; for (const e of [0, 1]) for (const low of [0, 1]) { const o = (e * 2 + low) * L * R; for (let j = 0; j < R; j++) for (let i = 0; i < L; i++) { uv.push(lerp(UV.lid[0], UV.lid[2], i / N), lerp(UV.lid[3], UV.lid[1], j / (R - 1))); if (j < R - 1 && i < N) { const a = o + j * L + i, b = a + 1, c = a + L, d = c + 1; low ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); } } }
    const p = v3(); rig.skin({ ...T, n, uv, idx, move: (C) => this.eyes.forEach((e, k) => { const M = e.j.matrixWorld; for (const low of [0, 1]) for (let i = 0; i < L; i++) {
      const az = lerp(-1.5, 1.5, i / N), x = Math.sin(az), q = clamp(low ? -1 + 2 * e.bag - Math.abs(x) * .3 : 1 - 2 * e.lid - e.tilt * x * e.s, -1, 1), cut = Math.asin(low ? Math.min(q, clamp(1 - 2 * e.lid - e.tilt * x * e.s, -1, 1)) : q) * Math.cos(az * .8) + (low ? -1 : 1) * (1 - Math.cos(az * .8)) * .5, from = low ? -1.75 : 1.75;
      for (let j = 0; j < R; j++) { const el = lerp(from, cut, j / (R - 1)), r = e.r * (j === R - 1 ? 1.075 : 1.1); p.set(Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r, -Math.cos(az) * Math.cos(el) * r).applyMatrix4(M); const o = ((k * 2 + low) * L * R + j * L + i) * 3; C[o] = p.x; C[o + 1] = p.y; C[o + 2] = p.z; }
    } }) });
  }
  /** The head with a mouth that really opens: the jaw swings, the lips slide, and behind them are a throat, teeth and a tongue. */
  headSheet(rig) {
    const { S, R, w, P, A: ang, jaw, lip } = HEAD, uv = [], c = UV.head, IN = 3; for (let q = 0; q < R * w; q++) uv.push(lerp(c[0], c[2], .5 + ang[q * 2] / TAU), lerp(c[1], c[3], .5 + ang[q * 2 + 1] / TAU)); this.mouth = { open: 0, smile: .3, wide: 1, skew: 0, tongue: 0 };
    const out = new Float32Array(w * 3), m2 = (M, C, i, x, y, z) => { const e = M.elements, o = i * 3; C[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; C[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; C[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }, HY = -.045, HZ = .015;
    // moves a point of the resting head as the mouth wants it: j = how much it belongs to the jaw, l = how near the lips
    const pull = (x, y, z, j, l, o) => { const m = this.mouth, u = x / .078, a = -m.open * .4 * j, ca = Math.cos(a), sa = Math.sin(a), Y = y - HY, Z = z - HZ; let y1 = HY + Y * ca - Z * sa, z1 = HZ + Y * sa + Z * ca; o[0] = x * (1 + (m.wide - 1) * .2 * l - m.open * .1 * l * j); o[1] = y1 + l * ((m.smile * .026 * (Math.min(1.1, u * u) * 1.7 - .5)) + m.skew * u * .012 + m.open * .012 * (1 - j)); o[2] = z1 + l * Math.abs(u) * .004 * m.smile; return o; }, t = [0, 0, 0];
    rig.skin({ ...T, n: R * w, uv, cols: HEAD.cols, idx: HEAD.idx, weld: HEAD.weld, move: (C) => { const M = this.headJ.matrixWorld; for (let q = 0; q < R * w; q++) { const x = P[q * 3], y = P[q * 3 + 1], z = P[q * 3 + 2]; if (jaw[q] || lip[q]) pull(x, y, z, jaw[q], lip[q], t); else { t[0] = x; t[1] = y; t[2] = z; } if (q < w) out.set(t, q * 3); m2(M, C, q, t[0], t[1], t[2]); } } });
    const iu = [], ring = [[1, 0], [.86, .03], [.55, .075], [0, .085]]; ring.forEach((_, j) => { for (let i = 0; i <= S; i++) iu.push(lerp(UV.mouth[0], UV.mouth[2], i / S), lerp(UV.mouth[3], UV.mouth[1], j / 3)); });
    rig.skin({ ...T, n: 4 * w, uv: iu, ...tubeMesh(4, S, true), move: (C) => { const M = this.headJ.matrixWorld; let cy = 0, cz = 0; for (let i = 0; i < S; i++) { cy += out[i * 3 + 1] / S; cz += out[i * 3 + 2] / S; } ring.forEach(([k, d], j) => { for (let i = 0; i <= S; i++) m2(M, C, j * w + i, out[i * 3] * k, lerp(cy, out[i * 3 + 1], k), lerp(cz, out[i * 3 + 2], k) + d + .001); }); } });
    // teeth: one little block each, eight above and eight below, the eye teeth a bit longer
    const N = 8, tc = UV.tooth, tu = [], ti = []; for (const low of [0, 1]) for (let k = 0; k < N; k++) { const o = (low * N + k) * 6; for (let q = 0; q < 6; q++) tu.push(lerp(tc[0], tc[2], (q % 3) / 2), lerp(tc[1], tc[3], q < 3 ? .9 : .1)); for (const [a, b, d, e] of [[0, 1, 4, 3], [1, 2, 5, 4]]) low ? ti.push(o + a, o + d, o + b, o + a, o + e, o + d) : ti.push(o + a, o + b, o + d, o + a, o + d, o + e); }
    rig.skin({ ...T, n: N * 12, uv: tu, idx: ti, move: (C) => { const M = this.headJ.matrixWorld, op = this.mouth.open; for (const low of [0, 1]) for (let k = 0; k < N; k++) for (let q = 0; q < 6; q++) {
      const gap = [.08, .5, .92][q % 3], x = lerp(-.054, .054, (k + gap) / N), f = Math.acos(clamp(x / .068, -1, 1)) / TAU * S, i0 = low ? S - f : f, i = Math.floor(i0) % S, h = i0 - Math.floor(i0), at = (c) => lerp(out[i * 3 + c], out[(i + 1) * 3 + c], h), len = k === 1 || k === 6 ? .015 : .0115, tip = q >= 3 ? (low ? len * .8 : -len) * Math.min(1, op * 3) * (q % 3 === 1 ? 1 : .86) : (low ? -.006 : .006);
      m2(M, C, (low * N + k) * 6 + q, x, at(1) + tip, at(2) + .009 - (q % 3 === 1 ? .003 : 0)); } } });
    const TR = 5, TS = 8, gu = [], gc = UV.tongue; for (let j = 0; j < TR + 1; j++) for (let i = 0; i <= TS; i++) gu.push(lerp(gc[0], gc[2], Math.abs(i / TS * 2 - 1)), lerp(gc[3], gc[1], j / TR));
    rig.skin({ ...T, n: (TR + 1) * (TS + 1), uv: gu, ...tubeMesh(TR + 1, TS, true), move: (C) => { const M = this.headJ.matrixWorld, m = this.mouth, k = m.tongue, i0 = Math.round(S * .75), y0 = out[i0 * 3 + 1], z0 = out[i0 * 3 + 2], sway = Math.sin(this.t * 7) * .008 * k; for (let j = 0; j <= TR; j++) { const v = Math.min(1, j / (TR - 1)), z = z0 + .06 - v * (.044 + k * .035) + Math.max(0, v - .6) * k * .02, y = y0 - .003 + Math.sin(v * 2.4) * .005 + (k > .02 ? .004 - Math.max(0, v - .5) ** 2 * .22 * k : 0) - (1 - m.open) * .004 * (1 - k), r = (j === TR ? .0001 : Math.sqrt(1 - (v * .93) ** 6)) * Math.min(1, m.open * 4 + k * 4), a = Math.max(0, v - .5) * 1.9 * k; for (let i = 0; i <= TS; i++) { const f = (i % TS) / TS * TAU, e = Math.sin(f) * .008 * r; m2(M, C, j * (TS + 1) + i, Math.cos(f) * .026 * r + sway * v * v, y + e * Math.cos(a), z - e * Math.sin(a)); } } } });
  }
  tagSheet(rig) {
    const quads = []; for (let j = 0; j < 2; j++) { const a = j * 2, v1 = 1 - j / 2, v0 = v1 - .5; quads.push([a + 3, a + 2, a, a + 1, [0, v0, 1, v1]], [a + 2, a + 3, a + 1, a, [0, v0, 1, v1]]); }
    const u = v3(), n = v3(), s = v3(), p = v3(); rig.sheet({ tex: 'clerk_tag', n: 6, quads, move: (C) => { u.copy(this.tip).sub(this.bob); if (u.lengthSq() < 1e-8) u.copy(UP); u.normalize(); n.copy(this.tagN).addScaledVector(u, -this.tagN.dot(u)); if (n.lengthSq() < 1e-4) n.set(0, 0, 1).addScaledVector(u, -u.z); n.normalize(); s.crossVectors(u, n); const cu = this.curl ?? 0; for (let j = 0; j < 3; j++) { p.copy(this.tip).addScaledVector(u, .024 - j / 2 * TAG_L).addScaledVector(n, cu * [0, -.35, 1][j]); for (const k of [0, 1]) { const w = (k ? .09 : -.09), o = (j * 2 + k) * 3; C[o] = p.x + s.x * w; C[o + 1] = p.y + s.y * w; C[o + 2] = p.z + s.z * w; } } } });
  }

  // ---------------------------------------------------------- life
  spring(k, to, w = 12, z = .5) { const s = this.sp[k] ??= { x: to, v: 0 }, dt = this.dt, a = w * w * dt, d = 1 / (1 + 2 * dt * z * w + dt * a), x = ((1 + 2 * dt * z * w) * s.x + dt * s.v + dt * a * to) * d; s.v = (s.v + a * (to - s.x)) * d; return s.x = x; }
  /** The same for a point that lives in the world while we count from the head: `shift` is how far the head went this frame. */
  chase(p, vel, to, shift, w, z) { const dt = this.dt; if (dt <= 0) return; const a = w * w * dt, b = 2 * dt * z * w, d = 1 / (1 + b + dt * a); for (const k of ['x', 'y', 'z']) { const x0 = p[k] - shift[k]; p[k] = ((1 + b) * x0 + dt * vel[k] + dt * a * to[k]) * d; vel[k] = (vel[k] + a * (to[k] - x0)) * d; } }
  update(pose, dt = 1 / 60) {
    if (!this.rig || !pose?.head) return; dt = clamp(+dt || 0, 0, .05); const P = pose, good = (v) => v && num(v.x) && num(v.y) && num(v.z) && Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z) < 1e5;
    const was = SHIFT.copy(this.pos); if (good(P.head)) this.pos.copy(P.head); if (good(P.quat) && num(P.quat.w) && P.quat.lengthSq?.() > 1e-6) this.q.copy(P.quat).normalize(); if (good(P.vel)) this.vel.copy(P.vel).clampLength(0, 20);
    const shift = SHIFT.subVectors(this.pos, was); if (this.fresh || shift.length() > 1.2) { this.settle = true; if (!this.fresh && shift.length() > 3) this.gone = 2.5; shift.set(0, 0, 0); } this.shift = shift;
    (P.hands ?? []).slice(0, 2).forEach((h, i) => { const m = this.hands[i], d = TMP, at = this.first && h?.view ? h.view : h?.pos, turned = this.first && h?.view ? h.viewQuat : h?.quat; if (h && good(at)) { d.copy(at).sub(this.pos); m.on = d.length() < 1.9; m.p.copy(d); } if (h && good(turned) && num(turned.w) && turned.lengthSq?.() > 1e-6) m.q.copy(turned).normalize(); m.grip = clamp(+h?.grip || 0, 0, 1); m.touch = !!h?.touching; });
    this.grounded = P.grounded ?? this.guessGround(); this.id = P.id; this.isMe = !!P.local; this.look3 = good(P.lookAt) ? P.lookAt : null; this.strain = +P.effort || 0; this.act = MOODS[P.mood] ?? null; this.object.position.copy(this.pos); if (P.rag) this.limp(P.rag, dt); else this.solve(dt);
  }
  guessGround() { return Math.abs(this.vel.y) < .7 && (this.floor ?? 9) < EYE + .12; }
  /** Nobody at home: every joint is where the ragdoll says. Its frame (right, up along the spine, back) replaces the upright one. */
  limp(L, dt) {
    this.dt = dt; this.t += dt; const snap = this.settle; this.settle = this.fresh = false; this.grounded = false; this.hang = false; this.run = 0; const H = this.headJ, rel = (i, o) => o.copy(L.p[i]).sub(this.pos), N = rel(1, NECK), B = rel(2, this.rump), u = this.upV ??= v3(), s = this.rgt = L.right, b = this.bakV ??= v3(); u.subVectors(N, B).normalize(); b.crossVectors(s, u);
    this.turn = (o, x, y, z) => { const X = x, Y2 = y, Z2 = z; return o.set(s.x * X + u.x * Y2 + b.x * Z2, s.y * X + u.y * Y2 + b.y * Z2, s.z * X + u.z * Y2 + b.z * Z2); }; const turn = this.turn, f = Math.hypot(s.x, s.z); if (f > .2) this.yaw = Math.atan2(-s.z, s.x); this.cy = Math.cos(this.yaw); this.sy = Math.sin(this.yaw);
    H.quaternion.copy(this.q); H.position.set(0, -EYEY, HEADZ).applyQuaternion(this.q); H.scale.set(1, 1, 1); N.addScaledVector(b, .03); this.pourTrunk(N, B, 1, 0, this.cy, this.sy);
    this.hands.forEach((h, i) => { const gone = L.torn.has(3 + i), m = this.mitts[i], sd = i ? 1 : -1; h.on = !gone; m.h.visible = !gone; if (gone) h.p.copy(h.a).addScaledVector(s, sd * .05); else rel(3 + i, h.p); h.b.copy(h.p); this.joint(h, turn(PO, sd * .6, -.2, .7), gone ? .06 : .6, dt); if (!gone) { h.q.setFromUnitVectors(TMP.set(0, 0, -1), HO.subVectors(h.p, h.k).normalize()); m.h.position.copy(h.p); m.h.quaternion.copy(h.q); h.curl += (.35 - h.curl) * damp(9, dt); for (const g of m.f) { g.a.rotation.set(-.4, 0, 0); g.b.rotation.set(-.5, 0, 0); } } });
    this.legs.forEach((g, i) => { const gone = L.torn.has(5 + i), sd = i ? 1 : -1, J = this.feet[i]; turn(g.a, sd * .082, .035, -.02).add(B); if (gone) g.p.copy(g.a).addScaledVector(u, -.05); else rel(5 + i, g.p); g.b.copy(g.p); J.position.copy(g.p); J.rotation.set(-.6, this.yaw, 0); J.visible = !gone; this.joint(g, turn(PO, sd * .6, .1, -1), gone ? .06 : .25, dt); });
    this.feel(dt); this.express(dt); this.swing(dt, snap, B); this.neckJ.position.copy(N); this.neckJ.quaternion.setFromAxisAngle(UP, this.yaw); this.rig.update(); this.cast(B); this.rgt = null;
  }
  /** Height of the floor under the clerk, counted from the head. */
  get ground() { return -clamp(this.floor ?? EYE, .4, EYE + .16); }
  solve(dt) {
    this.dt = dt; this.t += dt; const E = EUL.setFromQuaternion(this.q, 'YXZ'), H = this.headJ, first = this.first, snap = this.settle; this.settle = this.fresh = false;
    // the trunk turns after the head, and not at all while you look straight up or down
    if (Math.abs(E.x) < 1.35 || snap) { let d = E.y - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw = snap || first ? E.y : this.yaw + d * damp(9, dt); } const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), turn = (o, x, y, z) => o.set(x * cy + z * sy, y, -x * sy + z * cy); this.cy = cy; this.sy = sy; this.turn = turn;
    const jolt = clamp(this.vel.y - this.lastVy, -8, 8); this.lastVy = this.vel.y; if (dt && Math.abs(jolt) > 1.2) { (this.sp.sq ??= { x: 1, v: 0 }).v -= Math.abs(jolt) * .6; (this.sp.hat ??= { x: 0, v: 0 }).v += Math.abs(jolt) * .22; } const sq = clamp(this.spring('sq', this.grounded ? 1 : 1 + clamp(Math.abs(this.vel.y) * .035, 0, .14), 17, .3), .78, 1.2);
    // head: the eyes are where the player's eyes are
    const breath = Math.sin(this.t * (1.9 + this.mood.terrified * 9)), nod = first ? 0 : (1 - sq) * .25; H.quaternion.copy(this.q); H.position.set(0, -EYEY, HEADZ).applyQuaternion(this.q); H.scale.set(1 + nod * .5, 1 - nod, 1 + nod * .5);
    // trunk: hangs from the neck, its bottom arrives a little later. At a run it swings up behind, on hands and feet
    const N = NECK, B = this.rump, to = TO, sp = Math.hypot(this.vel.x, this.vel.z), hang = this.hands.some((h) => h.grip > .5) && !this.grounded; this.hang = hang; this.run += ((this.grounded ? smooth(.8, 4.6, sp) : 0) - this.run) * damp(8, dt); const run = first ? 0 : this.run, hop = run * Math.sin(this.stride ?? 0) * .02;
    if (first) turn(N, 0, -.215, .15); else { N.set(0, -.1, -.005).applyQuaternion(H.quaternion).add(H.position); turn(to, 0, -.12, .15); N.lerp(to, .35); }
    // the back works with the hands: they reach out and it stretches, they come under and it bunches up
    const far = first ? 0 : run * clamp(-.2 - ((this.hands[0].p.x + this.hands[1].p.x) * sy + (this.hands[0].p.z + this.hands[1].p.z) * cy) / 2, -.35, .35);
    turn(to, 0, -far * .16 + (this.grounded ? lerp(-EYE, this.ground, .7) + HIP + run * .1 + hop : -(EYE - HIP) * clamp(sq, .95, 1.1) + (hang ? .05 : 0)), (first ? .19 : .155) + run * .17 + far * .22 - (hang ? .05 : 0)); if (snap) { B.copy(to); this.rumpV.set(0, 0, 0); } else this.chase(B, this.rumpV, to, this.shift, 14, .5);
    const lx = B.x - to.x, lz = B.z - to.z, l = Math.hypot(lx, lz), mx = first ? .06 : .16; if (l > mx) { B.x = to.x + lx / l * mx; B.z = to.z + lz / l * mx; } B.y = clamp(B.y, this.grounded ? this.ground + .085 : -EYE - .06, -.34);
    this.pourTrunk(N, B, sq, breath, cy, sy); this.moveHands(dt, snap); this.moveLegs(dt, snap, B); if (!first) { this.feel(dt); this.express(dt); this.hatJ.position.y = this.hatJ.rest.y + Math.max(0, this.spring('hat', 0, 16, .22)) * .6; this.hatJ.rotation.z = clamp(this.spring('hz', (this.vel.x * cy - this.vel.z * sy) * .03, 13, .25), -.3, .3); } this.swing(dt, snap, B);
    this.neckJ.position.copy(N); this.neckJ.quaternion.setFromAxisAngle(UP, this.yaw); this.rig.update(); this.cast(B);
  }
  pourTrunk(N, B, sq, breath, cy, sy) {
    const C = this.trunk.p, D = TMP, mid = TO.set(B.x * .7 + N.x * .3, lerp(B.y, N.y, .5), B.z * .7 + N.z * .3), fat = 1 + (1 - sq) * .7; let o = 0; const put = (x, y, z) => { C[o++] = x; C[o++] = y; C[o++] = z; };
    for (const [t, w, d, f] of TRUNK) {
      const q = 1 - t, X = N.x * q * q + mid.x * 2 * q * t + B.x * t * t, Y = N.y * q * q + mid.y * 2 * q * t + B.y * t * t, Z = N.z * q * q + mid.z * 2 * q * t + B.z * t * t; D.set((mid.x - N.x) * q + (B.x - mid.x) * t, (mid.y - N.y) * q + (B.y - mid.y) * t, (mid.z - N.z) * q + (B.z - mid.z) * t).normalize();
      // ring across the spine: s = the clerk's right, b = the back
      const g0 = this.rgt; let sx = g0 ? g0.x : cy, sY = g0 ? g0.y : 0, sz = g0 ? g0.z : -sy; const k = sx * D.x + sz * D.z; sx -= k * D.x; sY -= k * D.y; sz -= k * D.z; const L = Math.hypot(sx, sY, sz) || 1; sx /= L; sY /= L; sz /= L; const bx = D.y * sz - D.z * sY, by = D.z * sx - D.x * sz, bz = D.x * sY - D.y * sx, m = Math.sin(clamp(t, 0, 1) * Math.PI), g = lerp(1, fat, m) * (1 + breath * .016 * m);
      for (let i = 0; i <= SEG; i++) { const a = (i % SEG) / SEG * TAU, x = Math.sin(a) * w * g, z = Math.cos(a) * d * g - f; put(X + sx * x + bx * z, Y + sY * x + by * z, Z + sz * x + bz * z); }
      if (t === SHOULDER) for (const i of [0, 1]) { const s = i ? .096 : -.096; this.hands[i].a.set(X + sx * s, Y + sY * s + .012, Z + sz * s); }
    }
  }
  /** Two bones of equal length from L.a to L.b with the joint towards `pole`. The bones stretch rather than let go of the hand. */
  joint(L, pole, len, dt) {
    const d = TMP.subVectors(L.b, L.a), l = Math.max(.001, d.length()), T2 = Math.max(len, l * 1.004); d.divideScalar(l); pole.addScaledVector(d, -pole.dot(d)); if (pole.lengthSq() < 1e-4) pole.set(-d.y, d.x, 0); if (pole.lengthSq() < 1e-4) pole.set(0, 0, 1); pole.normalize();
    L.bend.lerp(pole, dt ? damp(16, dt) : 1); L.bend.addScaledVector(d, -L.bend.dot(d)); if (L.bend.lengthSq() < 1e-3) L.bend.copy(pole); L.bend.normalize(); L.k.addVectors(L.a, L.b).multiplyScalar(.5).addScaledVector(L.bend, Math.sqrt(Math.max(0, T2 * T2 - l * l)) / 2);
  }
  moveHands(dt, snap) {
    const { cy, sy } = this, low = this.grounded ? this.ground + .11 : -9; for (const [i, h] of this.hands.entries()) {
      const m = this.mitts[i], s = i ? 1 : -1; m.h.visible = h.on; if (snap) h.was.copy(h.p); m.h.position.copy(h.p); m.h.quaternion.copy(h.q); const lat = dt ? ((h.p.x - h.was.x) * cy - (h.p.z - h.was.z) * sy) / dt : 0; h.fast = dt ? h.p.distanceTo(h.was) / dt : 0; h.was.copy(h.p);
      // waving: hand up, open, and swinging from side to side
      const up = h.p.y > -.1 && h.grip < .4; if (up && Math.abs(lat) > .25 && Math.sign(lat) !== h.side) { h.side = Math.sign(lat); h.wave = Math.min(1.4, h.wave + .42); } h.wave = Math.max(0, h.wave - dt * (up ? .55 : 2));
      // on the floor it walks on its knuckles
      const down = !h.grip && !this.first && (h.touch || h.p.y < low), want = h.grip > .05 ? lerp(.12, 1, h.grip) : down ? .72 : up ? 0 : (this.first ? .1 : .2) + Math.sin(this.t * 1.3 + i * 2) * .04; h.curl += (want - h.curl) * damp(h.grip ? 26 : 13, dt); h.lift = (h.lift ?? 0) + ((down ? .036 : 0) - (h.lift ?? 0)) * (dt ? damp(13, dt) : 1); m.body.position.y = h.lift; const c = h.curl, open = clamp(1 - c * 1.6, 0, 1) * (up ? 1 : .55);
      for (const f of m.f) { const k = c * (1 + f.i * s * .08), w = up ? Math.sin(this.t * 9 + f.i) * .05 * h.wave : 0; f.a.rotation.set(-.04 - k * 1.3 + open * .1 + w, -f.i * (.05 + open * .2), 0); f.b.rotation.set(-.08 - k * 1.55, 0, 0); } m.t.rotation.set(-.2 - c * .55, s * (.85 - c * .5), -s * c * .7); m.t2.rotation.set(-c * .5, -s * (.1 + c * .75), 0);
      // the shoulder goes a little way with the hand; the elbow points out and back, and drops when the hand is up
      const W = h.b.set(0, 0, .05).applyQuaternion(h.q).add(h.p); TMP.subVectors(W, h.a); const l = TMP.length(); h.a.addScaledVector(TMP, Math.min(.05, Math.max(0, l - .42) * .3) / Math.max(l, .001));
      const rise = clamp((h.p.y + .3) * 1.6, -1, 1), a = s * (.75 - rise * .15), b = .62 - rise * .2; this.joint(h, PO.set(a * cy + b * sy, -.12 - rise * .75, -a * sy + b * cy), .6, dt); if (this.grounded) h.k.y = Math.max(h.k.y, this.ground + .05);
    }
  }
  /** Feet stay where they were put and step when the body has gone on without them; in the air they dangle, on a climb they tuck up. */
  moveLegs(dt, snap, B) {
    const { turn, cy, sy } = this, sp = Math.hypot(this.vel.x, this.vel.z), fwd = -(this.vel.x * sy + this.vel.z * cy), T2 = .19 / (1 + sp * .28), gy = this.ground; this.stride = (this.stride ?? 0) + dt * (4 + sp * 3.4);
    this.legs.forEach((f, i) => {
      const s = i ? 1 : -1, home = turn(HO, s * (this.first ? .13 : .1), 0, this.first ? -.27 : -.035 - this.run * .06).add(B), J = this.feet[i]; let pitch = 0, lift = 0; home.y = gy;
      if (this.grounded) {
        if (snap || !f.down) { f.p.copy(home); f.down = true; f.t = 1; } else f.p.sub(this.shift);
        const other = this.legs[1 - i], d = Math.hypot(f.p.x - home.x, f.p.z - home.z), reach = .07 + Math.min(.1, sp * .03); if (f.t >= 1 && d > reach && (other.t >= 1 || (other.t > .45 - this.run * .33 && sp > 2) || d > .3)) { f.t = 0; f.from.copy(f.p); } else if (f.t < 1) f.from.sub(this.shift);
        if (f.t < 1) { f.t = Math.min(1, f.t + dt / T2); const k = f.t * f.t * (3 - 2 * f.t); home.addScaledVector(TMP.set(this.vel.x, 0, this.vel.z), Math.min(.1, sp * .03) / Math.max(sp, .01)); f.p.lerpVectors(f.from, home, k); lift = Math.sin(f.t * Math.PI) * (.035 + Math.min(.075, sp * .016)); pitch = Math.sin(f.t * Math.PI) * .6 * Math.sign(fwd || 1) * Math.min(1, sp); } f.p.y = gy + lift; f.v.copy(this.vel).multiplyScalar(-1);
      } else {
        f.down = false; const kick = Math.sin(this.t * 5.2 + i * 2.6); if (this.hang) turn(home, s * .13, .055 + kick * .012, -.17).add(B); else turn(home, s * .1, -.15 + clamp(this.vel.y * .012, -.03, .05), .02 + clamp(fwd * .02, -.09, .09) + kick * .045).add(B); if (snap) { f.p.copy(home); f.v.set(0, 0, 0); } else this.chase(f.p, f.v, home, this.shift, 13, .32); pitch = this.hang ? .75 : -.55 + kick * .2;
      }
      turn(f.a, s * .082, .035, -.02).add(B); f.b.copy(f.p); f.b.y += .034; TMP.subVectors(f.b, f.a); const l = TMP.length(); if (l > .3) { f.b.copy(f.a).addScaledVector(TMP, .3 / l); f.p.copy(f.b); f.p.y -= .034; } J.position.copy(f.p); J.rotation.set(clamp(pitch, -1.2, 1), this.yaw - s * .32, 0); J.visible = f.on;
      this.joint(f, turn(PO, s * .8, .25, -1), .25, dt);
    });
  }
  /** The tail is a chain that keeps wanting to be a question mark; the tag is a card swinging on its hook. */
  swing(dt, snap, B) {
    const { turn, links: K, run, mood: m } = this, n = 2, full = dt, sh = SUB.copy(this.shift).divideScalar(n), root = turn(STEP, 0, .035, .1).add(B), wag = Math.sin(this.t * (2 + m.delighted * 9)) * (.05 + m.delighted * .22 + this.run * .1), fear = m.terrified, air = this.grounded ? 0 : clamp(-this.vel.y * .12, -.5, .8);
    const aim = (i, o) => { const k = i / LINKS; if (this.first) o.copy(OWN[i]); else o.lerpVectors(CURL[i], STREAM[i], clamp(run * .8, 0, 1)); o.x += wag * k * 2 + Math.sin(this.t * 1.1 - i * .8) * .07; o.y += air * k + (this.first ? 0 : fear * .5 - m.sleepy * .55 * (1 - k)); o.x *= 1 - fear * .5; o.normalize(); return turn(o, o.x, o.y, o.z); };
    this.dt = full / n; K[0].p.copy(root); if (snap) { const o = HO; for (let i = 0; i < LINKS; i++) { K[i + 1].p.copy(K[i].p).addScaledVector(aim(i, o), LINK); K[i + 1].v.set(0, 0, 0); } this.bob.copy(this.tip).y -= TAG_L * .55; this.bobV.set(0, 0, 0); this.curl = 0; }
    const L = TAG_L * .55 + CORD, d = TMP, floor = this.grounded ? this.ground + .03 : -9; if (full > 0) for (let q = 0; q < n; q++) {
      for (let i = 1; i <= LINKS; i++) { const p = K[i].p, a = K[i - 1].p; d.copy(aim(i - 1, HO)).multiplyScalar(LINK).add(a); this.chase(p, K[i].v, HO.copy(d), sh, 17 - i * .6, .3); d.subVectors(p, a); if (d.lengthSq() < 1e-8) d.copy(CURL[i - 1]); p.copy(a).add(d.setLength(LINK)); if (p.y < floor) p.y = floor; }
      const V = this.bobV, b = this.bob, h = this.dt; V.y -= 11 * h; V.multiplyScalar(Math.exp(-1.7 * h)); const ox = b.x - sh.x, oy = b.y - sh.y, oz = b.z - sh.z; b.set(ox + V.x * h, oy + V.y * h, oz + V.z * h); d.subVectors(b, this.tip); if (d.lengthSq() < 1e-8) d.set(0, -1, 0); b.copy(this.tip).add(d.setLength(L)); V.set((b.x - ox) / h, (b.y - oy) / h, (b.z - oz) / h).clampLength(0, 9);
    } this.dt = full; if (this.puffJ) this.puffJ.position.copy(this.tip); if (this.first) return;
    const wind = this.bobV, twist = this.spring('tw', clamp((wind.x * this.cy - wind.z * this.sy) * .35, -1.1, 1.1), 7, .18), a = this.yaw + Math.PI + clamp(twist, -1.4, 1.4) + Math.sin(this.t * .8) * .12; this.tagN.set(Math.sin(a), 0, Math.cos(a)); this.curl = clamp(this.spring('cu', clamp(wind.dot(this.tagN) * -.03, -.06, .06) + Math.sin(this.t * 13) * .008 * Math.min(1, wind.length()), 18, .25), -.07, .07);
  }
  /** What are you looking at? Nearest player, or what you carry, or nothing in particular. */
  target() {
    if (this.look3) return this.look3; const at = this.pos; let best = null, bd = 6; const own = [...(G.interact?.items.values() ?? [])].find((it) => it.holders.some((h) => (this.isMe ? h.local : this.id && !h.local && h.player === this.id))); this.load = own ? clamp((own.mass - 3) / 12, 0, 1) : 0; if (this.beast && Math.random() < .8) return this.beast; if (own && Math.random() < .55) return own.pos;
    for (const p of G.players?.() ?? []) { const d = p.head ? p.head.distanceTo(at) : 9; if (d > .35 && d < bd) { bd = d; best = p.head; } } return best ?? own?.pos ?? null;
  }
  /** Works out a mood from what anybody can see: where the monsters are, what the hands do, how long nothing has happened. The same on every machine. */
  feel(dt) {
    const m = this.mood, h = this.hands, to = { terrified: 0, straining: 0, delighted: 0, suspicious: 0, sleepy: 0, silly: 0 }; this.gone = Math.max(0, this.gone - dt); this.still = this.vel.lengthSq() < .02 && h[0].fast < .12 && h[1].fast < .12 && this.saying < .05 ? this.still + dt : 0;
    if ((this.scanT = (this.scanT ?? 0) - dt) < 0) { this.scanT = .25; let d = 99; this.beast = null; const R = G.game, m = (this.id || this.isMe) && R?.live && !R.posing ? R.person(R.state.monster)?.head : null; if (m) { d = m.distanceTo(this.pos); if (d < 9) this.beast = m; } this.fear = 1 - smooth(3, 5, d); this.doubt = d < 9 ? 1 - this.fear : 0; }
    if (this.act) { if (this.act in to) to[this.act] = 1; } else {
      const both = h[0].grip > .6 && h[1].grip > .6, high = h.some((q) => q.grip > .6 && q.p.y > .12), fall = !this.grounded && this.vel.y < -2.2 ? clamp(-this.vel.y / 4.5, .5, 1) : 0;
      // both open hands up beside the ears means only one thing
      const nyah = h.every((q) => q.grip < .3 && q.p.y > -.12 && q.p.y < .3 && Math.hypot(q.p.x, q.p.z) < .5) && Math.hypot(h[0].p.x - h[1].p.x, h[0].p.z - h[1].p.z) > .36; this.silly = nyah ? this.silly + dt : 0;
      to.terrified = Math.max(this.fear, fall, this.gone > 0 ? 1 : 0); const calm = 1 - to.terrified; to.silly = this.silly > .5 ? calm : 0; to.delighted = (1 - to.silly) * calm * Math.min(1, Math.max(h[0].wave, h[1].wave)); to.straining = calm * Math.max(this.strain, high ? .75 : 0, both ? .35 + (this.load ?? 0) * .65 : (this.load ?? 0) * .8); to.suspicious = calm * this.doubt * (1 - to.delighted); to.sleepy = calm * (1 - this.doubt) * smooth(18, 30, this.still);
    }
    this.feels = 'neutral'; let top = .5; for (const k in to) { m[k] += (to[k] - m[k]) * (dt ? damp(k === 'terrified' ? 16 : k === 'sleepy' ? 2.5 : 9, dt) : 1); if (m[k] > top) { top = m[k]; this.feels = k; } }
  }
  express(dt) {
    if ((this.gazeT -= dt) < 0 || this.look3) { const p = this.target(); this.gazeT = .5 + Math.random() * 1.6; this.gazeAt = p; this.gazeTo = Math.random() < .5 ? [0, 0] : [(Math.random() - .5) * 1.4, (Math.random() - .5) * .8]; }
    const { terrified: wide, straining: squint, delighted: happy, suspicious: susp, sleepy, silly } = this.mood, k = dt ? damp(28, dt) : 1; let [gx, gy] = this.gazeTo; if (this.gazeAt) { const d = TMP.copy(this.gazeAt).sub(this.pos).applyQuaternion(QI.copy(this.q).invert()); if (d.z < .1) { const l = Math.max(.08, -d.z); gx = clamp(d.x / l * 1.5, -1, 1); gy = clamp(d.y / l * 1.7, -1, 1); } } else if (susp > .4) gx = Math.sin(this.t * 1.4) > 0 ? .9 : -.9; gy -= sleepy * .5; const jit = wide * .12; this.gaze[0] += (gx - this.gaze[0]) * damp(22, dt); this.gaze[1] += (gy - this.gaze[1]) * damp(22, dt);
    if ((this.blinkT -= dt) < 0) { this.blinkT = Math.random() < .2 ? .22 : (1.6 + Math.random() * 3.6) * (1 + wide * 2); this.blinks = [.15, Math.random() < .25 ? .23 : .15]; }
    this.eyes.forEach((e, i) => {
      this.blinks[i] = Math.max(0, this.blinks[i] - dt); const s = e.s, shut = Math.sin(clamp(this.blinks[i] / .15, 0, 1) * Math.PI); let lid = .24 + (i ? 0 : .05) - gy * .05 + sleepy * (.42 + i * .1 + Math.sin(this.t * .9) * .06) - wide * .42 + squint * .26 - happy * .16 + susp * (i ? .06 : .34) + silly * (i ? -.26 : .24), bag = .03 + squint * .4 + happy * .3 + susp * (i ? .16 : .24) + silly * (i ? 0 : .3); lid = clamp(lerp(lid, 1 - bag * .7, shut * (1 - wide * .5)), 0, .96);
      const tilt = squint * .5 - wide * .14 - sleepy * .16 - happy * .1 + susp * .3; e.lid += (lid - e.lid) * k; e.bag += (Math.max(0, bag) - e.bag) * k; e.tilt += (tilt - e.tilt) * k; const x = this.gaze[0] - s * silly * .9 + Math.sin(this.t * 61) * jit, y = this.gaze[1] * .8, l = Math.max(1, Math.hypot(x, y)); e.look.rotation.set(y / l * .42, -x / l * .5 - s * .06, 0); const z = 1 - wide * .3 + happy * .06; e.btn.scale.set(z, z, 1); e.btn.position.z = -e.r - (1 - z) * .008; e.j.scale.setScalar(1 + wide * .06);
      const b = this.brows[i], up = wide * .034 + happy * .02 - squint * .03 + susp * (i ? .026 : -.03) - sleepy * .012 + silly * (i ? .026 : -.02) + this.talk * .008; b.position.y += (b.rest.y + up - b.position.y) * k; const rot = s * (.1 + wide * -.42 + squint * .46 - happy * .16 + susp * (i ? -.1 : .34) - sleepy * .22); b.rotation.z += (rot - b.rotation.z) * k; b.rotation.y = -s * .2; b.position.z = front(Math.min(.12, b.position.y)) - .004;
      // ears: flat back when afraid, forward when listening, down when tired, and every so often one twitches
      if (Math.random() < dt * .22) this.twitch[i] = .3; this.twitch[i] = Math.max(0, this.twitch[i] - dt); const E = this.ears[i], fold = .3 + wide * .85 + squint * .45 - susp * .35 + silly * -.2, flick = Math.sin(this.twitch[i] / .3 * Math.PI * 4) * (this.twitch[i] > 0 ? .3 : 0); E.rotation.y += (-s * fold - E.rotation.y) * k * .6; E.rotation.z += (s * (-.05 - wide * .3 - sleepy * .5 + happy * .15 + flick) - E.rotation.z) * k * .7;
    });
    this.talk += (this.saying - this.talk) * (dt ? damp(this.saying > this.talk ? 34 : 16, dt) : 1); const M = this.mouth, talk = this.talk ** .7, W = { open: Math.max(talk * (.75 + .25 * Math.sin(this.t * 23)), wide * .95, happy * .8, squint * .62, silly * .4, sleepy * .14 * Math.max(0, Math.sin(this.t * .9))), smile: .32 + happy * 1.1 - wide * .9 - squint * .75 - sleepy * .5 - susp * .75 - talk * .2 + silly * .6, wide: 1 + happy * .5 - wide * .15 - talk * .5 + squint * 1.1 - susp * .5, skew: .25 * (1 - happy) + susp * .9, tongue: silly };
    for (const n in W) M[n] += (W[n] - M[n]) * (dt ? damp(16, dt) : 1);
  }
  /** Shadow on whatever is under the feet: wide and strong when close, small and gone when high up. */
  cast(B) {
    const m = this.shadow; m.renderOrder = -1; let y = -EYE, n = UP; this.floor = EYE; const ph = G.physics; if (ph?.world && this.object.parent && !this.flat) { const h = ph.ray({ x: this.pos.x + B.x * .5, y: this.pos.y, z: this.pos.z + B.z * .5 }, { x: 0, y: -1, z: 0 }, 5); if (!h) { m.visible = false; this.floor = 9; return; } y = -h.t; n = h.normal; this.floor = h.t; }
    const k = clamp((-y - EYE) / 2.6, 0, 1), s = lerp(.62, .22, k); m.visible = k < 1; m.position.set(B.x * .7, y + .013, B.z * .7); m.scale.set(s, 1, s * 1.05); m.quaternion.setFromUnitVectors(UP, TMP.copy(n)); if (n === UP) m.quaternion.setFromAxisAngle(UP, this.yaw);
  }
  tris() { let n = 0; for (const m of this.rig.object.children) n += m.geometry.index.count / 3; return n + 2; }
}
const SHIFT = v3(), TMP = v3(), TO = v3(), HO = v3(), PO = v3(), NECK = v3(), STEP = v3(), SUB = v3(), EUL = new THREE.Euler(), QI = new THREE.Quaternion();

// ------------------------------------------------------------ the system
class Avatars {
  constructor() { this.HATS = HATS; this.FACES = FACES; Object.assign(this, { SCHEMES, EARS, TUFTS, TAILS, NECKS }); this.others = new Map(); this.me = null; this.dirty = true; this.mirrors = new Set(); G.events.on('save:change', () => { this.dirty = true; }); G.events.on('level:unload', () => { for (const id of [...this.others.keys()]) this.drop(id); this.mirrors.clear(); }); }
  make(o = {}) { return new Clerk(o); }
  drop(id) { this.others.get(id)?.dispose(); this.others.delete(id); }
  myLook() { return G.save?.data?.look ?? PLAIN; }
  myPose() { const p = G.player, o = this.pose ??= { local: true, hands: p.hands }; o.id = G.net?.id ?? 'me'; o.head = p.head; o.quat = p.headQuat; o.vel = p.realVel ?? p.vel; o.grounded = p.grounded; return o; }
  update(dt) {
    if (!G.player) return; const show = !!(G.level && G.playing); if (this.dirty) { this.dirty = false; if (!this.me) { this.me = this.make({ look: this.myLook(), first: true, pose: this.myPose() }); G.scene.add(this.me.object); } else this.me.setLook(this.myLook()); for (const m of this.mirrors) { m.clerk.setLook(this.myLook()); m.clerk.setName(G.save?.data?.name); m.dress(); } }
    this.me.object.visible = show && !this.hidden && !G.game?.hides(G.net?.id ?? 'me'); if (show) this.me.update(this.myPose(), dt); for (const m of this.mirrors) m.update(dt);
    const seen = SEEN; seen.clear(); if (show) for (const [id, p] of G.others()) {
      if (!p.head || !p.quat || G.game?.hides(id)) continue; seen.add(id); let a = this.others.get(id); if (!a) { a = this.make({ look: p.look, name: p.name, pose: p }); a.src = p.look; G.scene.add(a.object); this.others.set(id, a); }
      if (a.src !== p.look) { a.src = p.look; a.setLook(p.look); } a.setName(p.name); a.say(G.audio?.level?.(id) ?? 0); a.update(p, dt); p.avatar = a;
    } for (const id of this.others.keys()) if (!seen.has(id)) this.drop(id);
  }
}
const SEEN = new Set();
let avatars = null;
export function install() { return avatars = new Avatars(); }

// ------------------------------------------------------------ mirror
// The copy stands exactly where you stand. Its shader folds it over at the glass, keeps only what can be seen through the opening, and squeezes
// its depth into the few centimetres between the glass and the backing, so a mirror can hang on any wall.
function mirrorMat(m, U) {
  const c = new THREE.ShaderMaterial({ vertexShader: m.vertexShader.replace('varying vec3 vCol;', 'uniform vec3 uMO, uMN; varying vec3 vR; varying vec3 vCol;').replace('vec4 v = viewMatrix * w;', 'vec3 mr = w.xyz - 2.0 * dot(w.xyz - uMO, uMN) * uMN; vR = mr; vec4 v = viewMatrix * vec4(mr, 1.0);')
    .replace('gl_Position = c;', 'float mD = max(.01, dot(cameraPosition - uMO, uMN)), mA = max(mD + .001, dot(cameraPosition - mr, uMN)), mK = (mD + .004 + .036 * clamp((mA - mD) / 6.0, 0.0, 1.0)) / mA; vec4 mP = projectionMatrix * viewMatrix * vec4(mix(cameraPosition, mr, mK), 1.0); gl_Position = vec4(c.xy / c.w * mP.w, mP.z, mP.w);'),
  fragmentShader: m.fragmentShader.replace('varying vec3 vCol;', 'uniform vec3 uMO, uMN, uMX; uniform vec2 uMS; varying vec3 vR; varying vec3 vCol;').replace('vec3 L = vCol;', 'vec3 mr = vR - cameraPosition; float mk = dot(uMO - cameraPosition, uMN) / dot(mr, uMN); vec3 mh = cameraPosition + mr * mk - uMO; if (mk <= 0.0 || mk > 1.0 || abs(dot(mh, uMX)) > uMS.x || abs(mh.y) > uMS.y) discard; vec3 L = vCol;').replace('vec3 c = T.rgb * uTint * mix(L, vTint, uGlow);', 'vec3 c = T.rgb * uTint * mix(L, vTint, uGlow) * vec3(.93, 1.0, .98);'),
  defines: { ...m.defines }, uniforms: { ...m.uniforms, ...U }, side: THREE.BackSide, transparent: m.transparent, depthWrite: m.depthWrite }); return c;
}
/** Standing mirror, 0.9 x 1.3 m, glass facing +Z at yaw 0, back flat against the wall behind `at`. Shows you, full length. */
export function makeMirrorDummy(L, { at = [0, 0, 0], yaw = 0 } = {}) {
  const W = .78, H = 1.12, Y0 = .1, Z = .07; L.at(at, yaw, () => {
    L.deco((g) => { const o = { tex: 'wood', color: 0xf2a08a }, y = Y0 + H / 2; for (const s of [-1, 1]) { g.box({ ...o, size: [.08, H + .1, .1], at: [s * (W / 2 + .04), y, .05] }); g.box({ ...o, color: 0xd87868, size: [.1, .07, .34], at: [s * (W / 2 + .04), 0, .15], base: true, taper: [.8, .6] }); g.ball({ tex: 'metal', color: 0xd9a521, r: .045, rings: 3, seg: 6, at: [s * (W / 2 + .04), Y0 + H + .1, .05] }); }
      g.box({ ...o, size: [W + .02, .08, .1], at: [0, Y0 - .04, .05] }); g.box({ ...o, size: [W + .1, .1, .1], at: [0, Y0 + H + .05, .05], taper: [.7, 1] });
      const c = [0x6fb0b4, 0x6fb0b4, 0xd4eee4, 0xb4dcd8]; g.quad([-W / 2, Y0, .012], [W / 2, Y0, .012], [W / 2, Y0 + H, .012], [-W / 2, Y0 + H, .012], { tex: 'white', colors: c, tess: .3, mat: { glow: .75 } }); });
    L.sign({ at: [0, Y0 + H + .05, .104], w: .5, h: .06, text: 'IS THIS YOURS?', ppm: 260, pad: 1 }); L.block({ size: [W + .16, H + .2, .1], at: [0, Y0 + H / 2, .05] });
  });
  if (!avatars) return null; const inv = new THREE.Matrix4(); let O, N, X; L.at(at, yaw, () => { O = L.w([0, Y0 + H / 2, Z]); const q = L.wQuat(); N = v3(0, 0, 1).applyQuaternion(q); X = v3(1, 0, 0).applyQuaternion(q); inv.copy(L.M).invert(); });
  const U = { uMO: { value: O }, uMN: { value: N }, uMX: { value: X }, uMS: { value: new THREE.Vector2(W / 2, H / 2) } }, body = new Clerk({ look: avatars.myLook(), name: G.save?.data?.name }), made = []; body.flat = true; L.group.add(body.object);
  const m = { clerk: body, dress() { for (const x of made.splice(0)) x.dispose(); body.object.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; if (o !== body.shadow) made.push(o.material = mirrorMat(o.userData.plain ??= o.material, U)); } }); body.shadow.visible = false; }, update(dt) { const d = TMP.subVectors(G.player.head, O), z = d.dot(N), near = z > .05 && d.length() < 6; body.object.visible = near; if (!near) return; body.say(G.audio?.level?.(G.net?.id ?? 'me') ?? 0); body.update(avatars.myPose(), dt); body.shadow.visible = false; } };
  m.dress(); avatars.mirrors.add(m); return m;
}
