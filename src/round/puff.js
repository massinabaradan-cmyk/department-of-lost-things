// Bursts of stuffing, splinters and stars. Cheap: one mesh a burst, its little boxes moved by hand.
import * as THREE from 'three';
import { G } from '../core/g.js';
import { Geo } from '../render/geo.js';
import { mat } from '../render/psx.js';
const live = new Set(), R = (a, b) => a + Math.random() * (b - a);
export function puff(pos, { n = 16, colors = [0xffffff], size = .12, speed = 3, glow = 0, star = false } = {}) {
  const g = new Geo(), bits = []; for (let i = 0; i < n; i++) { const s = size * R(.5, 1.2), c = colors[i % colors.length]; for (const r of star ? [0, .78] : [0]) star ? g.box({ size: [s, s, .02], rot: [0, 0, r], color: c, mat: glow ? { glow } : undefined }) : g.ball({ r: s * .55, sy: R(.55, 1), seg: 7, rings: 4, color: c, mat: glow ? { glow } : undefined }); const a = R(0, 6.28), k = R(.3, 1) * speed; bits.push({ p: new THREE.Vector3(), v: new THREE.Vector3(Math.sin(a) * k, R(.3, 1) * speed, Math.cos(a) * k), a: R(0, 6), w: R(-7, 7) }); }
  const K = [...g.b.values()][0], per = K.p.length / 3 / n, base = K.p.slice(), geo = Geo.toBuffer(K), m = new THREE.Mesh(geo, mat('white', glow ? { glow } : {})); m.position.copy(pos); m.frustumCulled = false; (G.level?.group ?? G.scene).add(m); live.add({ m, per, base, bits, t: 0, floor: -Math.max(0, pos.y - (G.physics.ray(pos, { x: 0, y: -1, z: 0 }, 4)?.pos.y ?? pos.y)) + .03 }); return m;
}
export function updatePuffs(dt) {
  for (const f of live) { f.t += dt; const P = f.m.geometry.attributes.position, A = P.array; let o = 0; const k = f.t > 2.2 ? Math.max(0, 1 - (f.t - 2.2) / .8) : 1; for (const b of f.bits) { b.v.y -= 7.5 * dt; b.v.multiplyScalar(1 - 1.7 * dt); b.p.addScaledVector(b.v, dt); if (b.p.y < f.floor) { b.p.y = f.floor; b.v.set(b.v.x * .4, Math.abs(b.v.y) * .25, b.v.z * .4); b.w *= .5; } b.a += b.w * dt; const c = Math.cos(b.a) * k, s = Math.sin(b.a) * k; for (let i = 0; i < f.per; i++, o += 3) { const x = f.base[o], y = f.base[o + 1], z = f.base[o + 2]; A[o] = b.p.x + x * c - y * s; A[o + 1] = b.p.y + x * s + y * c; A[o + 2] = b.p.z + z * k; } } P.needsUpdate = true; if (f.t > 3) { f.m.geometry.dispose(); f.m.removeFromParent(); live.delete(f); } }
}
export function clearPuffs() { for (const f of live) { f.m.geometry.dispose(); f.m.removeFromParent(); } live.clear(); }
