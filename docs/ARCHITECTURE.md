# How it is put together

Everything hangs on one object, `G` (`src/core/g.js`). `src/main.js` starts the engine, the level and the systems in `SYSTEMS`; each system exports `install(G)` and may have `update(dt)`.

| Folder | What |
|---|---|
| `src/round/` | the game: `round.js` (phases, roles, takedowns, spectators, the host's rules), `tasks.js` (the machines), `brute.js` (body), `flesh.js` (monster parts), `rags.js` (ragdolls), `monsters.js` (roster and numbers), `bots.js` (solo practice only) |
| `src/levels/` | `lobby.js`, `plant.js`, and `builder.js`, which turns boxes into one lit, baked place. A level is built the same everywhere from its seed |
| `src/player/` | arm locomotion and desktop movement, the monkey's body and looks |
| `src/interact/` | hands on things: levers, buttons, wheels, sliders, balls |
| `src/net/` | lobbies, host-authoritative sync, voice. See [MULTIPLAYER.md](MULTIPLAYER.md) (written for an earlier version of the game; the transport part still holds) |
| `src/render/`, `src/audio/` | textures, made in code: building materials in `paint/clean.js` (512 px, soft), lamp glow, dust and mist in `air.js`, blood and pieces in `gore.js`; things that move are lit per pixel in `psx.js`, rooms are baked per vertex; sounds: recordings from `assets/sounds/pack.js` (built by `tools/sounds.py`, then `tools/pack.py`), with a recipe in code as fallback |

**A round:** lobby, count (5 s), prep (14 s, the monster is locked in), hunt (7 min, repair enough machines), escape (2.5 min, both breakers, the shutter takes 14 s), results, lobby. `G.game.state` is the whole truth; the host changes it and sends it, everybody else asks with messages (`work`, `hit`, `smash`, `flee`).

**A new machine:** a function in `tasks.js` that calls `task(L, {...})` once and `R().work(id)` for each finished step, `R().oops(pos)` for a loud mistake. Place it in a level.

**A new monster:** an entry in `monsters.js` (sizes, sounds), a body like `brute.js` or `paul.js` listed in `BODY` in `round.js`, its input in `hunt()`, what it does with a body is shared, in `rags.js` (curves over time, picked at random by the host), its bot in `bots.js`.

**A new map:** a file in `src/levels/`, listed in `index.js` and in `PLACES` in `round.js`. Its own words go in `L.words`, doors for Tall Paul in `marks.hatch`. It needs `marks.cage`, spawns, `L.tasks` with two `final` ones, `L.exit`, `L.free(pos)`, `L.gateOpen(id)`, `L.barricades` and paths.

**Tests** (need `playwright-core`, `ws`, `peer` in a folder named by `LOST_DEPS`): `node tests/round.test.mjs`, `vr.test.mjs`, `net.test.mjs [tabs|relay|worker|webrtc|desk]`.
