// What things are made of: wood, metal, cloth, paper, glass, plants, doors. 64 px is a metre, like the rooms; "fit" ones are drawn once per face.
import { paint } from '../textures.js';
import { R } from './basic.js';
const wrap = (a, m) => ((a % m) + m) % m;
const WALNUT = [0x4c3548, 0x674850, 0x855f58, 0xa27a66, 0xbd987c], CHERRY = [0x6f3448, 0x96484c, 0xb8645a, 0xd2866e, 0xe8ae8e], DARK = [0x383350, 0x4d4866, 0x67627d, 0x858096, 0xa5a1b0, 0xcbc8cf], PAINTED = [0x9d96aa, 0xbfbac4, 0xd9d6d6, 0xeae8e2, 0xfaf8ef];
/** Boards along u, starting at the given rows; no edges = one veneered sheet. */
function timber(P, cols, edges, o = {}) {
  const g = P.grain({ pitch: 4.6, wave: 5, knots: 2, size: 2, ...o }), t = edges.map(() => P.r.range(-.09, .09)), s = edges.map(() => P.r.int(0, 60)), E = [...edges, P.h], n = P.cloud(30, 20, 2), one = edges.length === 1;
  P.ramp(cols, (x, y) => { let b = 0; while (E[b + 1] <= y) b++; const k = y - E[b], e = E[b + 1] - 1 - y; return !one && k === 0 ? 0 : (one ? 0 : k === 1 ? .2 : e === 0 ? -.2 : 0) + g(x + s[b], y + s[b] * 3) * .84 + t[b] + n(x, y) * .07; }, { dither: .45 });
}
/** Flaking coat over whatever is there: lit where it breaks above, shaded where it breaks below. at(x, y) = brightness, bare(x, y) = gone. */
const coat = (P, cols, at, bare, area = {}) => P.ramp(cols, (x, y) => { if (bare(x, y)) return null; const v = at(x, y); return v === null ? null : bare(x, y - 1) || bare(x - 1, y) ? 1 : bare(x, y + 1) || bare(x + 1, y) ? .08 : v; }, { dither: .5, ...area });
/** Sunk or raised moulding: rings of light and shade, from outside in. */
const mould = (P, x, y, w, h, rings) => { rings.forEach(([hi, lo], i) => P.bevel(x + i, y + i, w - i * 2, h - i * 2, hi, lo)); return P; };
const scuffs = (P, n, c, len = 7) => { for (let i = 0; i < n; i++) { let x = P.r() * P.w, y = P.r() * P.h; const a = P.r() * 6.3, l = P.r.int(2, len); for (let k = 0; k < l; k++) P.px(Math.floor(x + Math.cos(a) * k), Math.floor(y + Math.sin(a) * k), c); } return P; };

// ------------------------------------------------------------------ wood, card
paint('wood', 64, (P) => { timber(P, R.wood, [0, 15, 32, 47]); for (const [x, y] of [[3, 3], [35, 19], [35, 27], [58, 36], [58, 42], [12, 51]]) P.px(x, y, 0x6d4650).px(x, y + 1, 0xf4dfb4); });
paint('wood_dark', 64, (P) => { timber(P, WALNUT, [0, 21, 43]); P.glaze(0xffe4c8, (x, y) => [1, 22, 44].includes(y) && P.r() < .7 ? .3 : 0, { cover: true }); });
paint('wood_red', 64, (P) => { timber(P, CHERRY, [0], { pitch: 6, wave: 9, knots: 1 }); scuffs(P, 5, 0xe8b498, 6); });
paint('plywood', 64, (P) => {
  timber(P, [0xb98e6a, 0xd0aa7e, 0xe2c497, 0xeed8b0, 0xf7e8c8], [0], { pitch: 9, wave: 13, knots: 2, size: 2.2 });
  // the football-shaped plugs where a knot was cut out at the mill
  for (const [x, y] of [[14, 18], [44, 47]]) for (let j = -3; j <= 3; j++) for (let i = -8; i <= 8; i++) { const d = Math.abs(i) / 8.5 + (j / 3.6) ** 2; if (d < 1) P.px(x + i, y + j, d > .8 ? (j < 0 ? 0xa97f62 : 0xf9ecd0) : (j + (i >> 2)) & 1 ? 0xd9b587 : 0xe3c598); }
  for (let i = 0; i < 16; i++) { const x = P.r.int(0, 63), y = P.r.int(0, 63), l = P.r.int(2, 6); for (let k = 0; k < l; k++) P.px(x + k, y, 0xa97f62); }
});
paint('crate', 64, (P) => {
  timber(P, R.wood, [0, 8, 20, 32, 44, 56]); const H = P.grain({ pitch: 4, wave: 2, knots: 0 }), V = P.grain({ pitch: 4, wave: 2, knots: 0, up: true }), c = R.oak;
  P.glaze(0x9c7488, (x, y) => { const d = x - y; return d > 5 && d < 9 ? .8 : (y === 8 || y === 9 || x === 8 || x === 9) ? .75 : 0; }, { dither: 0 });
  P.ramp(c, (x, y) => { const d = x - y + 5; if (d < 0 || d > 10) return null; return d === 0 ? .1 : d === 10 ? .98 : d === 9 ? .85 : H(x, y * 2) * .75 + .12; }, { dither: .45 });
  P.ramp(c, (x, y) => { const e = Math.min(x, y, 63 - x, 63 - y); if (e > 7) return null; const top = Math.min(y, 63 - y) === e, a = top ? y : x, k = a < 32 ? a : a - 56, m = x < 8 || x > 55; if (!m) return k === 0 ? .95 : k === 7 ? .04 : H(x, y) * .72 + .2; const q = x < 32 ? x : x - 56; return q === 0 ? .95 : q === 7 ? .04 : V(x, y) * .72 + .2; }, { dither: .45 });
  for (const x of [2, 58]) for (const y of [2, 58]) P.screw(x, y, 0xf6ecd8, 0x9a8f9c, 0x55405a); for (const [x, y] of [[13, 13], [48, 48]]) P.screw(x, y, 0xf6ecd8, 0x9a8f9c, 0x55405a);
  P.sprite('...a... ..aaa.. .aaaaa. ...a... ...a... ...a... .aaaaa.', { a: 0x7a3f50 }, 42, 14).sprite('aaaaa aaaaa .aaa. ..a.. ..a.. .aaa.', { a: 0x7a3f50 }, 14, 42);
});
paint('cardboard', 64, (P) => {
  const n = P.cloud(24, 24, 2), f = P.cloud(2, 14); P.ramp([0xa88064, 0xbf9874, 0xd1ad86, 0xe0c199, 0xeed5af], (x, y) => .56 + ((x & 3) === 0 ? -.13 : (x & 3) === 2 ? .08 : 0) + n(x, y) * .12 + f(x, y) * .1, { dither: .5 });
  for (let i = 0; i < 46; i++) { const x = P.r.int(0, 63), y = P.r.int(0, 63); P.px(x, y, P.r.pick([0x95705c, 0xf3dfbd, 0xb58a6a])); }
  P.rect(0, 40, 64, 1, 0x9a745e).rect(0, 41, 64, 1, 0xf0dab6).crack(10, 12, 13, .3, 0x9a745e, 0xf5e4c4, 0, .4).crack(46, 54, 10, -.6, 0x9a745e, 0xf5e4c4, 0, .4); P.glaze(0xc7a596, (x, y) => (n(x + 30, y) - .4) * .7);
});
paint('paper', 64, (P) => {
  const n = P.cloud(20, 20, 2), f = P.cloud(5, 2, 2); P.ramp([0xd3c3b2, 0xe6d9c4, 0xf1e8d5, 0xf9f3e4], (x, y) => .66 + n(x, y) * .16 + f(x, y) * .1 + (x === 31 || y === 31 ? -.36 : x === 32 || y === 32 ? .3 : 0), { dither: .6 });
  for (let i = 0; i < 14; i++) P.px(P.r.int(0, 63), P.r.int(0, 63), P.r.pick([0xc9a88c, 0xd8c3a6])); P.glaze(0xd9b58c, (x, y) => { const d = Math.hypot(x - 46, y - 15); return d > 7 && d < 8.6 ? .35 + n(x, y) * .6 : 0; });
});
paint('paper_lined', 64, (P) => {
  const n = P.cloud(20, 20, 2), f = P.cloud(5, 2); P.ramp([0xddd0bf, 0xece2d0, 0xf6efe0, 0xfcf8ec], (x, y) => .7 + n(x, y) * .14 + f(x, y) * .08, { dither: .6 });
  for (let y = 7; y < 64; y += 8) P.rect(0, y, 64, 1, 0xaebfc9); P.rect(10, 0, 1, 64, 0xe09a92).rect(12, 0, 1, 64, 0xeab9ae); for (const y of [11, 43]) P.rect(3, y, 5, 3, 0x7b708c).rect(4, y - 1, 3, 5, 0x7b708c).rect(4, y - 1, 3, 1, 0x5a4f6c).rect(4, y + 4, 3, 1, 0xfffdf4);
  // somebody's neat, unreadable report
  for (let r = 1; r < 8; r++) { let x = 15; const end = r === 4 ? 30 : r === 7 ? 44 : 60, y = r * 8 + 2; while (x < end) { for (let k = P.r.int(2, 4); k && x < 60; k--) { const l = P.r.pick(['ii. i.i i.i', 'i.i i.i iii', 'ii. iii .ii', '.ii i.. .ii', 'ii i. i.']); P.sprite(l, { i: 0x6b5f94 }, x, y); if (P.r.chance(.3)) P.rect(x, y - 1, 1, 3, 0x6b5f94); x += l.indexOf(' '); if (k > 1) P.px(x, y + 2, 0xa99fc0); x++; } x += 2; } }
  P.line(28, 46, 47, 45, 0xd1555c).line(29, 47, 46, 46, 0xd1555c);
});
paint('book_spines', [128, 64], (P) => {
  P.fill(0x43344f); P.rect(0, 0, 128, 5, 0x352a45); const C = [[0x8f4450, 0xc0655f, 0xdd9280], [0x3d6b72, 0x5f959a, 0x93bdb8], [0xa9783a, 0xd2a14c, 0xecc97e], [0x5b4c80, 0x8172a4, 0xaca0c4], [0xb8a58f, 0xdccdb2, 0xf3e9d2], [0x56745f, 0x7f9f7b, 0xaac49a], [0xa8606e, 0xd58f96, 0xf0bab4]]; let x = 0, last = -1;
  while (x < 128) {
    let w = P.r.int(6, 13); if (128 - x - w < 6) w = 128 - x; let c; do c = P.r.int(0, 6); while (c === last); last = c; const [d, m, l] = C[c], h = P.r.int(41, 57), y = 62 - h, k = P.r.int(0, 3), cx = x + (w >> 1);
    P.rect(x, y, w, h, m).rect(x + 1, y, Math.max(1, w >> 2), h, l).rect(x + w - 2, y, 2, h, d).rect(x, y, 1, h, d).rect(x + 1, y, w - 2, 1, 0xf7eeda).rect(x + 1, y + 1, w - 2, 1, d);
    if (k === 0) P.rect(x + 1, y + 6, w - 2, 1, 0xf0cf84).rect(x + 1, y + 8, w - 2, 1, 0xf0cf84).rect(x + 1, 54, w - 2, 1, 0xf0cf84); if (k === 1) P.rect(x + 1, y + 7, w - 2, 12, 0xf1e6cd).rect(x + 1, y + 18, w - 2, 1, 0xc9b69c); if (k === 2) for (const q of [9, 19, 29]) P.rect(x + 1, y + q, w - 2, 2, l).rect(x + 1, y + q + 2, w - 2, 1, d);
    const t0 = k === 1 ? y + 9 : y + 22, t1 = k === 1 ? y + 17 : 50, tc = k === 1 || c === 4 ? 0x5a4a6c : 0xf7e6bc; for (let v = t0; v < t1; v++) if (P.r.chance(.78)) P.rect(cx - P.r.int(0, 1), v, P.r.int(1, 2), 1, tc);
    if (P.r.chance(.3)) P.rect(x + 1, 55, w - 2, 5, 0xf6efdf).rect(cx - 1, 57, 2, 1, 0xd1373f); if (P.r.chance(.3)) P.px(x + 2, y + 1, 0xd8b89a).px(x + w - 3, 60, l); x += w;
  }
  P.rect(0, 62, 128, 2, 0x8d6250).rect(0, 62, 128, 1, 0xc3935f); P.glaze(0x8a7898, (a, y) => y < 12 ? (12 - y) / 14 : 0);
});

// ------------------------------------------------------------------ metal
/** Worn sheet: soft bands of reflected room, scratches with a lit side, a dent or two. */
function sheet(P, c, { band = .12, marks = 9 } = {}) {
  const n = P.cloud(32, 20, 2), s = P.cloud(16, 2), b = P.cloud(200, 11); P.ramp(c, (x, y) => .6 + b(x, y + x * .5) * band + n(x, y) * .1 + s(x, y) * .06, { dither: .6 });
  for (let i = 0; i < marks; i++) { const x = P.r.int(0, 63), y = P.r.int(0, 63), l = P.r.int(4, 13), k = P.r.pick([.5, -.3, 1]); P.line(x, y, x + l, y + l * k, c[5]); if (l > 8) P.line(x, y + 1, x + l, y + 1 + l * k, c[2]); } return n;
}
paint('metal', 64, (P) => { sheet(P, [0x7f7a92, 0xa3a0b2, 0xbfbdc8, 0xd5d4da, 0xe6e6e8, 0xfaf9f4]); for (const [x, y] of [[18, 44], [50, 14]]) P.sprite('.dd. d..l d..l .ll.', { d: 0xa3a0b2, l: 0xfaf9f4 }, x, y); });
paint('metal_dark', 64, (P) => { const n = sheet(P, DARK, { marks: 8 }); P.glaze(0xb98a80, (x, y) => (n(x + 20, y + 40) - .5) * 1.1); });
paint('metal_brushed', 64, (P) => { const a = P.cloud(22, 1.1), b = P.cloud(60, 14), c = P.cloud(9, 1); P.ramp(R.steel, (x, y) => .66 + a(x, y) * .16 + c(x, y) * .1 + b(x, y) * .14, { dither: .3 }); for (let i = 0; i < 10; i++) { const x = P.r.int(0, 63), y = P.r.int(0, 63), l = P.r.int(8, 26); for (let k = 0; k < l; k++) P.px(x + k, y, i & 1 ? 0xf7f6f0 : 0x9a96aa); } });
/** Rust: scabs with a bright eaten rim. */
const rust = (P, area) => { const n = P.cloud(10, 10, 3), m = P.cloud(3, 3); return P.ramp([0x5f3a4a, 0x8a4c48, 0xb3684c, 0xd18d5c, 0xe9b683], (x, y) => .5 + (n(x, y) - n(x - 1, y - 1)) * 1.6 + n(x, y) * .3 + m(x, y) * .18, { dither: .6, ...area }); };
paint('metal_painted', 64, (P) => {
  rust(P); const n = P.cloud(8, 8, 3), w = P.cloud(32, 32), b = P.cloud(26, 5, 2), bare = (x, y) => n(x, y) + w(x, y) * .5 + (y % 64 < 3 || y % 64 > 61 ? .12 : 0) > .6;
  coat(P, PAINTED, (x, y) => .74 + b(x, y) * .13 + (y === 0 ? -.6 : y === 1 ? .26 : y === 63 ? -.2 : 0), bare);
  for (const x of [8, 24, 40, 56]) P.sprite('.hh. hmml hmml .ll.', { h: 0xfffdf4, m: 0xd9d6d6, l: 0x9088a0 }, x - 2, 4); const m = P.mask(); for (const [x, y, l] of [[8, 8, 16], [41, 8, 22], [40, 8, 12]]) m.run(x, y, l, .8); P.glaze(0xc9875f, m, { steps: 4 }); scuffs(P, 5, 0xbfbac4);
});
paint('metal_rust', 64, (P) => { rust(P); const n = P.cloud(15, 11, 3), c = [0x6d6882, 0x8f8a9f, 0xb0acba, 0xd0cdd3]; P.ramp(c, (x, y) => { const v = n(x, y); return v < .36 ? null : n(x, y - 1) < .36 || n(x - 1, y) < .36 ? 0 : .5 + v * .4; }); for (let i = 0; i < 40; i++) { const x = P.r.int(0, 63), y = P.r.int(0, 63); P.px(x, y, 0x5f3a4a).px(x + 1, y + 1, 0xe9b683); } });
paint('diamond_plate', 64, (P) => {
  const n = P.cloud(26, 26, 2), s = P.cloud(3, 3), h = (x, y) => { const X = wrap(x, 64), Y = wrap(y, 64), o = ((X >> 3) + (Y >> 3)) & 1, a = (X & 7) - 3.5, b = (Y & 7) - 3.5, u = o ? a + b : a - b, v = o ? a - b : a + b; return Math.max(0, 1 - (u / 6.4) ** 2 - (v / 2.6) ** 2); };
  const l = P.relief(h, -.42); P.ramp(R.steel, (x, y) => .54 + (h(x, y) > 0 ? .1 : 0) - l(x, y) + n(x, y) * .08 + s(x, y) * .05, { dither: .4 }); P.glaze(0xb79c94, (x, y) => h(x, y) > 0 ? 0 : (n(x + 30, y + 30) + .1) * .9);
});
paint('shutter', 64, (P) => {
  const n = P.cloud(30, 30, 2), s = P.cloud(30, 1.4); P.ramp(PAINTED, (x, y) => [.02, .5, 1, .86, .78, .7, .56, .34][y & 7] + n(x, y) * .07 + ((y & 7) > 1 ? s(x, y) * .06 : 0), { dither: .5 });
  for (let i = 0; i < 9; i++) { const x = P.r.int(0, 63), y = P.r.int(0, 7) * 8 + 3; P.sprite('ddd. .lll', { d: 0xa79fb2, l: 0xfffdf4 }, x, y); } P.glaze(0xbda99e, (x, y) => (y & 7) < 2 || (y & 7) > 5 ? (n(x + 20, y + 9) + .05) * 1 : 0);
});
paint('vent', 64, (P) => {
  sheet(P, R.steel, { marks: 5 }); mould(P, 0, 0, 64, 64, [[0xf7f6f0, 0x5f5a74], [0xe2e3e6, 0x86829a]]); P.rect(7, 7, 50, 50, 0x342c48);
  for (let y = 8; y < 56; y += 6) P.rect(8, y, 48, 3, 0xa9a7b8).rect(8, y, 48, 1, 0xf7f6f0).rect(8, y + 2, 48, 1, 0x86829a).rect(8, y + 3, 48, 1, 0x4b4462); P.rect(31, 7, 2, 50, 0xc8c8d2).rect(33, 7, 1, 50, 0x5f5a74).bevel(7, 7, 50, 50, 0x5f5a74, 0xf7f6f0);
  for (const x of [2, 58]) for (const y of [2, 58]) P.screw(x, y); const n = P.cloud(9, 6, 2); P.glaze(0xb7a4a8, (x, y) => (n(x, y) + (y > 40 ? .1 : -.2)) * 1.2); P.rect(12, 41, 2, 7, 0xd6ccd0).px(13, 48, 0xd6ccd0);
});
paint('chain', [16, 64], (P) => {
  P.clear(); const [d, a, b, c, l, w] = R.steel; for (let y = 0; y < 64; y += 16) { P.sprite('...bbbb... ..blwwcb.. .blc..bca. .bl....ca. .bl....ca. .bl....ca. .bl....ca. .bl....ca. .bcc..bad. ..bccbad.. ...addd...', { a, b, c, d, l, w }, 3, y); P.sprite('.la. wcad wcad wcad wcad .cd. .cd.', { a, c, d, l, w }, 6, y + 9); } P.bleed(b);
});
paint('hazard', 64, (P) => {
  const n = P.cloud(9, 9, 3), w = P.cloud(26, 26), s = P.cloud(18, 2), k = (x, y) => wrap(x + y, 32) < 16, bare = (x, y) => n(x, y) * .8 + w(x, y) * .5 + Math.max(0, s(x, y) - .5) * .6 > .6; sheet(P, R.steel, { marks: 4 });
  coat(P, [0xa9742f, 0xd09a30, 0xe9b944, 0xf6d47a], (x, y) => k(x, y) ? .66 + w(x + 9, y) * .16 + (wrap(x + y, 32) === 0 ? .3 : 0) : null, bare); coat(P, [0x2f2944, 0x433b58, 0x5a526e, 0x7a728a], (x, y) => k(x, y) ? null : .42 + w(x + 9, y) * .2 + (wrap(x + y, 32) === 16 ? -.3 : 0), bare);
});

// ------------------------------------------------------------------ soft things
paint('plastic', 64, (P) => { const n = P.cloud(26, 26, 2), s = P.cloud(2, 2); P.ramp([0xb7b0bd, 0xcfcacf, 0xe0dddb, 0xeeebe4, 0xfbf9f1], (x, y) => .66 + n(x, y) * .12 + s(x, y) * .1 + ((x + y * 2) % 5 === 0 ? -.07 : 0), { dither: .4, fine: true }); P.rect(0, 0, 64, 1, 0xc3bdc6).rect(0, 1, 64, 1, 0xfdfbf4); scuffs(P, 9, 0xfdfbf4, 9); scuffs(P, 5, 0xbdb6c2, 6); P.sprite('.ooo. o...o o.o.o o...o .ooo.', { o: 0xc7c1c9 }, 48, 46); });
paint('rubber', 64, (P) => { const n = P.cloud(24, 24, 2), m = P.cloud(3, 3); P.ramp([0x4c465f, 0x5f5972, 0x757086, 0x908a9c, 0xb3adb8], (x, y) => { const a = x & 31, u = a < 16 ? a : 31 - a, k = wrap(y + (u >> 1), 8); return u === 0 ? .1 : [.12, .92, .6, .55, .52, .3, .16, .1][k] + n(x, y) * .12 + m(x, y) * .06; }, { dither: .4 }); P.glaze(0xd8cfcb, (x, y) => { const a = x & 31, k = wrap(y + ((a < 16 ? a : 31 - a) >> 1), 8); return k > 0 && k < 3 ? (n(x + 30, y) - .05) * .9 : 0; }, { cover: true }); });
paint('fabric', 64, (P) => {
  // basket weave: pairs of threads over and under, a thick slub here and there
  const n = P.cloud(28, 28, 2), t = Array.from({ length: 64 }, () => P.r.range(-.12, .12)); P.ramp([0x9a90a4, 0xb8b0b9, 0xd1cbcd, 0xe4dfda, 0xf6f2e8], (x, y) => { const o = ((x >> 2) + (y >> 2)) & 1, a = x & 3, b = y & 3, l = o ? a : b, c = o ? b : a, id = o ? y >> 1 : 32 + (x >> 1); return .66 + t[id] + (l === 0 ? -.26 : l === 3 ? -.18 : .06) + (c & 1 ? -.12 : .1) + (o ? .05 : -.05) + n(x, y) * .08; }, { dither: .3 });
  for (let i = 0; i < 5; i++) { const x = P.r.int(0, 15) * 4, y = P.r.int(0, 15) * 4; P.rect(x, y, 4, 2, 0xf6f2e8).rect(x, y + 2, 4, 1, 0xb8b0b9); }
});
paint('fabric_knit', 64, (P) => {
  // fat stocking stitch: columns of nested Vs, 8 px a stitch, with an odd dropped loop
  const n = P.cloud(24, 24, 2), t = Array.from({ length: 128 }, () => P.r.range(-.07, .07)); P.ramp([0x7d7390, 0xa198ae, 0xc3bbc6, 0xdfd9d8, 0xf7f2e8], (x, y) => { const X = x & 7, m = X < 4 ? X : 7 - X, v = wrap(y - m, 64), k = v % 6, id = (v / 6 | 0) * 8 + (x >> 3); return (m === 0 ? .3 : k === 0 ? .26 : k === 1 ? .9 : k === 2 ? .84 : k === 3 ? .74 : k === 4 ? .62 : .48) + (X < 4 ? .06 : -.08) + t[id & 127] + n(x, y) * .08; }, { dither: .4 });
  for (let i = 0; i < 12; i++) { const x = P.r.int(0, 63), y = P.r.int(0, 63); P.px(x, y, 0xfffaf0).px(x + 1, y - 1, 0xfffaf0); }
});
paint('fabric_check', 64, (P) => {
  const n = P.cloud(26, 26, 2), C = [[0xf6efe0, 0xe9dfcf], [0xe0b3a8, 0xd19d96], [0xc07a78, 0xa9656c], [0xe5ba62, 0xcf9f50], [0x7f9c9c, 0x6b8589]];
  P.plot((x, y) => { const X = x & 31, Y = y & 31, a = X < 12, b = Y < 12, s = (x + y) & 3, fx = X === 21 || X === 22, fy = Y === 21 || Y === 22; let c = a && b ? 2 : a || b ? 1 : 0; if (fx && (s < 2 || fy)) c = 3; else if (fy && s < 2) c = 3; else if ((X === 5 || X === 6) && s < 2) c = 4; else if ((Y === 5 || Y === 6) && s > 1) c = 4; return C[c][s === 0 || (s === 1 && n(x, y) > .1) ? 1 : 0]; });
  P.glaze(0xd8c8c8, (x, y) => (n(x + 20, y) - .25) * .9);
});
paint('leather', 64, (P) => {
  const C = P.cells(6, 5, .9), n = P.cloud(24, 24, 2), t = Array.from({ length: C.count }, () => P.r.range(-.05, .05)); P.ramp([0x86666c, 0xab8882, 0xc7a797, 0xdcc0aa, 0xf0dcc4], (x, y) => { const q = C(x, y); return q.e < .55 ? .42 : .64 + t[q.i] + (q.e < 1.7 ? (q.y + q.x * .5 < 0 ? .16 : -.12) : 0) + n(x, y) * .14; }, { dither: .35 });
  // rubbed pale on the corners, creased where it was sat on
  P.glaze(0xfff0d8, (x, y) => (n(x + 30, y + 12) - .4) * .7, { cover: true }).crack(12, 20, 18, .3, 0x86666c, 0xf5e4cc, 0, .5).crack(16, 25, 12, .35, 0x86666c, 0xf5e4cc, 0, .5).crack(42, 50, 12, -.3, 0x86666c, 0xf5e4cc, 0, .5);
});
paint('rope', 32, (P) => {
  // three-strand twist: fat round strands with fibres lying across them
  const m = P.cloud(16, 16), t = [.05, -.05, .02, -.02]; P.ramp([0x7a5a56, 0xa5805f, 0xc9a67a, 0xe2c79a, 0xf6e5c0], (x, y) => { const p = wrap(x + y, 32), k = p & 7, f = wrap(x * 3 - y * 2 + (p >> 3), 5); return [0, .3, .7, .92, .86, .7, .5, .22][k] + t[p >> 3] + (k > 1 && f === 0 ? -.2 : 0) + m(x, y) * .08; }, { dither: .35 });
  for (let i = 0; i < 6; i++) { const x = P.r.int(0, 31), y = P.r.int(0, 31); P.px(x, y, 0xfdf0d0).px(x + 1, y, 0xf6e5c0).px(x + 2, y + 1, 0xa5805f); }
});

// ------------------------------------------------------------------ glass, light, water
/** Colour with see-through strength 0..255 in hard steps. f(x, y) => [colour, alpha] or null. */
const clearish = (P, f) => P.scan((a, o, x, y) => { const q = f(x, y); if (!q) return; const [c, k] = q; a[o] = c >> 16; a[o + 1] = c >> 8 & 255; a[o + 2] = c & 255; a[o + 3] = k; });
const streak = (x, y) => { const k = wrap(x + y, 64); return k > 10 && k < 21 ? 1 : (k > 24 && k < 27) || (k > 48 && k < 50) ? .7 : 0; };
paint('glass', 64, (P) => { const n = P.cloud(30, 30); clearish(P, (x, y) => { const s = streak(x, y) * (((x >> 1) + (y >> 1)) & 1 || n(x, y) > -.2 ? 1 : 0); return s ? [0xf4fbf5, s > .8 ? 104 : 84] : [0xb9d8d6, 56]; }); for (let i = 0; i < 5; i++) { const x = P.r.int(0, 63), y = P.r.int(0, 63); clearish(P, (a, b) => (a === x && b === y) || (a === x + 1 && b === y - 1) ? [0xffffff, 150] : null); } });
paint('glass_dirty', 64, (P) => {
  const n = P.cloud(24, 24, 3), g = P.cloud(5, 5, 2), m = drip(P, 12), wipe = (x, y) => { const d = Math.hypot(x - 30, y - 62); return d > 21 && d < 36 && y < 58; };
  clearish(P, (x, y) => { let v = .42 + n(x, y) * .4 + g(x, y) * .12 + m(x, y) * .4 + Math.max(0, y - 46) * .012; if (wipe(x, y)) v = .08 + (Math.hypot(x - 30, y - 62) % 4 < 1 ? .2 : 0); v += (((x & 1) + (y & 1) * 2) / 4 - .4) * .16; return v > .7 ? [0xb39f92, 190] : v > .5 ? [0xc4b5a6, 150] : v > .3 ? [0xcfcabd, 108] : streak(x, y) ? [0xf0f7ef, 96] : [0xbcd4d0, 64]; });
});
function drip(P, n) { const m = P.mask(); for (let i = 0; i < n; i++) { const x = P.r.int(0, P.w - 1); m.run(x, P.r.int(0, P.h - 1), P.r.int(8, 30), P.r.range(.5, 1)); } return m; }
paint('crt', 64, (P) => {
  // a green screen left on for years: bulging glow, scan lines, a report nobody read
  P.ramp([0x142a38, 0x1f4a4e, 0x2f6f66, 0x46917a], (x, y) => { const r = Math.hypot((x - 31.5) / 40, (y - 31.5) / 40); return .8 - r * r * .85 - (y & 1 ? .2 : 0); }, { dither: .7 });
  const on = (x, y, w = 1) => { for (let k = 0; k < w; k++) P.px(x + k, y, y & 1 ? 0x8fe0a8 : 0xc9ffd0); };
  for (let r = 0; r < 9; r++) { let x = 7 + (r % 4 === 2 ? 4 : 0); const y = 8 + r * 5; if (r === 3) continue; const end = r === 0 ? 34 : P.r.int(30, 57); while (x < end) { const w = P.r.int(2, 6); for (let k = 0; k < w; k++) for (let j = 0; j < 3; j++) if (P.r.chance(.62)) on(x + k, y + j); x += w + 2; } } P.rect(7, 53, 4, 4, 0xc9ffd0);
  P.glaze(0xffffff, (x, y) => { const d = x + y; return y < 22 && x < 40 && d > 16 && d < 23 && x > 5 && y > 4 ? .22 : 0; }, { cover: true, steps: 9 }); P.scan((a, o, x, y) => { const e = Math.min(x, 63 - x) + Math.min(y, 63 - y); if (e < 4 || !x || !y || x === 63 || y === 63) { a[o] = 16; a[o + 1] = 28; a[o + 2] = 42; } });
});
paint('water', 64, (P) => {
  const C = P.cells(17, 13, .95), D = P.cells(10, 8, .95), n = P.cloud(9, 6), m = P.cloud(30, 30), w = (x, y) => [x + n(x, y) * 3, y + n(x + 20, y + 9) * 2.4];
  P.ramp([0x5b9aa3, 0x74b2b4, 0x92c8c3, 0xb5dcd1, 0xe0f3e4, 0xffffff], (x, y) => { const [a, b] = w(x, y), e = C(a, b).e, f = D(a, b).e; return .28 + m(x, y) * .12 + (e < .8 ? .6 : e < 1.7 ? .3 : 0) + (f < .5 ? .1 : 0) - (e > 5 ? .1 : 0); }, { dither: .5 });
});
paint('blob', 32, (P) => { P.clear(); clearish(P, (x, y) => { const v = 1.12 - Math.hypot(x - 15.5, y - 15.5) / 14.5 + ((((x & 1) * 2 + (y & 1) * 3) % 4) / 4 - .4) * .14; return v > .72 ? [0x1e1b2e, 150] : v > .5 ? [0x1e1b2e, 112] : v > .3 ? [0x1e1b2e, 72] : v > .14 ? [0x1e1b2e, 34] : null; }); P.bleed(0x1e1b2e); });
paint('dust', 16, (P) => { P.clear(); clearish(P, (x, y) => { const d = Math.hypot(x - 7.5, y - 7.5); return d < 2 ? [0xfffaf0, 230] : d < 3.6 ? [0xf6ead4, 130] : d < 5.4 && ((x + y) & 1) ? [0xf0e0c8, 60] : null; }); P.bleed(0xf6ead4); });
paint('glow', 64, (P) => P.ramp([0x000000, 0x1c1c1c, 0x3c3c3c, 0x686868, 0xa0a0a0, 0xdcdcdc, 0xffffff], (x, y) => Math.max(0, 1 - Math.hypot(x - 31.5, y - 31.5) / 31) ** 1.7 * 1.08, { dither: 1, fine: true }));

// ------------------------------------------------------------------ plants. Greens are pale so that a tint can make them autumn.
const LEAF = [0x3f6460, 0x5b8567, 0x82a872, 0xaecb84, 0xd9e8a4];
/** One leaf: folded along its rib, lit on the upper half. */
function leaf(P, cx, cy, l, a, tone = 0, W = .42) { const ca = Math.cos(a), sa = Math.sin(a); for (let y = -l; y <= l; y++) for (let x = -l; x <= l; x++) { const u = (x * ca + y * sa) / l, v = (y * ca - x * sa) / l; if (u < 0 || u > 1) continue; const w = W * Math.sin(u ** .8 * 3.14) ** .8; if (Math.abs(v) > w) continue; const up = v * ca - 0 * sa < 0, e = w - Math.abs(v) < .9 / l; P.px(Math.round(cx + x), Math.round(cy + y), LEAF[Math.max(0, Math.min(4, (Math.abs(v) < .5 / l ? 1 : up ? 3 : 2) + (e && !up ? -1 : e ? 1 : 0) + tone))]); } }
paint('leaves', 64, (P) => { P.clear(); for (let i = 0; i < 84; i++) { const t = i / 84, a = i * 2.4, r = (1 - t) * 20; leaf(P, 32 + Math.cos(a) * r - Math.cos(a) * 3, 32 + Math.sin(a) * r - Math.sin(a) * 3, P.r.int(9, 13), a + P.r.range(-.8, .8), t < .4 ? -1 : t > .75 && i % 3 ? 1 : 0); } P.bleed(0x5b8567); });
paint('leaves_dense', 64, (P) => { P.fill(0x35545a); for (let i = 0; i < 150; i++) leaf(P, P.r.int(0, 63), P.r.int(0, 63), P.r.int(7, 11), P.r.range(.2, 2.9), i < 60 ? -1 : i > 122 ? 1 : 0); });
paint('vine', [32, 64], (P) => { P.clear(); const X = (y) => Math.round(15.5 + Math.sin(y / 64 * 6.283) * 3.4); for (let y = 0; y < 64; y++) P.rect(X(y), y, 3, 1, 0x7f8a6a).px(X(y), y, 0xa8b183).px(X(y) + 2, y, 0x4d5f5c); for (let i = 0; i < 9; i++) { const y = i * 7 + 2, s = i & 1; leaf(P, X(y) + (s ? 2 : 0), y, P.r.int(10, 13), s ? P.r.range(.1, .8) : P.r.range(2.3, 3), i % 3 - 1, .5); } P.bleed(0x5b8567); });
paint('bark', 64, (P) => {
  // long ridges that split and join; fissures lie where the noise crosses nought
  const n = P.cloud(11, 38, 2), g = P.cloud(1.6, 9), c = P.cloud(9, 5), m = P.cloud(26, 26, 2), h = (x, y) => Math.min(.5, Math.abs(n(x, y))), l = (x, y) => h(x + 1, y) - h(x - 1, y); P.ramp([0x4f3d50, 0x735960, 0x977970, 0xb89a86, 0xd8bfa2], (x, y) => { const k = h(x, y); return k < .045 ? .08 : k < .08 ? .28 : .5 + l(x, y) * 1.7 + k * .36 + g(x, y) * .2 + (c(x, y) > .55 ? -.24 : 0); }, { dither: .45 });
  P.glaze(0xb4c88e, (x, y) => (m(x, y) - .45) * 1.3, { steps: 3 }); P.sprite('...dddd.. .ddmmmdd. dmmkkkmmd dmkkkkkml dmkkkkkml dmmkkkmml .lmmmmml. ..lllll..', { d: 0x5f4856, m: 0xa98a7a, k: 0x43334a, l: 0xe0c8aa }, 38, 22);
});

// ------------------------------------------------------------------ fronts
paint('locker', [64, 128], (P) => {
  rust(P); const n = P.cloud(7, 7, 3), b = P.cloud(24, 40, 2), bare = (x, y) => n(x, y) + (y > 118 ? .3 : 0) + (Math.min(x, 63 - x) < 2 ? .2 : 0) > .92; coat(P, PAINTED, (x, y) => .72 + b(x, y) * .1 + (x > 46 ? -.05 : x < 12 ? .05 : 0), bare);
  mould(P, 0, 0, 64, 128, [[0x9d96aa, 0x7f778f], [0xbfbac4, 0x9d96aa]]); mould(P, 3, 3, 58, 122, [[0x5a5270, 0x5a5270], [0xfaf8ef, 0x9d96aa]]);
  for (const y0 of [14, 98]) for (let i = 0; i < 5; i++) { const y = y0 + i * 4; P.rect(19, y, 26, 2, 0x4a4260).rect(19, y + 2, 26, 1, 0xfaf8ef).px(18, y, 0x9d96aa).px(45, y + 1, 0xfaf8ef); }
  P.rect(22, 40, 20, 10, 0x8d86a0).rect(23, 41, 18, 8, 0xf3e6c4).bevel(22, 40, 20, 10, 0xd9d6d6, 0x6f6884).rect(25, 43, 9, 1, 0x7a6a80).rect(25, 46, 13, 1, 0xb19c8c).rect(36, 43, 3, 2, 0xd1373f);
  P.rect(49, 58, 7, 18, 0x746d88).bevel(49, 58, 7, 18, 0x5a5270, 0xfaf8ef).rect(51, 60, 3, 12, 0xe2e3e6).rect(51, 60, 1, 12, 0xffffff).rect(53, 60, 1, 13, 0x86829a).rect(51, 72, 3, 1, 0x5f5a74); for (const y of [22, 104]) P.rect(1, y, 3, 9, 0xc8c8d2).rect(1, y, 1, 9, 0xf7f6f0).rect(1, y + 8, 3, 1, 0x5a5270);
  // half a sticker, one good kick
  P.sprite('.ccccc. cccccc. ccwwc.. cwccwc. cwccw.. ccww... .cc....', { c: 0xe2836f, w: 0xfbeed6 }, 12, 62).sprite('...dddd... .dd....l.. d........l d........l .l......l. ..llllll..', { d: 0xaca5b6, l: 0xfffdf4 }, 22, 82); scuffs(P, 9, 0xaca5b6, 6); P.glaze(0xb8a49c, (x, y) => (y - 104) / 30 + b(x, y) * .3 - .1);
});
paint('filing', [64, 48], (P) => {
  sheet(P, [0x8d869c, 0xb3aebb, 0xcfccd0, 0xe0dedb, 0xecebe5, 0xfbf9f1], { marks: 4 }); mould(P, 0, 0, 64, 48, [[0x55496a, 0x55496a], [0xfffdf4, 0x8d869c], [0xecebe5, 0xb3aebb]]); mould(P, 5, 5, 54, 38, [[0xb3aebb, 0xfbf9f1]]);
  P.rect(19, 10, 26, 12, 0x9a8f9c).rect(21, 12, 22, 8, 0xf2e2bd).bevel(19, 10, 26, 12, 0xfaf4e6, 0x5a5068).bevel(20, 11, 24, 10, 0x6d6278, 0xd6ccd0).rect(23, 14, 11, 1, 0x5b4b8a).rect(23, 17, 15, 1, 0xa58e94).rect(39, 13, 2, 3, 0xd1373f); P.rect(18, 32, 28, 2, 0x8d869c).rect(17, 26, 30, 4, 0xc8c8d2).rect(17, 26, 30, 1, 0xffffff).rect(17, 29, 30, 1, 0x6d6680).rect(18, 30, 28, 2, 0x55496a).rect(17, 25, 3, 6, 0xa9a7b8).rect(44, 25, 3, 6, 0xa9a7b8).rect(17, 25, 3, 1, 0xf7f6f0).rect(44, 25, 3, 1, 0xf7f6f0);
  P.rect(51, 11, 6, 4, 0x86829a).rect(52, 10, 4, 6, 0x86829a).rect(52, 11, 4, 1, 0xf7f6f0).rect(52, 12, 1, 2, 0xf7f6f0).rect(54, 12, 1, 3, 0x3f3754); const n = P.cloud(12, 9, 2); P.glaze(0xbcaaa6, (x, y) => (n(x, y) + (y > 36 ? .2 : 0) + (x > 14 && x < 50 && y > 22 && y < 36 ? .1 : 0) - .3) * 1.2); P.sprite('dd... .ldd. ...l.', { d: 0xa59fb0, l: 0xfffdf4 }, 8, 34);
});
/** Grime for doors: worn by feet at the bottom, by hands around the height of the handle. */
const handled = (P) => { const n = P.cloud(16, 12, 2); P.glaze(0xb9a294, (x, y) => Math.max((y - 108) / 26, .75 - Math.hypot((Math.min(x, 63 - x) - 7) / 11, (y - 68) / 17) * .8) + n(x, y) * .45 - .22); };
paint('door_office', [64, 128], (P) => {
  const b = P.cloud(2.4, 34), h = P.cloud(30, 2.4), n = P.cloud(30, 40, 2), stile = (x) => x < 10 || x > 53; P.ramp(PAINTED, (x, y) => .74 + (stile(x) ? b(x, y) : h(x, y)) * .12 + n(x, y) * .06, { dither: .5 }); P.rect(10, 0, 1, 128, 0xd3cfd2).rect(53, 0, 1, 128, 0xd3cfd2);
  for (const [y, t] of [[9, 45], [63, 42]]) { P.rect(11, y, 42, t, 0xe4e1dc); mould(P, 11, y, 42, t, [[0x8f879e, 0xfffdf4], [0xbfbac4, 0xf2efe6], [0x9d96aa, 0xfaf8ef]]); mould(P, 18, y + 7, 28, t - 14, [[0xfffdf4, 0x9d96aa], [0xf4f1e8, 0xbfbac4]]); P.ramp(PAINTED, (x, v) => .8 + b(x, v) * .14, { x: 20, y: y + 9, w: 24, h: t - 18, dither: .5 }); }
  P.rect(5, 110, 54, 14, 0xc8c8d2).bevel(5, 110, 54, 14, 0xf7f6f0, 0x86829a); for (const x of [7, 53]) for (const y of [111, 118]) P.screw(x, y); P.line(20, 121, 34, 115, 0xf7f6f0).line(38, 118, 47, 113, 0xa9a7b8).line(24, 113, 30, 119, 0xa9a7b8);
  mould(P, 0, 0, 64, 128, [[0xfffdf4, 0x8f879e]]); handled(P); P.sprite('ww wm', { w: 0xc39a78, m: 0x9a7568 }, 52, 60).sprite('w. mw .w', { w: 0xc39a78, m: 0x9a7568 }, 10, 100);
});
paint('door_metal', [64, 128], (P) => {
  rust(P); const n = P.cloud(7, 6, 3), b = P.cloud(30, 40, 2), s = P.cloud(24, 2), bare = (x, y) => n(x, y) + (y > 100 ? (y - 100) / 90 : 0) + (Math.min(x, 63 - x, y) < 3 ? .2 : 0) > .88; coat(P, PAINTED, (x, y) => .68 + b(x, y) * .1 + s(x, y) * .05, bare); mould(P, 0, 0, 64, 128, [[0xfaf8ef, 0x7f778f]]);
  mould(P, 6, 6, 52, 50, [[0x8f879e, 0xfffdf4], [0xc8c4cc, 0xe8e5e0]]); mould(P, 6, 72, 52, 36, [[0x8f879e, 0xfffdf4], [0xc8c4cc, 0xe8e5e0]]); for (let y = 3; y < 128; y += 11) for (const x of [2, 60]) P.sprite('hm ml', { h: 0xffffff, m: 0xc8c4cc, l: 0x7f778f }, x, y);
  // steel band across the middle, a warning lozenge above it
  P.rect(1, 59, 62, 10, 0xa9a7b8).rect(1, 59, 62, 1, 0xf7f6f0).rect(1, 60, 62, 1, 0xd6d6dc).rect(1, 68, 62, 1, 0x5f5a74); for (const x of [5, 20, 40, 55]) P.screw(x, 62); for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const d = Math.abs(i) + Math.abs(j); if (d <= 9) P.px(32 + i, 30 + j, d > 8 ? 0x8a6a34 : d > 7 ? 0xf6d47a : d > 6 ? 0x433b58 : 0xe9b944); } P.sprite('.k. kkk kkk .k. .k. ... .k.', { k: 0x433b58 }, 31, 27);
  const m = P.mask(); for (let i = 0; i < 9; i++) m.run(P.r.int(4, 59), P.r.pick([56, 69, 108]), P.r.int(6, 20), .8); P.glaze(0xc48a66, m, { steps: 4 }); handled(P);
});
paint('door_glass', [64, 128], (P) => {
  P.clear(); const pane = (x, y) => x > 8 && x < 55 && ((y > 8 && y < 62) || (y > 71 && y < 108)), n = P.cloud(24, 24, 2);
  clearish(P, (x, y) => { if (!pane(x, y)) return null; const wire = wrap(x + y, 8) === 0 || wrap(x - y, 8) === 0, s = streak(x, y); return wire ? [0x8b93a3, 170] : y > 98 && n(x, y) > -.1 ? [0xcdbfae, 130] : s ? [0xf4fbf5, 118] : [0xb9d8d6, 70]; });
  const b = P.cloud(24, 24, 2), s = P.cloud(2, 20); P.ramp(R.steel, (x, y) => pane(x, y) ? null : .68 + b(x, y) * .1 + s(x, y) * .07, { dither: .5 }); for (const [y, h] of [[8, 55], [71, 38]]) mould(P, 7, y - 1, 50, h + 2, [[0x7f7992, 0xf7f6f0], [0x4f4964, 0xc8c8d2]]); mould(P, 0, 0, 64, 128, [[0xf7f6f0, 0x5f5a74]]);
  P.rect(5, 112, 54, 11, 0xc8c8d2).bevel(5, 112, 54, 11, 0xf7f6f0, 0x86829a); for (const x of [7, 53]) P.screw(x, 115); for (const x of [2, 58]) for (const y of [3, 64, 120]) P.screw(x, y);
  // the ghost of an old opening-hours notice
  P.rect(22, 20, 20, 24, 0xf1e5ca).bevel(22, 20, 20, 24, 0xfffaf0, 0xc2ad9c).rect(25, 23, 14, 3, 0xd1555c); for (const [y, w] of [[29, 12], [32, 14], [35, 9], [38, 13]]) P.rect(25, y, w, 1, 0x7a6a88); P.rect(29, 18, 6, 4, 0xdfe6da); P.glaze(0xb9a294, (x, y) => pane(x, y) ? 0 : (y - 108) / 26 + n(x, y) * .3); P.bleed(0x86829a);
});
paint('door_wood', [64, 128], (P) => {
  const V = P.grain({ pitch: 4.6, wave: 5, knots: 5, size: 2, up: true }), H = P.grain({ pitch: 4, wave: 3, knots: 1 }), E = [0, 12, 26, 38, 51, 64], t = E.map(() => P.r.range(-.1, .1)), brace = (x, y) => (y > 13 && y < 27) || (y > 97 && y < 111);
  P.ramp(R.wood, (x, y) => { let b = 0; while (E[b + 1] <= x) b++; const l = x - E[b], r = E[b + 1] - 1 - x; return l === 0 ? 0 : (l === 1 ? .2 : r === 0 ? -.2 : 0) + V(x + b * 17, y + b * 31) * .84 + t[b]; }, { dither: .45 }); P.glaze(0x8d6880, (x, y) => (y > 26 && y < 30) || (y > 110 && y < 114) ? .8 : 0, { dither: .3 });
  P.ramp(R.oak, (x, y) => { if (!brace(x, y)) return null; const k = y < 60 ? y - 14 : y - 98; return k === 0 ? 1 : k === 12 ? .04 : x < 2 || x > 61 ? .3 : H(x, y) * .74 + .2; }, { dither: .45 });
  for (const y of [18, 102]) { P.rect(0, y, 40, 5, 0x67627d).rect(0, y, 40, 1, 0xcbc8cf).rect(0, y + 4, 40, 1, 0x383350).disc(42, y + 2, 3, 0x67627d).px(41, y, 0xcbc8cf).px(40, y + 1, 0xcbc8cf).px(42, y + 2, 0x383350).rect(0, y + 5, 42, 1, 0x7a5250); for (const x of [6, 18, 30]) P.screw(x, y, 0xe8e5ea, 0x9a94a8, 0x383350); }
  for (const x of [54, 58]) for (const y of [17, 101]) P.px(x, y, 0x5a4052).px(x, y + 1, 0xf6e6c4).px(x, y + 6, 0x5a4052).px(x, y + 7, 0xf6e6c4); P.crack(33, 40, 22, 1.55, 0x5f3e4c, 0xf0d3a2, 0, .25); P.glaze(0xa4ac84, (x, y) => (y - 112) / 22 + V(x, y) * .2); handled(P); mould(P, 0, 0, 64, 128, [[0xf0d3a2, 0x5f3e4c]]);
});
