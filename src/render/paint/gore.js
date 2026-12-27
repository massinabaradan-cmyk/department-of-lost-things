// What is inside. Two sets of paint for one set of drawings: the real thing, or (gore off) black ink and pale stuffing.
import { paint } from '../textures.js';
import { gory } from '../gore.js';
const pick = (real, tame) => gory() ? real : tame;
// blood runs from a clotted violet-black to arterial red, and only its wet edge is bright
const BLOOD = () => pick([0x1c0612, 0x380814, 0x5e0c18, 0x8a121c, 0xb81e22], [0x14101e, 0x1e1a2c, 0x2a2640, 0x383454, 0x4a4668]), WET = () => pick(0xf0665a, 0x9a94c0);
const MEAT = () => pick([0x2a0614, 0x540c1c, 0x86161f, 0xb02c2c, 0xd04e40, 0xe67e64], [0x7a7088, 0x9a90a0, 0xbcb0b4, 0xd6cac4, 0xe8ded2, 0xf6eee0]), FAT = () => pick([0xa86a50, 0xdca878, 0xf4d8a4], [0xc8bcb8, 0xe8ded2, 0xfffaf0]), BONE = () => pick([0x5c3c3c, 0x94705c, 0xc8a882, 0xe8d2a6, 0xf8ecd0], [0x6a5a58, 0x9a7c66, 0xc4a07c, 0xdcc098, 0xf0dcb8]);
const HARD = { dither: .3 }, stain = (P, k = 1, s = 16) => { const n = P.cloud(s, s, 2); return P.glaze(pick(0x7a1a24, 0x4a4668), (x, y) => (n(x, y) - .2) * 1.6 * k, { dither: .4 }); };

// torn muscle and fat: wet lumps, each lit from above left, yellow fat caught in the seams, clots in the deepest ones
paint('gore_flesh', 64, (P) => {
  const c = P.cells(15, 11, .95), n = P.cloud(20, 14, 2), fat = P.cloud(15, 15, 1);
  P.ramp(MEAT(), (x, y) => { const q = c(x + n(x, y) * 3, y); return .5 - (q.x + q.y) * .035 + n(x, y) * .16 - (q.e < 1.2 ? .4 : 0); }, HARD); P.ramp(FAT(), (x, y) => { const q = c(x + n(x, y) * 3, y); return fat(x, y) > .34 && q.e < 2.4 ? .9 - q.e * .3 : null; }, HARD);
  const d = P.cloud(17, 17, 1); P.ramp(BLOOD(), (x, y) => d(x, y) > .66 ? .62 - (d(x, y) - .66) * 1.8 : null, HARD); for (let i = 0; i < 15; i++) { const x = P.r.int(0, 63), y = P.r.int(0, 63); P.rect(x, y, 3, 1, pick(0xffb09a, 0xffffff)); }
});
// bundles of fibre running up the picture, silver sheath between them
paint('gore_muscle', 64, (P) => {
  const bend = P.cloud(30, 40, 1), thread = P.cloud(2.2, 26, 1), w = [11, 9, 13, 8, 12, 11]; const edge = []; let a = 0; for (const k of w) { edge.push([a, k]); a += k; }
  P.ramp(MEAT(), (x, y) => { const X = ((x + bend(x, y) * 3) % 64 + 64) % 64, [s, k] = edge.find(([s, k]) => X >= s && X < s + k) ?? edge[5], u = (X - s) / k; return .18 + .62 * Math.sin(Math.PI * Math.min(1, Math.max(0, u))) - u * .16 + thread(x, y) * .2 - (u < .07 ? .3 : 0); }, HARD);
  P.ramp(FAT(), (x, y) => { const X = ((x + bend(x, y) * 3) % 64 + 64) % 64; return edge.some(([s], i) => i % 2 && Math.abs(X - s - 1) < 1) && thread(y, x) > -.45 ? .55 : null; }, HARD); for (let i = 0; i < 9; i++) P.rect(P.r.int(0, 63), P.r.int(0, 60), 1, 4, pick(0xffb8a0, 0xffffff));
});
paint('gore_bone', 64, (P) => { // long grain, pits, hair cracks, and blood left where nobody could wipe
  const g = P.cloud(5, 34, 2), n = P.cloud(24, 24, 1); P.ramp(BONE(), (x, y) => .72 + g(x, y) * .2 + n(x, y) * .16 - Math.max(0, Math.abs(x - 28) / 32 - .5) * .7, HARD); for (let i = 0; i < 7; i++) { const x = P.r.int(0, 63), y = P.r.int(0, 63); P.rect(x, y, 2, 3, BONE()[1]).rect(x, y + 3, 2, 1, BONE()[4]); }
  P.crack(20, 3, 26, 1.4, BONE()[0], BONE()[4], .05, .5).crack(48, 34, 24, 1.8, BONE()[0], BONE()[4], .05, .5); const s = P.cloud(20, 13, 2); P.ramp(BLOOD(), (x, y) => { const k = s(x, y) - .58; return k > 0 ? .95 - k * 2.4 : null; }, HARD);
});
// one long gut, folded: each row leans over the one below, pinched every few centimetres
paint('gore_guts', 64, (P) => {
  const C = pick([0x3a0a1c, 0x742434, 0xa84a4c, 0xcf7a6c, 0xeaa892, 0xfbd4bc], MEAT()); P.fill(C[0]); const line = (i, x) => i * 16 + 8 + Math.sin(x / 64 * 6.283 * 2 + i * 2.1) * 3.4;
  P.ramp(C, (x, y) => { let v = null; for (let i = -1; i < 5; i++) { const d = (y - line((i + 4) % 4, x) - (i - (i + 4) % 4) * 16) / (8.4 - Math.max(0, Math.cos(x / 64 * 6.283 * 5 + i * 1.7) - .55) * 4.6); if (Math.abs(d) < 1) v = .92 - (d * .5 + .5) * .74 - (Math.abs(d) > .82 ? .16 : 0); } return v; }, HARD);
  for (let i = 0; i < 4; i++) { let x = P.r.int(0, 20); for (let k = 0; k < 30; k++) { x++; if (k % 9 < 6) P.px(x, line(i, x) + 2 + Math.sin(k * .7), pick(0x8a2038, 0x9a90a0)); } for (let k = 0; k < 4; k++) { const q = i * 5 + k * 16; P.rect(q, line(i, q) - 5, 4, 1, pick(0xfff0e0, 0xffffff)); } } stain(P, .8, 22);
});
// sacking with a seam down it; the seam has gone in two places
paint('gore_skin', 64, (P) => {
  const n = P.cloud(18, 18, 2); P.ramp([0x6a5a70, 0x94808a, 0xbca8a0, 0xdcc8b4, 0xf0e2ca], (x, y) => .62 + n(x, y) * .22 + ((x >> 1) + (y >> 1) & 1 ? .07 : -.04), HARD); stain(P, 1);
  const gash = (cx, cy, l, w) => { const e = (y) => w * Math.sqrt(Math.max(0, 1 - ((y - cy) / l) ** 2)) + Math.sin(y * 1.7) * .8; P.glaze(pick(0x8a1420, 0x4a4668), (x, y) => { const q = Math.hypot((x - cx) / (w + 7), (y - cy - 3) / (l + 8)); return (1.05 - q) * 1.6; }, { dither: .4 }); P.ramp(MEAT(), (x, y) => { const d = Math.abs(x - cx - Math.sin(y * .3) * 1.5); return d < e(y) ? .12 + d / w * .62 : null; }, HARD); P.plot((x, y) => { const d = x - cx - Math.sin(y * .3) * 1.5; return Math.abs(y - cy) < l && Math.abs(Math.abs(d) - e(y)) < .8 ? (d < 0 ? 0xf8ecd6 : 0x5a3a48) : null; }); };
  gash(18, 22, 15, 6); gash(47, 46, 11, 4.5); const T = 0x2a2348; for (let y = 1; y < 64; y += 7) { P.line(47, y, 50, y + 2, T).line(50, y + 2, 53, y + 1, T); P.rect(50, y + 3, 1, 3, 0x94808a); } for (const y of [14, 22, 30]) P.line(9, y, 27, y + 2, T);
});
// upper and lower jaw, nothing the same size, gums drawn back
paint('gore_teeth', 64, (P) => {
  const GUM = MEAT(), B = BONE(), n = P.cloud(12, 8, 2); P.fill(BLOOD()[0]); P.ramp(GUM, (x, y) => y < 17 ? .75 - y * .02 + n(x, y) * .2 : y > 46 ? .3 + (y - 46) * .03 + n(x, y) * .2 : y > 28 && y < 36 ? null : null, HARD);
  const row = (base, dir) => { let x = -2; while (x < 62) { const w = P.r.int(6, 10), h = P.r.int(11, 17), lean = P.r.range(-.12, .12), gone = P.r.chance(.1); if (!gone) for (let j = 0; j < h; j++) { const t = j / h, k = w / 2 * (1 - t * t * .55), cx = x + w / 2 + lean * j, y = base + dir * j; for (let i = Math.ceil(cx - k + .5); i < cx + k - .5; i++) P.px(i, y, B[Math.max(0, Math.min(4, Math.round(4 - (i - cx + k) / k * 1.1 - (t < .25 ? 2.2 - t * 8 : 0) - (dir < 0 ? .6 : 0))))]); } for (let i = 0; i < w; i++) P.rect(x + i, base - (dir > 0 ? 1 : 0) + dir * Math.round(Math.sin(i / w * 3.14) * -2), 1, 2, GUM[i < 2 ? 1 : 3]); x += w; } }; row(15, 1); row(48, -1);
  for (const x of [9, 27, 44, 58]) P.rect(x, 24, 2, P.r.int(5, 14), BLOOD()[3]).px(x, 25, WET());
});
paint('gore_wet', 64, (P) => { // standing blood: dark, with a skin on it that catches the lamp
  const n = P.cloud(30, 16, 2), m = P.cloud(16, 8, 1), h = P.cloud(11, 20, 1); P.ramp(BLOOD(), (x, y) => .36 + n(x, y) * .34, HARD); P.ramp([BLOOD()[4], WET()], (x, y) => { const v = m(x, y); return v > .5 && v < .74 && h(x, y) > 0 ? (v - .5) * 4 : null; }, HARD);
});
paint('gore_dry', 64, (P) => { // days old: brown, cracked into plates, curling at the rims
  const c = P.cells(12, 12, .95), n = P.cloud(22, 22, 2), D = pick([0x26101a, 0x451a1e, 0x642a24, 0x82402e, 0xa05a3c], [0x1e1a2c, 0x2a2640, 0x383454, 0x4a4668, 0x5e5a80]); P.ramp(D, (x, y) => { const q = c(x, y); return .42 + n(x, y) * .42 - (q.e < .8 ? .4 : q.e < 1.8 && q.x + q.y < 0 ? -.16 : 0); }, HARD);
});

// ---- marks left behind. f gives thickness: 0 = clean floor. The rim is wet and bright, the middle clots.
const mark = (P, f, dry = 0) => { const B = BLOOD(); P.clear(); P.ramp(B, (x, y) => { const v = f(x, y); return v <= 0 ? null : v < .1 ? .62 : v < .22 ? .98 : v < .42 ? .72 : Math.max(.05, .62 - v * .5); }, HARD); if (!dry) { const n = P.cloud(9, 5, 1); P.ramp([WET(), WET()], (x, y) => { const v = f(x, y); return v > .13 && v < .3 && n(x, y) > .5 ? 1 : null; }, HARD); } return P.bleed(B[2]); };
const POOL = (P) => { const n = P.cloud(13, 13, 2), d = Array.from({ length: 6 }, (_, i) => { const a = i * 1.05 + P.r(), r = 24 + P.r() * 5; return [32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 1.6 + P.r() * 2.2]; }); mark(P, (x, y) => { let v = 1 - Math.hypot(x - 31, (y - 32) * 1.08) / 25 + n(x, y) * .3; for (const [a, b, r] of d) v = Math.max(v, (1 - Math.hypot(x - a, y - b) / r) * .5); return Math.hypot(x - 32, y - 32) > 30.5 ? 0 : v; }); };
const SMEAR = (P) => { const n = P.cloud(3.2, 40, 2), w = P.cloud(64, 20, 1); mark(P, (x, y) => { if (x < 3 || x > 60 || y < 2 || y > 61) return 0; const X = x + w(0, y) * 4, k = 1 - Math.abs(X - 32) / 25, t = y / 64; return k <= 0 ? 0 : (k * .7 + n(x, y) * .75 - .06) * (t < .1 ? t * 10 : 1.05 - t * .55); }, 1); };
const HAND = (P) => { const M = P.mask(), n = P.cloud(4, 5, 1), seg = (x0, y0, x1, y1, r) => { for (let i = 0; i <= 12; i++) M.dot(x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * i / 12, r, .55); }; seg(31, 38, 33, 32, 13); seg(21, 24, 16, 9, 6); seg(32, 21, 32, 6, 6); seg(43, 24, 48, 11, 6); seg(45, 38, 55, 31, 6); const S = P.mask(); for (const [x, l] of [[17, 22], [24, 31], [32, 27], [40, 33]]) for (let k = -2; k < 3; k++) S.run(x + k, 42, l - Math.abs(k) * 6, .4); mark(P, (x, y) => { const v = M(x, y); return Math.max(v > .12 ? v * (.72 + n(x, y) * .55) : 0, S(x, y) * (.8 + n(x * 2, 0) * .7) - .06); }); };
const SPRAY = (P) => { const M = P.mask(); for (let i = 0; i < 48; i++) { const a = -1.571 + (P.r() - .5) * 1.9, d = 6 + P.r() ** .8 * 52, r = 3.6 * (1 - d / 74) + P.r() * 1.5, l = 2 + d * .13; for (let k = 0; k < l; k++) { const x = 32 + Math.cos(a) * (d + k), y = 60 + Math.sin(a) * (d + k); if (x > 2 && x < 61 && y > 2) M.dot(x, y, Math.max(1.1, r * (1 - k / l * .7)), .75); } } M.dot(32, 56, 8, 1); mark(P, (x, y) => M(x, y) > .15 ? M(x, y) * .6 : 0); };
const DRIP = (P) => { const M = P.mask(); for (const [x, l, r] of [[7, 20, 1.6], [14, 44, 2.4], [22, 28, 1.8], [29, 56, 2.8], [37, 33, 2], [43, 48, 2.2], [50, 17, 1.7], [57, 36, 2]]) { for (let y = 4; y < l; y++) M.dot(x + Math.sin(y * .16 + x) * .7, y, r * (1 - y / l * .35), .55); M.dot(x, l, r + 1.3, .9); } const n = P.cloud(16, 8, 1); mark(P, (x, y) => Math.max(M(x, y) > .12 ? M(x, y) * .62 : 0, x > 2 && x < 61 ? .5 - Math.abs(y - 5 - n(x, 0) * 3) / (3 + 5 * Math.sin(x / 64 * 3.14)) * .5 : 0)); };
const SPOT = (P) => { const n = P.cloud(9, 9, 1), T = Array.from({ length: 9 }, (_, i) => [i * .7 + P.r() * .5 - 3.14, 4 + P.r() * 11, .1 + P.r() * .1]); mark(P, (x, y) => { const a = Math.atan2(y - 32, x - 32), d = Math.hypot(x - 32, y - 32); let r = 16; for (const [b, l, w] of T) r = Math.max(r, 16 + l * (1 - Math.abs(a - b) / w)); return .85 - d / r * .85 + n(x, y) * .1; }); };
export const DECALS = { gore_pool: POOL, gore_smear: SMEAR, gore_hand: HAND, gore_spray: SPRAY, gore_drip: DRIP, gore_spot: SPOT };
for (const [name, f] of Object.entries(DECALS)) paint(name, 64, f);
/** What gets in your eyes: a torn dark rim, thrown spots, and two long runs. Worn on the view by game/fade.js. */
paint('gore_view', [160, 128], (P) => {
  const n = P.cloud(16, 16, 2), M = P.mask(); for (let i = 0; i < 34; i++) { const a = P.r() * 6.283, d = .62 + P.r() * .5, x = 80 + Math.cos(a) * 80 * d, y = 64 + Math.sin(a) * 64 * d, l = P.r.int(1, 7); if (x < 5 || x > 154 || y < 5 || y > 122) continue; for (let k = 0; k < l; k++) M.dot(x - Math.cos(a) * k * 1.4, y - Math.sin(a) * k * 1.4, 1.4 + P.r() * 2.6 * (1 - k / l), .6); }
  for (const [x, y, l] of [[31, 8, 58], [118, 4, 44], [139, 20, 50], [14, 30, 40]]) { for (let k = 0; k < l; k++) M.dot(x + Math.sin(k * .15) * 1.2, y + k, 2.3 - k / l, .6); M.dot(x, y + l, 3, 1); }
  mark(P, (x, y) => { const e = Math.hypot((x - 80) / 80, (y - 64) / 64), v = (e - .86) * 2.2 + n(x, y) * .3; return Math.max(v > .05 ? v : 0, M(x, y) > .15 ? M(x, y) * .55 : 0); });
});
/** The same six on one sheet, three by two, so that all the marks in a room are a single draw call. */
paint('gore_marks', [192, 128], (P) => { P.clear(); const cv = document.createElement('canvas'); cv.width = cv.height = 64; Object.entries(DECALS).forEach(([name, f], i) => { f(P.sub(cv, name)); P.c.drawImage(cv, i % 3 * 64, (i / 3 | 0) * 64); }); });
// Without pixels: soft lumps of meat, and blood that is one dark colour with a skin on it. The shine comes from the light, not from the picture.
const mixed = (cols, at) => { const C = cols.map((c) => [c >> 16, (c >> 8) & 255, c & 255]); return (d, o, x, y) => { const v = Math.max(0, Math.min(.999, at(x, y))) * (C.length - 1), i = Math.floor(v), f = v - i; for (let k = 0; k < 3; k++) d[o + k] = C[i][k] * (1 - f) + C[i + 1][k] * f; d[o + 3] = 255; }; };
paint('gore_wet', 128, (P) => { const n = P.cloud(64, 64, 1), m = P.cloud(40, 40, 1); P.scan(mixed(pick([0x240308, 0x4a070c, 0x6e0c10], [0x14101e, 0x2a2640, 0x4a4668]), (x, y) => .42 + n(x, y) * .2 + m(x, y) * .06)); });
paint('gore_flesh', 128, (P) => { const n = P.cloud(40, 40, 2), m = P.cloud(14, 20, 3); P.scan(mixed(pick([0x35060c, 0x6a1016, 0x8e2424, 0xb2604a], [0x7a7088, 0xbcb0b4, 0xe8ded2, 0xf6eee0]), (x, y) => n(x, y) * .45 + m(x, y) * .2 + .12)); });
paint('gore_muscle', 128, (P) => { const n = P.cloud(6, 70, 3), m = P.cloud(40, 40, 2); P.scan(mixed(pick([0x35060c, 0x6e1218, 0x96302c, 0xb87a62], [0x7a7088, 0xbcb0b4, 0xe8ded2, 0xf6eee0]), (x, y) => n(x, y) * .7 + m(x, y) * .25)); });
paint('gore_bone', 128, (P) => { const n = P.cloud(40, 40, 2), m = P.cloud(10, 60, 2); P.scan(mixed([0x7a5a48, 0xb8a084, 0xd8c8aa], (x, y) => .35 + n(x, y) * .4 + m(x, y) * .25)); });
