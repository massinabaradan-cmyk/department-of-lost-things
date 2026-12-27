// Pictures of a place:  node tests/shot.mjs <level> out-prefix  x,y,z,yaw,pitch  [x,y,z,yaw,pitch ...]
// yaw 0 looks north (-Z), positive turns left. Env: SEED, RUN=frames to simulate first, SIZE=960x600, LINES=384 (render height)
import { open } from './browser.mjs';
const [level, prefix, ...cams] = process.argv.slice(2), [w, h] = (process.env.SIZE ?? '960x600').split('x').map(Number);
const g = await open({ query: `manual&level=${level}&seed=${process.env.SEED ?? 1}`, width: w, height: h }); if (process.env.LINES) await g.ev((n) => { LOST.G.engine.lines = n; LOST.G.engine.resize(); }, +process.env.LINES);
if (process.env.RUN) await g.ev((n) => LOST.step(n), +process.env.RUN); if (!cams.length) { await g.ev(() => LOST.step(2)); await g.shot(`${prefix}.png`); }
for (const [i, c] of cams.entries()) { const [x, y, z, yaw = 0, pitch = 0] = c.split(',').map(Number); await g.ev(([p, a, b]) => LOST.watch(p, a, b, 2), [[x, y, z], yaw, pitch]); await g.shot(`${prefix}-${i}.png`); }
console.log(JSON.stringify(await g.ev(() => LOST.stats()))); await g.close();
