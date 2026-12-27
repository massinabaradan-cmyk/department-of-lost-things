// Tall Paul: the figure with the outstretched arm that told children they were not tall enough. From the front he is a jolly painted sign.
// Behind the paint are slats, wet meat and a folding rule for every bone. The signs all over the park are drawn by the same code, so the
// only sure way to tell him from a sign is to walk round the back.
import * as THREE from 'three';
import { Rig, clamp, lerp, smooth } from '../creatures/rig.js';
import { Geo } from '../render/geo.js';
import { pebble, sausage } from '../player/sculpt.js';
import { gib } from '../render/gore.js';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, FWD = v3(0, 0, -1), UP = v3(0, 1, 0);
export const PAUL_EYE = 1.674, PAUL_SIZE = 2.7;
const SUIT = { tex: 'paul_stripe', uv: [0, 0, 2, 1] }, SKIN = { tex: 'paul_skin', uv: [0, 0, 1, 1] }, BLACK = 0x15100e, WOOD = { tex: 'planks', color: 0xa58a68 }, GLOVE = { tex: 'plaster', color: 0xd8cfba, uv: [0, 0, 1, 1] };
/** Chest: the painted front, and with meat the inside that nobody was meant to see. Origin = hips. */
function torso(g, meat) {
  pebble(g, [.37, .47, .12], [0, .42, -.13], SUIT, { R: 8, S: 14, e: .82 }); g.box({ size: [.13, .66, .03], at: [0, .42, -.255], tex: 'fabric', color: 0xb8a888, taper: [1.5, 1] }); for (let i = 0; i < 4; i++) g.ball({ r: .026, at: [0, .2 + i * .14, -.275], seg: 6, rings: 3, tex: 'metal', color: 0xb08a3a });
  for (const s of [-1, 1]) { g.at([s * .1, .87, -.22], [0, 0, s * .22], () => g.box({ size: [.19, .13, .06], tex: 'fabric', color: 0x23456a, taper: [1, 1] })); g.box({ size: [.13, .5, .03], at: [s * .14, .6, -.235], rot: [0, .2 * s, s * .16], tex: 'fabric', color: 0x5e1c1a }); } g.ball({ r: .05, at: [0, .87, -.25], seg: 6, rings: 4, tex: 'fabric', color: 0x1b3450 });
  if (!meat) { g.box({ size: [.5, .7, .03], at: [0, .4, -.02], tex: 'planks', color: 0x8f7a5e }); return; }
  g.box({ size: [.07, 1, .07], at: [0, .42, .16], ...WOOD }); for (let i = 0; i < 6; i++) { const y = .1 + i * .135, w = .33 - Math.abs(i - 3) * .025, o = i % 2 ? .02 : -.01; for (const s of [-1, 1]) g.tube({ path: [[0, y, .17], [s * w * .75, y + .03 + o, .14], [s * w, y + .02, 0], [s * w * .82, y - .03, -.13]], r: .021, seg: 5, tex: 'paul_rule' }); }
  g.at([0, .1, 0], [0, 0, 0], () => { gib(g, 'organ', [.06, .12, .03], .3); gib(g, 'organ', [-.09, .36, .02], .34, { rot: [1.2, .4, .5] }); gib(g, 'organ', [.08, .56, .01], .26, { rot: [.4, 2, 1] }); }); for (const [x, y, l] of [[-.12, .05, .3], [.1, .02, .4], [.02, .08, .24], [-.2, .2, .26]]) g.tube({ path: [[x, y, .05], [x + .03, y - l * .5, .09], [x - .02, y - l, .05]], r: .014, seg: 4, color: 0x5a1210 });
}
/** The upper two thirds of the head, hinged at the back; origin = the hinge height, middle of the skull. */
function skull(g) {
  g.lathe({ profile: [[.285, 0], [.3, .07], [.29, .19], [.235, .31], [.12, .385], [0, .4]], seg: 16, ...SKIN }); g.cyl({ r: .27, h: .012, at: [0, .004, 0], seg: 16, color: 0x4a0f10 });
  for (const s of [-1, 1]) { g.ball({ r: .083, at: [s * .115, .175, -.225], seg: 12, rings: 8, color: 0xe9e0c4 }); g.ball({ r: .032, at: [s * .11, .165, -.292], seg: 8, rings: 5, color: 0x0a0706 }); g.tube({ path: [[s * .02, .3, -.255], [s * .12, .33, -.235], [s * .22, .285, -.19]], r: .018, seg: 5, color: BLACK }); g.ball({ r: .07, at: [s * .2, .075, -.2], seg: 8, rings: 5, tex: 'paul_skin', color: 0xe07a66 }); pebble(g, [.035, .075, .05], [s * .295, .12, .01], SKIN, { R: 5, S: 7 }); }
  pebble(g, [.055, .05, .1], [0, .09, -.31], { ...SKIN, color: 0xd0705a }, { R: 6, S: 8 }); // nose
  for (let i = 0; i < 9; i++) { const a = (i - 4) * .2; g.box({ size: [.044, .07 + (i % 3) * .012, .014], at: [Math.sin(a) * .265, -.03, -Math.cos(a) * .265], rot: [0, -a, 0], tex: 'paul_rule', color: 0xfff2d0, taper: [i % 2 ? .6 : .9, 1] }); }
  g.cyl({ r: .37, h: .025, at: [0, .315, .01], rot: [-.08, 0, .05], seg: 18, color: BLACK }); g.at([0, .32, .01], [-.08, 0, .05], () => { g.lathe({ profile: [[.215, 0], [.2, .16], [.235, .34], [.23, .35], [0, .35]], seg: 16, tex: 'fabric', color: 0x2a201c }); g.cyl({ r: .219, h: .07, at: [0, .05, 0], seg: 16, tex: 'fabric', color: 0x7a201c }); });
}
/** Chin and lower lip: a bowl full of rule-ends. */
function jaw(g) { g.lathe({ profile: [[0, -.2], [.12, -.19], [.22, -.12], [.285, 0]], seg: 16, ...SKIN }); g.cyl({ r: .27, h: .01, at: [0, -.006, 0], seg: 16, color: 0x5a1012 }); for (let i = 0; i < 10; i++) { const a = (i - 4.5) * .19; g.box({ size: [.04, .06 + (i % 2) * .02, .014], at: [Math.sin(a) * .262, .028, -Math.cos(a) * .262], rot: [0, -a, 0], tex: 'paul_rule', color: 0xffe9c0, taper: [.7, 1] }); } g.tube({ path: Array.from({ length: 9 }, (_, i) => { const a = (i - 4) * .27; return [Math.sin(a) * .287, -.008 + Math.abs(i - 4) ** 2 * .0038, -Math.cos(a) * .287]; }), r: .017, seg: 5, color: 0x6a1614 }); pebble(g, [.09, .025, .16], [0, .005, -.1], { color: 0x8a2a2c }, { R: 5, S: 7 }); }
function glove(g, s, long = 1) { pebble(g, [.1, .055, .12], [0, 0, -.06], GLOVE, { R: 6, S: 8, e: .85 }); g.cyl({ r: .085, r2: .1, h: .06, at: [0, 0, .06], rot: [Math.PI / 2, 0, 0], seg: 9, ...GLOVE }); for (let i = 0; i < 3; i++) g.box({ size: [.012, .012, .1], at: [(i - 1) * .05, .055, -.06], color: 0x3a2a20 }); for (let i = 0; i < 4; i++) g.at([(i - 1.5) * .053, -.005, -.15], [.22 + (i % 2) * .08, (1.5 - i) * .1, 0], () => { sausage(g, [[0, .024], [.09 * long, .029], [.17 * long, .022], [.26 * long, .026], [.33 * long, .008]], GLOVE, 6); }); g.at([-s * .09, 0, -.03], [.1, s * .85, 0], () => sausage(g, [[0, .028], [.09, .03], [.17, .01]], GLOVE, 6)); }
const shoe = (g) => { pebble(g, [.11, .085, .24], [0, .08, -.1], { tex: 'leather', uv: [0, 0, 1, 1], color: 0x4a3024 }, { R: 7, S: 10, e: .8 }); g.box({ size: [.2, .035, .46], at: [0, .018, -.09], color: 0x120d0b }); };
const L1 = .5, L2 = .52, SEG = 5, SL = .43;
/** The sign: base plate, straight legs, one arm out level with a board on two chains. meat = it is him. */
export function sign(g, { meat = false, arm = 1, text = true } = {}) {
  if (!meat) { g.box({ size: [.9, .06, .5], at: [0, .03, -.02], tex: 'planks', color: 0x7a6650 }); g.at([0, .05, .1], [-.32, 0, 0], () => g.box({ size: [.07, 1.35, .05], base: true, ...WOOD })); }
  for (const s of [-1, 1]) { g.at([s * .14, .03, 0], [0, -s * .28, 0], () => shoe(g)); g.cyl({ r: .095, r2: .12, h: .86, at: [s * .14, .12, -.03], base: true, seg: 9, ...SUIT, uv: [0, 0, .8, 1] }); }
  g.at([0, .94, 0], [0, 0, 0], () => torso(g, meat)); g.cyl({ r: .06, h: .16, at: [0, 1.9, -.05], seg: 8, ...SKIN }); g.at([0, 2.1, -.06], [0, 0, 0], () => { skull(g); jaw(g); });
  g.at([arm * .34, 1.66, -.12], [0, 0, 0], () => { for (let i = 0; i < 4; i++) g.box({ size: [.3, .055, .022], at: [arm * (.14 + i * .24), .01 * (i % 2 ? 1 : -1), i % 2 * .024], rot: [0, 0, Math.PI * (i % 2) + .05 * (i % 2 ? 1 : -1)], tex: 'paul_rule' }); g.cyl({ r: .13, r2: .1, h: .24, at: [arm * .02, 0, 0], rot: [0, 0, arm * -Math.PI / 2], seg: 9, ...SUIT }); g.at([arm * 1.02, 0, 0], [0, -arm * Math.PI / 2, arm * Math.PI / 2 * 0], () => glove(g, arm, .8)); });
  g.at([-arm * .4, 1.62, -.12], [-Math.PI / 2 + .1, 0, 0], () => { sausage(g, [[0, .1], [.3, .085], [.52, .07]], SUIT, 9); g.at([0, 0, -.55], [0, 0, 0], () => glove(g, -arm, .7)); });
  void text;
}
/** One piece of level scenery with a board under the hand. */
export function decoy(L, at, yaw, { arm = 1, tilt = 0 } = {}) {
  L.at(at, yaw, () => { L.deco((g) => g.at([0, 0, 0], [0, 0, tilt], () => { sign(g, { arm }); for (const x of [.55, 1.05]) g.box({ size: [.012, .56, .012], at: [arm * x, 1.36, -.12], tex: 'metal' }); })); L.block({ size: [.7, 2.4, .4], at: [0, 1.2, 0], tex: 'wood' }); L.block({ size: [1, .1, .1], at: [arm * .9, 1.66, -.12], tex: 'wood', climb: true }); L.sign({ at: [arm * .8, .95, -.13], yaw: Math.PI, w: .86, h: .34, text: ['YOU MUST BE', 'THIS TALL'], bg: 0xd8c79a, fg: 0x5a1a14, double: true, ppm: 100 }); L.sign({ at: [arm * .8, .95, -.12], yaw: 0, w: .86, h: .34, text: '', bg: 0x6a5842, ppm: 40 }); }); (L.decoys ??= []).push({ pos: L.w(at), yaw: L.wYaw(yaw) });
}
export class Paul {
  constructor({ first = false } = {}) {
    this.first = first; this.object = new THREE.Group(); const R = this.rig = new Rig(); this.t = Math.random() * 9; this.step = 0; this.sp = 0; this.stoop = 1; this.jawK = 0; this.neck = 0; this.fresh = true; this.bodyYaw = 0;
    if (!first) {
      this.body = R.part(null, [0, .95, 0]); this.chest = R.part(this.body, [0, 0, 0], (g) => torso(g, true)); this.neckJ = [0, 1, 2, 3].map(() => R.part(null, [0, 0, 0], (g) => g.box({ size: [.05, .022, .26], at: [0, 0, -.12], tex: 'paul_rule' }))); this.head = R.part(null, [0, 2, 0], (g) => jaw(g)); this.top = R.part(this.head, [0, .0, .26], (g) => g.at([0, 0, -.26], [0, 0, 0], () => skull(g)));
      this.legs = [-1, 1].map((s) => ({ s, up: R.part(null, [0, 0, 0], (g) => { sausage(g, [[-.03, .06], [0, .115], [L1 * .6, .1], [L1, .06]], SUIT, 9); }), lo: R.part(null, [0, 0, 0], (g) => { g.box({ size: [.055, .055, L2], at: [0, 0, -L2 / 2], ...WOOD }); g.lathe({ profile: [[.06, .0], [.1, .12], [.075, .3]], rot: [Math.PI / 2, 0, 0], at: [0, 0, -.32], seg: 8, caps: false, ...SUIT, mat: { double: true } }); g.ball({ r: .05, seg: 6, rings: 4, tex: 'metal_rust' }); }), foot: R.part(null, [0, 0, 0], shoe), at: v3() }));
    }
    this.arms = [-1, 1].map((s) => ({ s, seg: Array.from({ length: SEG }, (_, i) => R.part(null, [0, 0, 0], (g) => { g.box({ size: [.066, .02, SL + .05], at: [0, 0, -SL / 2], tex: 'paul_rule' }); g.cyl({ r: .026, h: .06, at: [0, 0, 0], seg: 7, tex: 'metal', color: 0xb08a4a }); if (!i && !first) g.at([0, 0, .02], [0, 0, 0], () => sausage(g, [[0, .12], [.16, .13], [.3, .1]], SUIT, 9)); })), hand: R.part(null, [0, 0, 0], (g) => glove(g, s, 1.25)), at: v3() }));
    R.bake(); this.object.add(R.object); if (first) for (const m of R.object.children) m.frustumCulled = false; else { const g = new Geo(); sign(g, { meat: true }); this.still = g.build({}); this.still.visible = false; this.object.add(this.still); }
  }
  dispose() { this.rig.dispose(); this.still?.traverse((o) => o.geometry?.dispose()); this.object.removeFromParent(); }
  /** act: { pose: 0/1 stands as a sign, stun, jaw: 0..1, tall: 0..1 straightens up and stretches its neck } */
  update(pose, dt, act = {}) {
    this.t += dt; const e = E.setFromQuaternion(pose.quat, 'YXZ'), yaw = e.y, pitch = clamp(e.x, -.9, .9), O = this.object.position.copy(pose.head); O.y -= PAUL_EYE; const vx = pose.vel?.x ?? 0, vz = pose.vel?.z ?? 0, sp = Math.hypot(vx, vz); this.sp += (sp - this.sp) * Math.min(1, dt * 8); this.stepped = false;
    if (this.still) { const p = !!act.pose; if (p !== this.still.visible) { this.still.visible = p; this.rig.object.visible = !p; this.turned = true; } if (p) { this.still.rotation.y = this.poseYaw ??= yaw; const b = this.t % 7 > 5.6 ? Math.sin((this.t % 7 - 5.6) * 9) * .006 : 0; this.still.scale.set(1, 1 + b, 1); return; } this.poseYaw = null; }
    const old = this.step; this.step += this.sp * dt / 2.1; this.stepped = Math.floor(this.step * 2) !== Math.floor(old * 2) && this.sp > .5; const a = this.step * TAU, run = clamp(this.sp / 4.4, 0, 1.4), st = act.stun ?? 0, tall = act.tall ?? 0, k = (w) => Math.min(1, dt * w); this.stoop += ((1 - tall) * (.75 + run * .35) - this.stoop) * k(4); const bend = this.stoop, tick = Math.sin(this.t * 1.3) > .93 ? .16 : 0;
    if (!this.first) {
      const lift = Math.abs(Math.sin(a)) * .05 * run, hipY = .92 - bend * .06 + lift, B = this.body; B.position.set(0, hipY, 0); B.rotation.set(-bend * .85, yaw, Math.sin(a) * .07 * run + st * Math.sin(this.t * 5) * .15); this.chest.scale.setScalar(1 + Math.sin(this.t * 1.1) * .012); const fw = v3(-Math.sin(yaw), 0, -Math.cos(yaw)), rt = v3(Math.cos(yaw), 0, -Math.sin(yaw));
      B.updateMatrix(); const nb = v3(0, .92, -.02).applyMatrix4(B.matrix); this.neck += (tall - this.neck) * k(3); const hd = H.copy(fw).multiplyScalar(.12 + bend * .3).add(v3(0, PAUL_EYE + .02 + this.neck * .75 + Math.sin(this.t * .9) * .015 - .16, 0)); if (hd.distanceTo(nb) < .22) hd.addScaledVector(fw, .1);
      zig(nb, hd, this.neckJ, .24, rt, this); this.head.position.copy(hd); this.tiltZ = (this.tiltZ ?? 0) + ((tick + st * Math.sin(this.t * 6) * .5 + (act.lean ?? 0)) - (this.tiltZ ?? 0)) * k(22); this.head.rotation.set(pitch * .9, yaw, this.tiltZ); const j = Math.max(act.jaw ?? 0, st * .3, run > .9 ? .3 + .15 * Math.sin(a * 2) : 0, .015); this.jawK += (j - this.jawK) * k(16); this.top.rotation.x = this.jawK * 1.25;
      this.legs.forEach((G2, i) => { const q = a + i * Math.PI, z = Math.cos(q) * .5 * Math.min(1, run * 1.4), y = Math.max(0, -Math.sin(q)) * .3 * Math.min(1, run * 1.6), dir = sp > .3 ? Math.atan2(-vx, -vz) : yaw, s = G2.s, hip = v3(s * .13, .02, .04).applyMatrix4(B.matrix), ft = G2.at.set(-Math.sin(dir) * z + rt.x * s * .17, .09 + y, -Math.cos(dir) * z + rt.z * s * .17), d = D.subVectors(ft, hip), L = clamp(d.length(), .2, L1 + L2 - .005), c = clamp((L1 * L1 + L * L - L2 * L2) / (2 * L1 * L), -1, 1), kn = Math.acos(c); d.normalize(); const out = N.copy(fw).multiplyScalar(-1).addScaledVector(rt, s * .35); out.addScaledVector(d, -out.dot(d)).normalize(); const knee = K.copy(hip).addScaledVector(d, Math.cos(kn) * L1).addScaledVector(out, Math.sin(kn) * L1); aim(G2.up, hip, knee); aim(G2.lo, knee, ft); G2.foot.position.set(ft.x, ft.y - .09, ft.z); G2.foot.rotation.set(-y * 1.5, yaw - s * .2, 0); });
    }
    this.arms.forEach((A, i) => { const h = pose.hands[i], to = A.at.copy((this.first && h.view) || h.pos).sub(O), s = A.s, sh = this.first ? S1.set(s * .4, PAUL_EYE - .32, .1).applyAxisAngle(UP, yaw) : S1.set(s * .33, .74, -.02).applyMatrix4(this.body.matrix), side = N.set(s * .35, 1, .2).applyAxisAngle(UP, yaw).normalize(); zig(sh, to, A.seg, SL, side, this); A.hand.position.copy(to); A.hand.quaternion.copy((this.first && h.viewQuat) || h.quat); }); this.rig.pose();
  }
  get mouth() { return M.copy(this.object.position).setY(this.object.position.y + 1.7); }
}
const E = new THREE.Euler(), H = v3(), S1 = v3(), D = v3(), N = v3(), K = v3(), Q3 = v3(), M = v3();
const aim = (o, a, b) => { const d = Q3.subVectors(b, a), l = d.length() || .01; o.position.copy(a); o.quaternion.setFromUnitVectors(FWD, d.divideScalar(l)); };
/** A folding rule from a to b: the closer the ends, the deeper it zigzags. */
function zig(a, b, J, len, side) {
  const n = J.length, d = b.clone().sub(a), l = d.length() || .01, u = d.clone().divideScalar(l), w = side.clone().addScaledVector(u, -side.dot(u)); if (w.lengthSq() < .01) w.set(0, 0, 1).addScaledVector(u, -u.z); w.normalize(); const h = .5 * Math.sqrt(Math.max(0, len * len - (l / n) ** 2)), P = (i) => a.clone().addScaledVector(d, i / n).addScaledVector(w, i === 0 || i === n ? 0 : (i % 2 ? h : -h)); let p = P(0); const t = w.clone().cross(u);
  for (let i = 0; i < n; i++) { const q = P(i + 1), s = Q3.subVectors(q, p), m = s.length() || .01; J[i].position.copy(p); BAS.makeBasis(X.copy(t), Y.crossVectors(s.divideScalar(-m), X).normalize(), Z.copy(s)); X.crossVectors(Y, Z).normalize(); BAS.makeBasis(X, Y, Z); J[i].quaternion.setFromRotationMatrix(BAS); J[i].scale.set(1, 1, m / len); p = q; }
}
const BAS = new THREE.Matrix4(), X = v3(), Y = v3(), Z = v3(); void lerp; void smooth;
