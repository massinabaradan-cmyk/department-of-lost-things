// The Troop (id 'brute'): everybody who did not get out of the Glove Works, in one skin. Six faces that do not agree, arms plaited from arms,
// and it walks on its knuckles because it is far too heavy for legs.
// It takes the same pose as a monkey ({ head, quat, vel, hands }), so the network, the bots and a player drive it alike.
import * as THREE from 'three';
import { G } from '../core/g.js';
import { Rig, clamp, lerp } from '../creatures/rig.js';
import { pebble, sausage } from '../player/sculpt.js';
import { gib } from '../render/gore.js';
import * as F from './flesh.js';
import { twist } from './paul.js';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), FWD = v3(0, 0, -1), TAU = Math.PI * 2;
export const BRUTE_EYE = 1.24;
const COATS = [0xffffff, 0xd08a70, 0x8aa0b8, 0xb8a060, 0x9a7aa8, 0x7a9a78], fur = (i) => ({ ...F.FUR, color: COATS[i % 6] });
export class Brute {
  constructor({ first = false } = {}) {
    this.first = first; this.object = new THREE.Group(); const R = this.rig = new Rig(); this.t = Math.random() * 9; this.step = 0; this.jaw = .15; this.lean = 0; this.stunned = 0; this.was = v3(); this.fresh = true; this.sp = 0;
    const body = this.body = R.part(null, [0, .62, 0]); if (!first) {
      this.torso = R.part(body, [0, 0, 0], (g) => { // lumps that were backs, bellies and shoulders, with the seams still wet
        const L = [[.42, .4, .4, 0, .2, .06], [.4, .36, .42, -.36, .72, .1], [.42, .38, .42, .36, .74, .12], [.44, .36, .4, 0, .92, .2], [.3, .3, .3, -.3, .3, .3], [.32, .32, .3, .3, .34, .28], [.3, .26, .28, .02, .56, -.2]]; L.forEach(([a, b, c, x, y, z], i) => pebble(g, [a, b, c], [x, y, z], fur(i), { R: 8, S: 12, e: .92 }));
        for (const [x0, y0, z0, x1, y1, z1] of [[-.02, .5, -.4, -.05, 1.1, -.12], [-.3, .52, -.3, .3, .5, -.32], [.04, 1.2, 0, .02, 1.1, .5]]) { g.tube({ path: [[x0, y0, z0], [(x0 + x1) / 2 + .04, (y0 + y1) / 2, (z0 + z1) / 2 - .04], [x1, y1, z1]], r: .035, seg: 6, color: 0x6a1a1c }); for (let i = 0; i < 6; i++) { const k = i / 5; g.box({ size: [.13, .012, .012], at: [lerp(x0, x1, k), lerp(y0, y1, k), lerp(z0, z1, k) - .05], rot: [0, 0, i % 2 ? .5 : -.4], color: 0x1c1210 }); } }
        for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1; g.at([s * (.2 + i * .05), .95 - i * .12, .38 + i * .02], [-.9 + i * .2, s * (2.4 - i * .2), 0], () => { F.limb(g, .3, .045); g.at([0, 0, -.32], [-.3, 0, 0], () => F.hand(g, s, .8, .55)); }); } gib(g, 'ribcage', [-.34, .34, -.14], .34, { rot: [.2, .9, .3] }); gib(g, 'organ', [.2, .12, -.32], .22);
        for (const s of [-1, 1]) g.tube({ path: [[s * .1, 0, .3], [s * .3, -.2, .5], [s * .5, -.35, .75], [s * .45, -.3, 1]], r: .035, seg: 5, tex: 'eld_fur' });
      });
      this.key = R.part(body, [0, 0, 0]); // the other faces: each looks round by itself
      this.faces = [[-.5, .92, -.2, .7, 1], [.55, .66, -.22, -.8, .9], [-.16, .34, -.42, .15, .95], [.3, 1.16, .02, -.4, .8], [-.62, .5, .2, 1.7, .8], [.2, .2, -.36, -.2, .7]].map(([x, y, z, ry, k], i) => { const J = R.part(body, [x, y, z], (g) => F.face(g, k, COATS[(i + 1) % 6])); J.rotation.order = 'YXZ'; J.ry = ry; return J; });
      const head = this.head = R.part(body, [0, .86, -.42], (g) => { F.skull(g, 1, 1.05); F.eye(g, [0, .34, -.25], .06, 1, [0, -.1]); });
      this.jawJ = R.part(head, [0, 0, .06], (g) => g.at([0, 0, -.06], [0, 0, 0], () => F.jaw(g, 1, 1.05)));
      this.stars = [0, 1, 2, 3].map(() => R.part(head, [0, 0, 0], (g) => { for (const r of [0, .78]) g.box({ size: [.09, .09, .02], rot: [0, 0, r], color: 0xffe14a, mat: { glow: 1 } }); }));
      this.feet = [-1, 1].map((s) => R.part(null, [s * .25, 0, 0], (g) => { g.at([0, .07, .06], [-.1, 0, 0], () => F.hand(g, s, 1.7, .7)); g.at([0, .1, .05], [-Math.PI / 2, 0, 0], () => sausage(g, [[-.42, .13], [-.2, .16], [0, .09]], fur(s + 2), 9)); }));
    }
    // two arms, each plaited from three: the hands that were left over hold on to the wrist
    const plait = (g, len, r, n) => { for (let k = 0; k < 3; k++) { const P = Array.from({ length: 7 }, (_, i) => { const t = i / 6, a = k * TAU / 3 + t * n; return [Math.cos(a) * r * .55, Math.sin(a) * r * .55, .04 - t * (len + .06)]; }); g.tube({ path: P, r: r * .62, seg: 7, tex: 'eld_fur', color: COATS[k + 1] }); } };
    this.arms = [-1, 1].map((s) => ({ s, up: R.part(null, [0, 0, 0], (g) => { plait(g, .62, .17, 2.4); if (!first) pebble(g, [.24, .22, .26], [0, 0, 0], fur(s + 1), { R: 7, S: 10 }); }), fore: R.part(null, [0, 0, 0], (g) => { plait(g, .62, .15, 3.4); pebble(g, [.15, .15, .15], [0, 0, 0], fur(3), { R: 6, S: 8 }); for (let i = 0; i < 2; i++) g.at([(i ? .1 : -.1), .05, -.3], [-.2, i ? .3 : -.3, i * 2], () => F.hand(g, s, .7, .5)); }), fist: R.part(null, [0, 0, 0], (g) => { F.hand(g, s, 2.3, .85); F.eye(g, [0, .1, -.06], .045, 1); }), at: v3() }));
    R.bake(); this.object.add(R.object); if (first) for (const m of R.object.children) m.frustumCulled = false;
  }
  dispose() { this.rig.dispose(); this.object.removeFromParent(); }
  /** pose = { head, quat, vel, hands }, act = { charge: 0..1, stun: 0..1, jaw } */
  update(pose, dt, act = {}) {
    this.t += dt; const e = E.setFromQuaternion(pose.quat, 'YXZ'), yaw = e.y, pitch = clamp(e.x, -.7, .7), O = this.object.position.copy(pose.head); O.y -= BRUTE_EYE; const sp = Math.hypot(pose.vel?.x ?? 0, pose.vel?.z ?? 0); this.sp += (sp - this.sp) * Math.min(1, dt * 8);
    const old = this.step; this.step += this.sp * dt / 1.5; const beat = Math.floor(this.step * 2) !== Math.floor(old * 2) && this.sp > .7; this.stepped = beat; const run = clamp(this.sp / 5, 0, 1.4), ch = act.charge ?? 0, st = act.stun ?? 0; const hs = pose.hands, mid = -((hs[0].pos.x + hs[1].pos.x) / 2 - pose.head.x) * Math.sin(yaw) - ((hs[0].pos.z + hs[1].pos.z) / 2 - pose.head.z) * Math.cos(yaw), rear = clamp((Math.min(hs[0].pos.y, hs[1].pos.y) - O.y - .55) * 1.4, 0, .42); // both fists up: it rears
    this.lean += (run * .16 + ch * .42 - st * .2 - rear + clamp((mid - .45) * .55, -.22, .3) * Math.min(1, run * 1.5) - this.lean) * Math.min(1, dt * 7); const a = this.step * TAU, breath = Math.sin(this.t * 1.7) * .012;
    const turned = twist(pose, O, yaw, this, dt), H2 = pose.hands, low = clamp((H2[1].pos.y - H2[0].pos.y) * .22, -.3, .3); this.roll = (this.roll ?? 0) + (low - (this.roll ?? 0)) * Math.min(1, dt * 10);
    // every step lands: the weight sinks, and what grows on it goes on for a moment
    if (beat) this.jv = (this.jv ?? 0) - 1.5 * Math.min(1.2, run); this.jv = (this.jv ?? 0) * Math.exp(-7 * dt) - (this.jig ?? 0) * 420 * dt; this.jig = clamp((this.jig ?? 0) + this.jv * dt, -.12, .12); const jig = this.jig;
    const B = this.body; B.position.set(0, .62 + Math.abs(Math.sin(a)) * .09 * run + breath + rear * .3 + jig * .6, 0); B.rotation.set(-this.lean + jig * 1.2, yaw + turned, this.roll + Math.sin(a) * .05 * run + st * Math.sin(this.t * 5) * .1);
    if (!this.first) {
      this.torso.scale.set(1 + breath - jig * .5, 1 - breath * .6 + jig, 1 + breath * 1.5 - jig * .4); this.faces.forEach((J, i) => { const q = this.t * (.5 + i * .13) + i * 2; J.rotation.set(Math.sin(q * 1.3) * .22 - ch * .3, J.ry + Math.sin(q) * .4 + (Math.sin(q * 3.1) > .96 ? .3 : 0), Math.sin(q * .7) * .3); const b2 = 1 + Math.sin(this.t * 3 + i * 1.9) * .03 + ch * .08; J.scale.set(b2, b2 * (1 + jig * 1.6), b2); J.rotation.x -= jig * (2 + i % 3); }); this.head.rotation.set(pitch * .6 + this.lean * .8 - jig * 1.5 + st * .4, -turned * .85 + st * Math.sin(this.t * 6) * .5 + Math.sin(this.t * .7) * .06, st * Math.sin(this.t * 4.3) * .4);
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
