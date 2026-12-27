// window.LOST: drive the game from tests or the console. Works with ?manual (no automatic frames).
import * as THREE from 'three';
import { G } from './g.js';
export function installDebug(q) {
  const L = window.LOST = {
    G, THREE,
    /** advance n frames of dt seconds; draws only the last one */
    step(n = 1, dt = 1 / 60, each = null) { for (let i = 0; i < n; i++) { each?.(i); G.engine.frame(dt, null, i === n - 1); } return L.where(); },
    where() { const p = G.player; return { head: p.head.toArray().map((x) => +x.toFixed(3)), vel: p.vel.toArray().map((x) => +x.toFixed(2)), grounded: p.grounded, yaw: +p.yaw.toFixed(2) }; },
    /** put the camera anywhere, free of the body */
    look(pos, yaw = 0, pitch = 0) { const p = G.player; p.frozen = true; p.head.set(...pos); p.origin.copy(p.head); p.vel.set(0, 0, 0); p.yaw = yaw; p.pitch = pitch; const u = p.update; p.update = () => { p.syncRig(); }; G.level?.snapMood(); G.engine.frame(1 / 60); p.update = u; return L.where(); },
    /** camera stays put for `n` frames while the world runs */
    watch(pos, yaw, pitch, n = 1, dt = 1 / 60) { const p = G.player, u = p.update; p.head.set(...pos); p.origin.copy(p.head); p.yaw = yaw; p.pitch = pitch; p.update = () => p.syncRig(); G.level?.snapMood(); for (let i = 0; i < n; i++) G.engine.frame(dt, null, i === n - 1); p.update = u; },
    key(code, on = true) { on ? (G.input.keys.add(code), G.input.pressed.add(code)) : G.input.keys.delete(code); },
    mouse(o) { Object.assign(G.input.mouse, o); }, lock() { G.input.locked = true; },
    load: (id, o) => G.loadLevel(id, o), png: () => { G.engine.renderer.render(G.scene, G.camera); return document.getElementById('view').toDataURL('image/png'); },
    stats() { const i = G.engine.renderer.info; return { calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures, level: G.level?.stats, items: G.interact.items.size, mechs: G.interact.mechs.size }; },
    /** simulate a model on a turntable: LOST.model(g => ..., { dist, yaw, pitch }) */
  };
  if (q.has('debug')) setInterval(() => console.log(JSON.stringify(L.stats()), G.engine.frameMs.toFixed(1)), 2000);
}
