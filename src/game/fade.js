// A full-view fade that works on a flat screen and in a headset alike: a small dark box worn round the camera.
import * as THREE from 'three';
import { G } from '../core/g.js';
import { mat } from '../render/psx.js';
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
