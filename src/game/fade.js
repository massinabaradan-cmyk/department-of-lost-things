// A full-view fade that works on a flat screen and in a headset alike: a small dark box worn round the camera.
import * as THREE from 'three';
import { G } from '../core/g.js';
import { mat } from '../render/psx.js';
/** Red on the eyes: rises at once, clears slowly. It sits a metre off, still, so that a headset can rest on it. */
export class Red {
  constructor() { this.v = 0; this.t = 99; }
  hit() {
    if (!this.mesh) { const g = new THREE.PlaneGeometry(2, 2); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3)); const m = this.mesh = new THREE.Mesh(g, mat('gore_view', { unlit: true, fog: 0, alpha: .99, cut: .3, unique: true, blend: true, tint: 0xb08a90 })); m.material.depthTest = false; m.renderOrder = 10000; m.frustumCulled = false; m.position.z = -1; G.camera.add(m); }
    const c = G.camera, h = G.xr ? 1.15 : Math.tan((c.fov ?? 78) * Math.PI / 360) * 1.04; this.mesh.scale.set(G.xr ? 1.35 : h * (c.aspect || 1.6), h, 1); this.t = 0;
  }
  /** Up in four frames, there through the dark, gone a good while after waking. */
  update(dt) { if (!this.mesh) return; this.t += dt; const v = this.t < .07 ? this.t / .07 : this.t < 1.3 ? 1 : Math.max(0, 1 - (this.t - 1.3) / 2.2); this.mesh.visible = v > .01; this.mesh.material.uniforms.uAlpha.value = Math.min(.99, v * 1.4); }
}
export class Fade {
  constructor() { this.v = 0; this.goal = 0; this.rate = 4; }
  build() { const m = this.mesh = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .5), mat('white', { unlit: true, fog: 0, alpha: .5, double: true, tint: 0x1e1b2e, unique: true })); const g = m.geometry; g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); m.material.depthTest = false; m.renderOrder = 9999; m.frustumCulled = false; m.visible = false; G.camera.add(m); }
  /** Darken (1) or clear (0) over some seconds. then() runs when it gets there. */
  to(goal, seconds = .25, then = null) { if (!this.mesh) this.build(); this.goal = goal; this.rate = 1 / Math.max(.01, seconds); this.then = then; }
  update(dt) {
    if (!this.mesh) return; const d = this.goal - this.v; this.v = Math.abs(d) <= this.rate * dt ? this.goal : this.v + Math.sign(d) * this.rate * dt; this.mesh.visible = this.v > .004; this.mesh.material.uniforms.uAlpha.value = this.v;
    if (this.v === this.goal && this.then) { const f = this.then; this.then = null; f(); }
  }
}
