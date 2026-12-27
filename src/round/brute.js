// The Brute: a stuffed strongman with work gloves for fists, a boiler for a back and a wind-up key nobody remembers winding.
// It takes the same pose as a monkey ({ head, quat, vel, hands }), so the network, the bots and a player drive it alike.
import * as THREE from 'three';
import { G } from '../core/g.js';
import { Rig, clamp, lerp, smooth } from '../creatures/rig.js';
import { pebble } from '../player/sculpt.js';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), FWD = v3(0, 0, -1), TAU = Math.PI * 2;
export const BRUTE_EYE = 1.24;
const HIDE = { tex: 'brute_hide', uv: [0, 0, 2, 1] }, PATCH = { tex: 'brute_patch', uv: 'fit' }, GLOVE = { tex: 'brute_glove', uv: [0, 0, 1.5, 1] }, INK = 0x1e1026, THREAD = 0xffe9b8, IRON = { tex: 'metal', color: 0x6a6484 };
const stitches = (g, a, b, n, s = .05) => { for (let i = 0; i < n; i++) { const t = (i + .5) / n, p = a.map((x, k) => lerp(x, b[k], t)), d = Math.atan2(b[1] - a[1], b[0] - a[0]); g.box({ size: [.014, s, .014], at: p, rot: [0, 0, d + (i % 2 ? .25 : -.2)], color: THREAD }); } };
function fist(g, s) { // fingers to -Z, thumb to the inside
  pebble(g, [.2, .17, .2], [0, 0, -.02], GLOVE, { R: 6, S: 8, e: .75 }); for (let i = 0; i < 4; i++) { pebble(g, [.052, .075, .09], [(i - 1.5) * .095, .03, -.2], GLOVE, { R: 4, S: 6, e: .8 }); g.box({ size: [.012, .1, .02], at: [(i - 1.5) * .095 + .047, .04, -.225], color: 0x7a4010 }); }
  pebble(g, [.06, .06, .12], [-s * .2, -.03, -.1], GLOVE, { R: 4, S: 6 }); g.cyl({ r: .17, r2: .2, h: .16, at: [0, 0, .2], rot: [Math.PI / 2, 0, 0], seg: 8, tex: 'brute_glove', color: 0xffd8a0 }); g.cyl({ r: .205, h: .05, at: [0, 0, .27], rot: [Math.PI / 2, 0, 0], seg: 8, color: 0xc22f3c });
  g.box({ size: [.17, .012, .15], at: [0, .165, -.02], ...PATCH });
}
export class Brute {
  constructor({ first = false } = {}) {
    this.first = first; this.object = new THREE.Group(); const R = this.rig = new Rig(); this.t = Math.random() * 9; this.step = 0; this.jaw = .15; this.lean = 0; this.stunned = 0; this.was = v3(); this.fresh = true; this.sp = 0;
    const body = this.body = R.part(null, [0, .62, 0]); if (!first) {
      this.torso = R.part(body, [0, 0, 0], (g) => {
        pebble(g, [.47, .42, .42], [0, .2, .04], HIDE, { R: 8, S: 10, e: .85 }); pebble(g, [.72, .4, .5], [0, .72, .12], HIDE, { R: 8, S: 12, e: .8 });                               // belly, then the great shoulders
        g.box({ size: [.42, .4, .02], at: [-.06, .22, -.375], rot: [.06, .06, .05], ...PATCH }); stitches(g, [.2, .02, -.37], [.26, .46, -.36], 7); stitches(g, [-.5, .86, -.25], [.34, .92, -.31], 12);
        g.box({ size: [.3, .24, .02], at: [.44, .74, -.235], rot: [.05, -.62, -.1], ...PATCH });
        g.box({ size: [.74, .1, .06], at: [0, -.1, -.3], tex: 'leather', color: 0x8a3a30 }); g.box({ size: [.18, .16, .05], at: [0, -.1, -.35], tex: 'metal', color: 0xffc848 });     // the strongman's belt
        g.cyl({ r: .3, h: .66, at: [0, .74, .5], rot: [0, 0, Math.PI / 2], seg: 10, ...IRON }); for (const x of [-.24, 0, .24]) g.cyl({ r: .315, h: .05, at: [x, .74, .5], rot: [0, 0, Math.PI / 2], seg: 10, tex: 'metal', color: 0xd08a30 });
        for (const s of [-1, 1]) { g.cyl({ r: .075, r2: .09, h: .5, at: [s * .2, 1, .5], rot: [.18, 0, -s * .14], base: true, seg: 7, tex: 'metal', color: 0x4f4a66 }); g.cyl({ r: .11, h: .07, at: [s * .265, 1.46, .585], rot: [.18, 0, -s * .14], seg: 7, tex: 'metal', color: 0xe0523a }); }
        g.box({ size: [.2, .13, .02], at: [0, .74, .815], color: 0xff7a2a, mat: { glow: 1 } }); for (const x of [-.06, 0, .06]) g.box({ size: [.02, .15, .03], at: [x, .74, .82], color: INK });
      });
      this.key = R.part(body, [0, .32, .5], (g) => { g.cyl({ r: .03, h: .26, at: [0, 0, .12], rot: [Math.PI / 2, 0, 0], seg: 6, tex: 'metal', color: 0xffc848 }); for (const s of [-1, 1]) g.box({ size: [.2, .15, .04], at: [s * .13, 0, .25], tex: 'metal', color: 0xffc848 }); });
      const head = this.head = R.part(body, [0, .74, -.36], (g) => {
        pebble(g, [.25, .22, .23], [0, .04, 0], HIDE, { R: 8, S: 10, e: .8 }); g.box({ size: [.5, .09, .16], at: [0, .15, -.14], rot: [.3, 0, 0], tex: 'brute_hide', uvm: .5, color: 0xd8b0e0, taper: [.8, .7] });
        pebble(g, [.115, .115, .05], [-.115, .055, -.2], { tex: 'metal', uv: [0, 0, 1, 1], color: 0x6a6484 }, { R: 4, S: 8 }); g.box({ size: [.13, .13, .02], at: [-.115, .055, -.248], color: 0xffd23a, mat: { glow: 1 } }); g.box({ size: [.045, .075, .012], at: [-.105, .045, -.262], color: INK });  // one lamp
        g.cyl({ r: .075, h: .03, at: [.12, .05, -.225], rot: [Math.PI / 2, 0, 0], seg: 8, color: 0xf2f0e0 }); for (const r of [.78, -.78]) g.box({ size: [.11, .018, .014], at: [.12, .05, -.246], rot: [0, 0, r], color: 0xb0263a });                                                    // one button
        for (const s of [-1, 1]) g.box({ size: [.1, .13, .05], at: [s * .24, .2, .02], rot: [0, 0, -s * .5], tex: 'brute_hide', uvm: .3, taper: [.4, .6] }); for (let i = 0; i < 6; i++) g.box({ size: [.05, .062, .03], at: [(i - 2.5) * .062, -.075, -.21 - (i > 0 && i < 5 ? .02 : 0)], color: i % 3 === 1 ? 0xffc848 : 0xfff4d8, taper: [1.1, 1] });
      });
      this.jawJ = R.part(head, [0, -.08, .02], (g) => { pebble(g, [.23, .1, .21], [0, -.05, -.06], HIDE, { R: 6, S: 8, e: .8 }); g.box({ size: [.36, .02, .24], at: [0, .035, -.1], color: 0x5a1430 }); for (let i = 0; i < 5; i++) g.box({ size: [.052, .075, .03], at: [(i - 2) * .068, .06, -.235], color: i === 3 ? 0xffc848 : 0xfff4d8, taper: [.8, .8] }); });
      this.stars = [0, 1, 2, 3].map(() => R.part(head, [0, 0, 0], (g) => { for (const r of [0, .78]) g.box({ size: [.09, .09, .02], rot: [0, 0, r], color: 0xffe14a, mat: { glow: 1 } }); }));
      this.feet = [-1, 1].map((s) => R.part(null, [s * .25, 0, 0], (g) => { pebble(g, [.17, .13, .25], [0, .12, -.05], { tex: 'leather', uv: [0, 0, 1, 1], color: 0xa8443a }, { R: 6, S: 8, e: .7 }); g.box({ size: [.33, .05, .5], at: [0, .025, -.05], tex: 'rubber', color: 0x3a3048 }); g.cyl({ r: .13, r2: .17, h: .4, at: [0, .2, .02], base: true, seg: 8, tex: 'brute_hide', uvm: .5 }); g.box({ size: [.2, .03, .02], at: [0, .2, -.27], color: THREAD }); }));
    }
    this.arms = [-1, 1].map((s) => ({ s, up: R.part(null, [0, 0, 0], (g) => { g.at([0, 0, -.31], [-Math.PI / 2, 0, 0], () => g.lathe({ profile: [[.2, -.36], [.23, -.18], [.17, .08], [.13, .33]], seg: 8, tex: 'brute_hide', uvm: .6 })); if (!first) g.box({ size: [.2, .02, .2], at: [0, .2, -.16], ...PATCH }); }),
      fore: R.part(null, [0, 0, 0], (g) => { for (let i = 0; i < 6; i++) g.at([0, 0, -.05 - i * .105], [-Math.PI / 2, 0, 0], () => g.lathe({ profile: [[.1, -.05], [.145, 0], [.1, .05]], seg: 8, tex: 'rubber', color: i % 2 ? 0x4a3f6a : 0x5e5088 })); }), fist: R.part(null, [0, 0, 0], (g) => fist(g, s)), at: v3() }));
    R.bake(); this.object.add(R.object); if (first) for (const m of R.object.children) m.frustumCulled = false;
  }
  dispose() { this.rig.dispose(); this.object.removeFromParent(); }
  /** pose = { head, quat, vel, hands }, act = { charge: 0..1, stun: 0..1, jaw } */
  update(pose, dt, act = {}) {
    this.t += dt; const e = E.setFromQuaternion(pose.quat, 'YXZ'), yaw = e.y, pitch = clamp(e.x, -.7, .7), O = this.object.position.copy(pose.head); O.y -= BRUTE_EYE; const sp = Math.hypot(pose.vel?.x ?? 0, pose.vel?.z ?? 0); this.sp += (sp - this.sp) * Math.min(1, dt * 8);
    const old = this.step; this.step += this.sp * dt / 1.5; const beat = Math.floor(this.step * 2) !== Math.floor(old * 2) && this.sp > .7; this.stepped = beat; const run = clamp(this.sp / 5, 0, 1.4), ch = act.charge ?? 0, st = act.stun ?? 0; this.lean += (run * .16 + ch * .42 - st * .2 - this.lean) * Math.min(1, dt * 7); const a = this.step * TAU, breath = Math.sin(this.t * 1.7) * .012;
    const B = this.body; B.position.set(0, .62 + Math.abs(Math.sin(a)) * .06 * run + breath, 0); B.rotation.set(-this.lean, yaw, Math.sin(a) * .05 * run + st * Math.sin(this.t * 5) * .1);
    if (!this.first) {
      this.torso.scale.set(1 + breath, 1 - breath * .6, 1 + breath * 1.5); this.key.rotation.z += dt * (1.2 + this.sp * 1.1 + ch * 9); this.head.rotation.set(pitch * .6 + this.lean * .8 + st * .4, st * Math.sin(this.t * 6) * .5 + Math.sin(this.t * .7) * .06, st * Math.sin(this.t * 4.3) * .4);
      const j = Math.max(act.jaw ?? 0, ch * .8, st * .45, .1 + Math.max(0, Math.sin(this.t * 1.7)) * .08); this.jaw += (j - this.jaw) * Math.min(1, dt * 12); this.jawJ.rotation.x = -this.jaw * .75;
      this.stars.forEach((s, i) => { s.visible = st > .1; const q = this.t * 5 + i * TAU / 4; s.position.set(Math.sin(q) * .34, .38 + Math.sin(q * 2) * .03, Math.cos(q) * .34); s.rotation.y = q * 2; });
      this.feet.forEach((f, i) => { const q = a + i * Math.PI, z = Math.cos(q) * .36 * Math.min(1, run * 1.3), y = Math.max(0, -Math.sin(q)) * .24 * Math.min(1, run * 1.4), dir = sp > .3 ? Math.atan2(-pose.vel.x, -pose.vel.z) : yaw, X = (i ? .27 : -.27); f.position.set(X * Math.cos(yaw) - z * Math.sin(dir), y, -X * Math.sin(yaw) - z * Math.cos(dir)); f.rotation.set(y * -1.4, yaw, 0); });
    }
    this.arms.forEach((A, i) => {
      const h = pose.hands[i], to = A.at.copy((this.first && h.view) || h.pos).sub(O), s = A.s, sh = this.first ? S1.set(s * .46, BRUTE_EYE - .34, .12).applyAxisAngle(UP, yaw) : S1.set(s * .66, .74, .06).applyQuaternion(B.quaternion).add(B.position);
      const d = D.subVectors(to, sh), L = clamp(d.length(), .2, 1.9), U = .62, F = .64, l = Math.min(L, (U + F) * .985), c = clamp((U * U + l * l - F * F) / (2 * U * l), -1, 1), k = Math.acos(c); d.normalize(); const out = N.set(s * .8, .25, .55).applyAxisAngle(UP, yaw); out.addScaledVector(d, -out.dot(d)).normalize();
      const str = L > l ? L / l : 1, el = K.copy(sh).addScaledVector(d, Math.cos(k) * U * str).addScaledVector(out, Math.sin(k) * U); this.aim(A.up, sh, el, .62); this.aim(A.fore, el, to, .64); A.fist.position.copy(to); A.fist.quaternion.copy((this.first && h.viewQuat) || h.quat);
    }); this.rig.pose();
  }
  aim(o, a, b, len) { const d = Q3.subVectors(b, a), l = d.length() || .01; o.position.copy(a); o.quaternion.setFromUnitVectors(FWD, d.divideScalar(l)); o.scale.set(1, 1, l / len); }
  /** Where its mouth is, for its sounds. */
  get mouth() { return M.copy(this.object.position).setY(this.object.position.y + 1.4); }
}
const E = new THREE.Euler(), UP = v3(0, 1, 0), S1 = v3(), D = v3(), N = v3(), K = v3(), Q3 = v3(), M = v3();

// ------------------------------------------------------------ the takedown, as one curve everybody plays by themselves
export const SLAM = 1.15, DOWN = 2.3;
/** Where the caught monkey is at t seconds, in front of the Brute: { p: [x, y, z] from its feet (-Z ahead), pitch, flat } */
export function takedown(t) {
  if (t < .22) { const k = t / .22; return { p: [0, lerp(.6, .75, k), lerp(-1.25, -1, k)], pitch: 0, k: 0 }; }
  if (t < .6) { const k = smooth(.22, .6, t); return { p: [0, lerp(.75, 2.25, k), lerp(-1, -.55, k)], pitch: k * .9, k: 1 }; }
  if (t < .98) { const q = Math.sin(t * 60) * .05; return { p: [q, 2.28 + q * .5, -.5 + smooth(.6, .98, t) * .4], pitch: .9 + q * 3, k: 1 }; }
  if (t < SLAM) { const k = ((t - .98) / (SLAM - .98)) ** 1.6; return { p: [0, lerp(2.28, .1, k), lerp(-.1, -1.3, k)], pitch: 1.5, k: 1 }; }
  return { p: [0, .06, -1.3], pitch: 1.5, k: t < 1.7 ? 1 : 1 - smooth(1.7, 2.2, t), flat: true };
}
/** A pose for the hands while they hold what takedown(t) says. Writes into `out` ({ hands: [{pos, quat}] }). */
export function takedownHands(t, feet, yaw, hands) { const D0 = takedown(t); hands.forEach((h, i) => { const s = i ? 1 : -1, sq = t >= SLAM && t < 1.7 ? .5 : 1; T1.set(D0.p[0] + s * .3 * sq, D0.p[1] + (D0.flat ? .16 + smooth(1.7, 2.2, t) * .75 : .02), D0.p[2]).applyAxisAngle(UP, yaw).add(feet); T2.set(s * .55, .9, -.5).applyAxisAngle(UP, yaw).add(feet); h.pos.copy(T2).lerp(T1, t < .22 ? t / .22 : Math.max(.15, D0.k)); (h.view ??= v3()).copy(h.pos); h.quat.setFromEuler(E.set(t < SLAM && t > .6 ? .9 : -.5, yaw + s * .6, 0, 'YXZ')); (h.viewQuat ??= new THREE.Quaternion()).copy(h.quat); }); return D0; }
const T1 = v3(), T2 = v3();
