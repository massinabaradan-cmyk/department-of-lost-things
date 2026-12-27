// Hides of the monsters.
import { paint } from '../textures.js';
const wrap = (a, n) => ((a % n) + n) % n;
paint('brute_hide', 64, (P) => { // long worn plush, combed downwards, bald where it rubs
  const n = P.cloud(9, 16, 2), w = P.cloud(30, 30), t = Array.from({ length: 64 }, () => P.r.range(0, 9)); P.ramp([0x2a1440, 0x4a2168, 0x74348e, 0x9c4eb0, 0xc87cc8], (x, y) => { const k = wrap(y + t[x], 9) / 9; return .3 + k * .34 + n(x, y) * .16 + w(x, y) * .14 + (x % 3 === 0 ? -.12 : 0); }, { dither: .5 });
  P.glaze(0xd9a08a, (x, y) => (w(x + 20, y + 9) - .5) * 1.6, { cover: true });
});
paint('brute_patch', 32, (P) => { P.fill(0xe0a020); P.each((p, x, y) => { const a = wrap(x, 8) < 3, b = wrap(y, 8) < 3; if (a && b) { p[0] = 150; p[1] = 34; p[2] = 40; } else if (a || b) { p[0] = 214; p[1] = 92; p[2] = 40; } }); P.noise(10); for (let i = 2; i < 32; i += 6) P.rect(i, 1, 3, 1, 0xfff1cc).rect(i, 30, 3, 1, 0xfff1cc).rect(1, i, 1, 3, 0xfff1cc).rect(30, i, 1, 3, 0xfff1cc); });
paint('brute_glove', 64, (P) => { const n = P.cloud(20, 20, 2), c = P.cells(7, 6, .9); P.ramp([0x8a4a10, 0xc67a18, 0xf0aa22, 0xffd04a, 0xffe88a], (x, y) => .58 + n(x, y) * .2 - (c(x, y).e < .6 ? .14 : 0), { dither: .5 }); P.glaze(0x5a2a30, (x, y) => (n(x + 30, y + 12) - .35) * 1.1, { steps: 3 }); });
