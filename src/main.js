// Boot: build the systems, hang them on G, run the frame in a fixed order.
import * as THREE from 'three';
import { G } from './core/g.js';
import { Engine } from './core/engine.js';
import { Input } from './core/input.js';
import { Physics } from './physics/physics.js';
import { Lights, U } from './render/psx.js';
import { Player } from './player/locomotion.js';
import { Interact } from './interact/interact.js';
import { loadLevel, LEVELS } from './levels/index.js';
import { installDebug } from './core/debug.js';
import './render/paint/index.js';
import { loadFonts } from './render/fonts.js';
import * as items from './items/index.js';

const q = new URLSearchParams(location.search);
async function boot() {
  [G.physics] = await Promise.all([Physics.load(), loadFonts()]); const canvas = document.getElementById('view'); G.engine = new Engine(canvas); G.input = new Input(canvas); G.lights = new Lights(); G.THREE = THREE; G.items = items;
  G.player = new Player(G.camera); G.scene.add(G.player.rig); G.interact = new Interact(); G.loadLevel = loadLevel;
  G.engine.manual = q.has('manual');
  // optional systems: each module exports install(G) and may add G.<name> plus an update(dt)
  for (const [name, load] of SYSTEMS) { if (name === 'net' && window.LOST_SOLO) continue; try { const m = await load(); const s = await m.install?.(G); if (s) { G[name] = s; if (s.update) G.systems.push(s); } } catch (e) { console.error(`system ${name} failed to start`, e); } }
  /** A blow stops the world for a blink. Alone and on a screen only: it would make a headset sick and a lobby disagree. */
  G.punch = (s) => { if (!G.xr && !G.net?.online) G.held = Math.max(G.held ?? 0, s); };
  G.engine.start((dt) => {
    if (G.held > 0) { G.held -= dt; dt *= .06; }
    if (G.level && G.playing && G.paused) { G.player.update(dt); G.interact.update(dt); } else if (G.level && G.playing) { G.player.update(dt); G.physics.step(dt); G.interact.update(dt); G.level.update(G.time, dt); }
    for (const s of G.systems) s.update(dt);
    G.scene.updateMatrixWorld(); G.lights.update(G.player.head, G.time); G.engine.clearTo(U.uFogCol.value, G.level?.env.sky ? 1 : .22);
  });
  installDebug(q); if (q.has('level') || !G.menu) await loadLevel(LEVELS[q.get('level')] ? q.get('level') : 'lobby', { seed: +(q.get('seed') ?? 1) }); window.LOST_READY = true;
}
G.systems = [];
/** Everyone in the place, local player first: { id, local, head, quat, hands:[{pos,quat,grip}], vel, name }. */
G.players = () => [{ id: G.net?.id ?? 'me', local: true, head: G.player.head, quat: G.player.headQuat, hands: G.player.hands, vel: G.player.realVel ?? G.player.vel, name: G.save?.data?.name ?? 'You' }, ...G.others().map(([, p]) => p)];
/** Everybody else in this place as [id, player]: people on the line, and in practice the bots. */
G.others = () => [...(G.net?.peers ? [...G.net.peers].filter(([, p]) => p.head && p.level === G.levelId) : []), ...(G.game?.bots ?? []).map((b) => [b.id, b])];
/** Something was loud at pos (0..1). Creatures listen for this. */
G.noise = (pos, loud = .5, by = null) => G.events.emit('noise', { pos: pos.clone?.() ?? new THREE.Vector3(...pos), loud, by });
const SYSTEMS = [
  ['audio', () => import('./audio/audio.js')], ['save', () => import('./game/save.js')], ['avatars', () => import('./player/avatar.js')], ['net', () => import('./net/net.js')],
  ['game', () => import('./round/round.js')], ['ui', () => import('./ui/ui.js')], ['vrmenu', () => import('./ui/vrmenu.js')], ['menu', () => import('./ui/menu.js')],
];
boot().catch((e) => { console.error(e); window.LOST_ERROR = String(e?.stack ?? e); document.getElementById('ui').innerHTML = '<p style="padding:2rem;max-width:40rem">Climbonkey could not start. Your browser may be missing WebGL 2 or WebAssembly.</p>'; });
