// Item definitions and spawning. Data lives in items/defs/*.js; see docs/ARCHITECTURE.md.
import * as THREE from 'three';
import { G } from '../core/g.js';
import { Geo } from '../render/geo.js';
export const ITEMS = new Map();
export function define(id, def) { ITEMS.set(id, { id, name: id, mass: 1, surface: 'plastic', ...def }); }
/** Make one. pos is world space. o: { id, yaw, quat, data } */
export function spawnItem(defId, pos, o = {}) {
  const d = ITEMS.get(defId); if (!d) { console.warn('unknown item', defId); return null; } const g = new Geo(); d.build(g); const object = g.build(d.mat ?? {});
  const quat = o.quat ?? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.yaw ?? 0); const it = G.interact.addItem({ ...o, defId, def: d, object, shapes: d.shapes, mass: d.mass, surface: d.surface, friction: d.friction, bounce: d.bounce, damp: d.damp, spin: d.spin, pos, quat, use: d.use, tick: d.tick, onGrab: d.onGrab, onRelease: d.onRelease, onRemove: d.onRemove, data: o.data ?? {} });
  it.home = new THREE.Vector3().copy(pos); d.init?.(it); return it;
}
/** Spawn at runtime for everybody in the lobby (not needed for things every client builds from the seed). */
let shared = 0;
export function shareItem(defId, pos, o = {}) { const it = spawnItem(defId, pos, { ...o, id: o.id ?? `${G.net?.id ?? 'me'}#${++shared}` }); if (it) G.net?.announceItem?.(it); return it; }
/** Remove for everybody. */
export function unshareItem(it) { G.net?.announceRemove?.(it); G.interact.removeItem(it); }
define('crate_small', { name: 'Small Crate', mass: 4, surface: 'wood', shapes: [{ box: [.36, .36, .36] }], build: (g) => g.box({ size: [.36, .36, .36], tex: 'crate', uv: 'fit' }) });
define('toaster', { name: 'Toaster', mass: 1.4, surface: 'metal', shapes: [{ box: [.3, .2, .18] }], build: (g) => { g.box({ size: [.3, .2, .18], tex: 'metal', color: 0xf2a7b5, taper: [.9, .8] }); g.box({ size: [.22, .02, .03], at: [0, .1, .03], color: 0x1e1b2e }); g.box({ size: [.22, .02, .03], at: [0, .1, -.03], color: 0x1e1b2e }); g.box({ size: [.03, .03, .04], at: [.16, .03, 0], color: 0x1e1b2e }); } });
define('ball', { name: 'Ball', mass: .4, bounce: .75, shapes: [{ ball: .14 }], build: (g) => { g.ball({ r: .14, seg: 18, rings: 12, color: 0xd1373f }); } });
define('anvil', { name: 'Anvil', mass: 48, surface: 'metal', shapes: [{ box: [.6, .35, .3] }], build: (g) => { g.box({ size: [.6, .14, .26], at: [0, .1, 0], tex: 'metal', color: 0x5b4b8a }); g.box({ size: [.4, .22, .26], at: [0, -.07, 0], tex: 'metal', color: 0x5b4b8a, taper: [.7, .8] }); } });
G.events.on('level:populate', (L) => { for (const s of L.items) spawnItem(s.defId, s.pos, { yaw: s.yaw, id: `${L.id}:item${L.items.indexOf(s)}`, data: { ...(s.data ?? {}) } }); });
