// What hangs in the air: soft light round lamps, dust drifting through it, ground mist, and wet red things with a shine on them.
import * as THREE from 'three';
import { G } from '../core/g.js';
import { Geo } from './geo.js';
import { mat } from './psx.js';
const M = new THREE.Matrix4(), S = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), NONE = new THREE.Matrix4().makeScale(0, 0, 0);
const plate = (n, color, o) => { const g = new Geo(); g.quad([-.5, -.5, 0], [.5, -.5, 0], [.5, .5, 0], [-.5, .5, 0], { tex: 'glow', uv: [0, 0, 1, 1], color }); const src = g.build({ unlit: true, double: true, ...o }).children[0], m = new THREE.InstancedMesh(src.geometry, src.material, n); m.frustumCulled = false; m.renderOrder = 5; return m; };
const wrap = (x, r) => x - Math.round(x / r) * r;

/** Glows for every lamp in L.halos ({ pos, color, size, lamp }). They fade when you come close, so that they never fill the view. */
export function halos(L) {
  const by = new Map(); for (const h of L.halos) { if (!by.has(h.color)) by.set(h.color, []); by.get(h.color).push(h); }
  for (const [color, list] of by) { const m = plate(list.length, color, { add: true, fog: 0, alpha: .55 }); L.group.add(m); L.tick(() => { const eye = G.player.head; Q.copy(G.camera.quaternion); if (G.xr) Q.copy(G.player.headQuat); list.forEach((h, i) => { const d = h.pos.distanceTo(eye), k = (h.lamp && !h.lamp.on ? 0 : h.lamp?.level ?? 1) * Math.min(1, d / 2.5); m.setMatrixAt(i, k < .02 || d > 60 ? NONE : M.compose(h.pos, Q, S.setScalar(h.size * (.4 + .6 * k)))); }); m.instanceMatrix.needsUpdate = true; }); }
}
/** Specks of dust in a box that travels with you. */
export function dust(L, { n = 110, color = 0x6a645a, size = .022, box = 9 } = {}) {
  const m = plate(n, color, { add: true, fog: 1 }), at = Array.from({ length: n }, () => [Math.random() * box, Math.random() * box, Math.random() * box, Math.random() * 6.28, .5 + Math.random()]); L.group.add(m);
  L.tick((t) => { const e = G.player.head; Q.copy(G.xr ? G.player.headQuat : G.camera.quaternion); at.forEach(([x, y, z, a, k], i) => { P.set(x + Math.sin(t * .11 * k + a) * .8 + t * .03, y - t * .025 * k, z + Math.cos(t * .09 * k + a) * .8).sub(e); P.set(wrap(P.x, box), wrap(P.y, box * .6), wrap(P.z, box)); const d = P.length(); m.setMatrixAt(i, M.compose(P.add(e), Q, S.setScalar(size * k * Math.min(1, d / 1.2) * (.6 + .4 * Math.sin(t * k + a))))); }); m.instanceMatrix.needsUpdate = true; });
}
/** Banks of mist that lie on the ground outside and roll past. */
export function mist(L, { n = 26, color = 0x38424c, y = .5, box = 44, inside = () => true } = {}) {
  const m = plate(n, color, { add: true, fog: .4, alpha: .34 }), at = Array.from({ length: n }, () => [Math.random() * box, Math.random() * box, 7 + Math.random() * 8, Math.random() * 6.28]); L.group.add(m);
  L.tick((t) => { const e = G.player.head; at.forEach(([x, z, s, a], i) => { const X = wrap(x + t * .28 - e.x, box), Z = wrap(z + Math.sin(t * .05 + a) * 3 - e.z, box), d = Math.hypot(X, Z), k = Math.min(1, Math.max(0, d - 4) / 7) * Math.min(1, Math.max(0, box / 2 - d) / 6); if (k <= 0 || e.y < 0 || !inside(e.x + X, e.z + Z)) { m.setMatrixAt(i, NONE); return; } Q.setFromAxisAngle(UP, Math.atan2(-X, -Z)); m.setMatrixAt(i, M.compose(P.set(e.x + X, y, e.z + Z), Q, S.set(s * k, 2.4 * k, 1))); }); m.instanceMatrix.needsUpdate = true; });
}
const UP = new THREE.Vector3(0, 1, 0);
