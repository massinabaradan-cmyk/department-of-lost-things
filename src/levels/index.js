// Level registry and loader. Add a place: write levels/<id>.js, then list it here.
import * as THREE from 'three';
import { G } from '../core/g.js';
import { LevelBuilder } from './builder.js';
export const LEVELS = { lobby: () => import('./lobby.js'), plant: () => import('./plant.js'), park: () => import('./park.js') };
let token = 0;
/** Tear down the current place and build another. Every client gets the same result for the same seed. */
export async function loadLevel(id, { seed = 1, spawn = 0 } = {}) {
  const my = ++token; G.events.emit('level:loading', { id }); const def = (await LEVELS[id]()).default; if (my !== token) return null;
  G.playing = false; G.events.emit('level:unload', G.level); unload();
  const L = new LevelBuilder(def, seed); G.level = L; G.levelId = id; G.scene.add(L.group);
  await def.build(L); if (my !== token) return null; await L.finish((p) => G.events.emit('level:progress', p)); if (my !== token) return null;
  G.physics.refresh(); const s = L.spawns[spawn % Math.max(1, L.spawns.length)] ?? { pos: new THREE.Vector3(0, 0, 0), yaw: 0 }; G.player.teleport(s.pos, s.yaw); L.snapMood();
  G.events.emit('level:populate', L); G.playing = true; G.events.emit('level:ready', L); return L;
}
function unload() {
  G.interact?.clear(); G.creatures?.clear?.(); G.lights.clear(); G.audio?.stopLevel?.(); const L = G.level; if (L) { L.def.dispose?.(L); L.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); L.group.removeFromParent(); } G.player.bodiesIn = null; for (const h of G.player.hands) { h.busy = null; h.closed = false; h.reach = null; } G.physics.reset(); G.level = null;
}
