// The building itself: floors, walls, ceilings. Room surfaces are 128 px for 2 m (the builder's default), so 64 px is a metre everywhere.
import { paint } from '../textures.js';
/** Shared colour ramps, dark to light. Shadows lean to violet and lights to manila: it makes a hundred textures look like one game. */
export const R = {
  lino: [0x9c8782, 0xbda894, 0xd5c3a9, 0xe6d8be, 0xf4ead4], linoDark: [0x6f6480, 0x887b94, 0x9d90a4, 0xb0a3b2, 0xc6bac2],
  bone: [0xa79a9c, 0xc6baaf, 0xdbd1c2, 0xeae2d3, 0xf7f1e4], white: [0x9a93aa, 0xbdb8c4, 0xd6d2d6, 0xe8e5e2, 0xf8f6ee],
  concrete: [0x746c80, 0x918a97, 0xaba5aa, 0xc0bbb9, 0xd2cec6, 0xe3dfd3], wood: [0x7d5048, 0xa3724e, 0xc3935f, 0xd9b27b, 0xeccf9e],
  oak: [0x7a5250, 0xa3745e, 0xc4976f, 0xdab68a, 0xecd3a8], earth: [0x5d4552, 0x7d6060, 0x9d7d6d, 0xba9a80, 0xd2b697],
  green: [0x3f5a56, 0x587a58, 0x7c9a5c, 0xa2b968, 0xc8d582], steel: [0x5f5a74, 0x86829a, 0xa9a7b8, 0xc8c8d2, 0xe2e3e6, 0xf7f6f0],
};
const wrap = (a, m) => ((a % m) + m) % m, tones = (P, n, k) => Array.from({ length: n }, () => P.r.range(-k, k));

// ------------------------------------------------------------------ floors
/** Half-metre vinyl tiles, laid quarter-turned so the marbling runs across, then along. */
function lino(P, { dark = R.lino, seam = 0xa08c86, worn = 0 } = {}) {
  const across = P.cloud(26, 5, 2), along = P.cloud(5, 26, 2), t = tones(P, 16, .06), odd = (x, y) => ((x >> 5) + (y >> 5)) & 1;
  const body = (x, y) => { const n = (odd(x, y) ? across : along)(x, y); return .66 + t[(y >> 5) * 4 + (x >> 5)] + (n > .34 ? .2 : n < -.36 ? -.22 : n * .12); };
  P.ramp(R.lino, (x, y) => odd(x, y) ? null : body(x, y), { dither: .5 }).ramp(dark, (x, y) => odd(x, y) ? body(x, y) : null, { dither: .5 });
  for (let i = 0; i < 128; i += 32) P.rect(0, i, 128, 1, seam).rect(i, 0, 1, 128, seam);
  // lit lip under each seam, broken where feet have polished it, dirt packed in the corners
  P.glaze(0xffffff, (x, y) => ((x & 31) === 1 || (y & 31) === 1) && P.r() < .72 ? .55 : 0, { steps: 2, cover: true }); P.glaze(0x8d7f92, (x, y) => { const a = x & 31, b = y & 31, d = Math.min(a, 32 - a) + Math.min(b, 32 - b); return d < 5 ? .9 - d * .16 : 0; });
  for (let i = 0; i < 5 + worn * 7; i++) { let x = P.r() * 128, y = P.r() * 128, a = P.r() * 6.3; const n = P.r.int(4, 11), k = P.r.range(-.12, .12); for (let j = 0; j < n; j++) { P.px(Math.floor(x), Math.floor(y), j % 3 || n < 7 ? 0x8a7c8c : 0xa99aa0); x += Math.cos(a); y += Math.sin(a); a += k; } }
}
paint('lino', 128, (P) => lino(P));
paint('lino_check', 128, (P) => lino(P, { dark: R.linoDark, seam: 0x8c7f8e }));
paint('lino_worn', 128, (P) => {
  lino(P, { worn: 1 }); const grime = P.cloud(40, 40, 3); P.glaze(0xa8927e, (x, y) => (grime(x, y) - .12) * 1.5);
  // corners broken off, the combed glue shows underneath
  const rag = P.cloud(6), B = [[1, 0, 0, 0, 27], [3, 2, 31, 0, 15], [2, 3, 0, 31, 19], [0, 2, 31, 31, 12], [1, 1, 0, 31, 9]];
  const hole = (x, y) => { x = wrap(x, 128); y = wrap(y, 128); return B.some(([i, j, cx, cy, r]) => x >> 5 === i && y >> 5 === j && Math.abs((x & 31) - cx) + Math.abs((y & 31) - cy) * .8 + rag(x, y) * 4 < r); }; P.scan((a, o, x, y) => { if (!hole(x, y)) return; const c = !hole(x, y - 1) || !hole(x - 1, y) ? 0x5c4a58 : (x + (y >> 3)) % 4 < 2 ? 0x8a705f : 0xa3856c; a[o] = c >> 16; a[o + 1] = c >> 8 & 255; a[o + 2] = c & 255; });
  P.scan((a, o, x, y) => { if (!hole(x, y) && (hole(x, y - 1) || hole(x - 1, y))) { a[o] = 250; a[o + 1] = 243; a[o + 2] = 226; } });
  P.crack(70, 20, 34, .7, 0x8a7678, 0xf6ecd6).crack(20, 100, 24, -.4, 0x8a7678, 0xf6ecd6).crack(110, 98, 20, 1.9, 0x8a7678, 0xf6ecd6);
});
paint('terrazzo', 128, (P) => {
  const cols = [[0xdd9880, 0xeab49a], [0x8f82a4, 0xaa9fba], [0x9fb8a8, 0xbbd0bf], [0xe0b768, 0xefd08c], [0xfaf6ea, 0xffffff], [0xbfae9f, 0xd2c4b4], [0x6f6484, 0x887c9c]], n = P.cloud(20, 20, 2), used = P.mask();
  P.ramp([0xddd0c2, 0xe8dece, 0xf1e9da], (x, y) => .55 + n(x, y) * .5); for (let i = 0; i < 260; i++) P.px(P.r.int(0, 127), P.r.int(0, 127), P.r.pick([0xc5b5a8, 0xb3a5b4, 0xfdf9ee, 0xd8a48c]));
  for (let i = 0; i < 700; i++) {
    const r = i < 90 ? P.r.range(3.4, 5.4) : P.r.range(1.4, 2.8), cx = P.r() * 128, cy = P.r() * 128, k = P.r.int(4, 6), a0 = P.r() * 6, S = Array.from({ length: k }, (_, j) => [Math.cos(a0 + j / k * 6.283), Math.sin(a0 + j / k * 6.283), r * P.r.range(.5, .95)]), pts = []; let ok = true;
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (S.every(([a, b, d]) => x * a + y * b < d)) { pts.push([x, y]); if (used(cx + x, cy + y)) ok = false; } if (!ok) continue;
    const [c, l] = P.r.pick(cols); for (const [x, y] of pts) { P.px(Math.floor(cx + x), Math.floor(cy + y), x + y < -r * .35 ? l : c); for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) used.put(cx + x + a, cy + y + b); }
  }
  for (const i of [0, 64]) P.rect(0, i, 128, 1, 0xf3d084).rect(0, i + 1, 128, 1, 0xb98a48).rect(i, 0, 1, 128, 0xf3d084).rect(i + 1, 0, 1, 128, 0xb98a48); P.glaze(0xcdbcae, (x, y) => n(x + 40, y + 9) - .3, { steps: 2 });
});
paint('tile_small', 128, (P) => {
  const n = P.cloud(30, 30, 2); P.fill(0xb3a7ae);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const x = i * 8, y = j * 8, acc = (i % 4 === 0 && j % 4 === 0) || (i % 4 === 2 && j % 4 === 2), [m, h, l] = acc ? P.r.pick([[0x7f7396, 0xa89fba, 0x625678], [0x77708f, 0x9d95b2, 0x5b5273]]) : P.r.pick([[0xe9e2d3, 0xfaf6ea, 0xcfc4b9], [0xe9e2d3, 0xfaf6ea, 0xcfc4b9], [0xe0d7c9, 0xf3ecdd, 0xc5b9b0], [0xf0eadc, 0xfefbf2, 0xd7cdc0]]);
    P.rect(x + 1, y + 1, 7, 7, m).bevel(x + 1, y + 1, 7, 7, h, l); for (const [a, b] of [[1, 1], [7, 1], [1, 7], [7, 7]]) P.px(x + a, y + b, a + b === 2 ? m : 0xb3a7ae); P.px(x + 3, y + 3, h); if (P.r.chance(.12)) P.px(x + P.r.int(3, 6), y + P.r.int(3, 6), l);
  }
  P.glaze(0xa594a0, (x, y) => (x & 7) === 0 || (y & 7) === 0 ? n(x, y) * 1.6 : n(x, y) * .7 - .38);
});
/** Octagons with little dark diamonds between them. Half-metre pitch. */
function octagons(P, cracked) {
  const t = tones(P, 16, .07), n = P.cloud(34, 34, 2), D = 7, near = (v) => Math.min(v & 31, 32 - (v & 31));
  P.ramp(R.bone, (x, y) => { const a = near(x), b = near(y), k = a + b; if (k <= D || !a || !b) return null; const lx = x & 31, ly = y & 31, e = Math.min(a, b, (k - D) * .71), lit = (lx < 16 && a === e) || (ly < 16 && b === e) || (e === (k - D) * .71 && lx + ly < 32); return e < 1.6 ? (lit ? 1 : .32) : .72 + t[(y >> 5) * 4 + (x >> 5)] + ((lx + ly > 18 && lx + ly < 25) || (lx + ly > 28 && lx + ly < 31) ? .16 : 0) + n(x, y) * .1; }, { dither: .5 });
  P.scan((a, o, x, y) => { const p = near(x), q = near(y), k = p + q; if (k > D && p && q) return; const c = k < D - 1 ? ((x & 31) + (y & 31) < 32 && k > D - 3 && ((x & 31) > 16 || (y & 31) > 16 || k) && ((y & 31) > 16) ? 0x9d92b0 : k < 3 ? 0x5a4e70 : 0x6c6082) : 0x9d8f98; a[o] = c >> 16; a[o + 1] = c >> 8 & 255; a[o + 2] = c & 255; a[o + 3] = 255; });
  P.glaze(0xb7a69d, (x, y) => near(x) < 2 || near(y) < 2 ? n(x + 50, y + 20) + .2 : (n(x + 50, y + 20) - .42) * .7);
  if (!cracked) return;
  const bed = P.cloud(5), hole = (x, y) => (x >> 5) === 2 && (y >> 5) === 1 && near(x) + near(y) > D && near(x) && near(y) || ((x - 30) ** 2 + (y - 104) ** 2 < 52 + bed(x, y) * 40);
  P.ramp([0x5f5266, 0x7d6c74, 0x9a8582, 0xb39c90], (x, y) => hole(x, y) ? (!hole(x, y - 2) || !hole(x - 2, y) ? 0 : .55 + bed(x, y) * .3 + ((x + y) % 6 < 2 ? .25 : 0)) : null);
  P.crack(3, 8, 40, .6, 0x7d6c78, 0xfffaf0, .1, .35).crack(104, 66, 56, 1.8, 0x7d6c78, 0xfffaf0, .08, .35).crack(36, 92, 40, -.5, 0x7d6c78, 0xfffaf0, .1, .35).crack(100, 28, 27, -1, 0x7d6c78, 0xfffaf0, .1, .35).glaze(0xab968a, (x, y) => (n(x + 9, y + 77) - .16) * 1.2);
}
paint('tile_floor', 128, (P) => octagons(P)); paint('tile_cracked', 128, (P) => octagons(P, true));
paint('parquet', 128, (P) => {
  const H = P.grain({ pitch: 4, wave: 4, knots: 3, size: 1.8 }), V = P.grain({ pitch: 4, wave: 4, knots: 3, size: 1.8, up: true }), t = tones(P, 512, .13), s = tones(P, 512, 60);
  const at = (x, y) => { const cx = x >> 3, cy = y >> 3, k = wrap(cx - cy, 8), h = k < 4; return h ? { id: wrap(cy, 16) * 16 + wrap(cx - k, 16), a: k * 8 + (x & 7), b: y & 7, h } : { id: 256 + wrap(cy - 7 + k, 16) * 16 + wrap(cx, 16), a: (7 - k) * 8 + (y & 7), b: x & 7, h }; };
  P.ramp(R.oak, (x, y) => { const q = at(x, y), g = (q.h ? H : V)(x + s[q.id], y + s[511 - q.id]); return q.b === 7 || q.a === 31 ? 0 : (q.b === 0 || q.a === 0 ? .16 : 0) + g * .8 + (q.h ? .1 : -.08) + t[q.id]; }, { dither: .45 });
  P.glaze(0xffe9c4, (x, y) => { const q = at(x, y); return q.b === 3 && q.a > 5 && q.a < 26 && t[q.id] > .04 ? .3 : 0; }, { cover: true });
});
/** Floorboards along v, no two the same: [first pixel of each board], joints with a pair of nails at each end. */
const BOARDS = [0, 17, 32, 49, 63, 80, 97, 111, 128];
function boards(P, cols, { gap = 0x59394a, lift = .18, tone = .12, nails = true, paint: coat = null } = {}) {
  const g = P.grain({ pitch: 5.5, wave: 6, knots: 4, size: 2.4, up: true }), J = BOARDS.slice(0, 8).map((_, i) => i % 3 === 1 ? [P.r.int(4, 40), P.r.int(68, 104)] : [P.r.int(8, 120)]), t = tones(P, 32, tone), s = tones(P, 32, 60);
  const of = (x, y) => { x = wrap(x, 128); y = wrap(y, 128); let b = 0; while (BOARDS[b + 1] <= x) b++; const j = J[b]; let q = 0; while (q < j.length && j[q] <= y) q++; return { b, id: b * 2 + q % j.length, l: x - BOARDS[b], r: BOARDS[b + 1] - 1 - x, j: Math.min(...j.map((k) => wrap(y - k, 128))), k: Math.min(...j.map((k) => wrap(k - 1 - y, 128))) }; };
  P.ramp(cols, (x, y) => { const q = of(x, y); return q.l === 0 || q.j === 0 ? 0 : (q.l === 1 || q.j === 1 ? lift : q.r === 0 || q.k === 0 ? -.2 : 0) + g(x + s[q.id], y + s[q.id + 9]) * .86 + t[q.id]; }, { dither: .45 });
  P.scan((a, o, x, y) => { const q = of(x, y); if (q.l && q.j) return; a[o] = gap >> 16; a[o + 1] = gap >> 8 & 255; a[o + 2] = gap & 255; }); coat?.(of);
  if (nails) J.forEach((j, b) => { for (const y of j) for (const x of [BOARDS[b] + 4, BOARDS[b + 1] - 5]) for (const d of [-5, 4]) P.sprite('dk kl', { d: 0x6a5668, k: 0x8d7a84, l: 0xf3e2c0 }, x, y + d); }); return of;
}
paint('planks', 128, (P) => { boards(P, R.wood); const n = P.cloud(30, 60, 2); P.glaze(0xf0d6a8, (x, y) => (n(x, y) - .3) * .8, { cover: true, steps: 3 }).glaze(0xc09c86, (x, y) => (n(x + 64, y + 30) - .3) * 1.1); });
paint('planks_painted', 128, (P) => {
  const n = P.cloud(4.5, 20, 2), brush = P.cloud(2.2, 40), wear = P.cloud(40, 40, 2);
  boards(P, R.wood, { nails: true, paint: (of) => {
    const bare = (x, y) => { const q = of(x, y), e = Math.min(q.l - 1, q.r, q.j - 1, q.k); return n(x, y) * .8 + wear(x, y) * .5 - Math.min(e, 7) * .09 > .27 || e < 0; };
    P.ramp([0xb9adba, 0xd5ccca, 0xe7e0d6, 0xf4efe3, 0xfffbf0], (x, y) => { if (bare(x, y)) return null; if (bare(x, y - 1) || bare(x - 1, y)) return 1; if (bare(x, y + 1) || bare(x + 1, y)) return .12; return .62 + brush(x, y) * .3 + wear(x + 30, y) * .1; }, { dither: .4 });
  } });
});
paint('carpet', 128, (P) => {
  const n = P.cloud(40, 40, 2), v = P.cloud(7, 7), row = tones(P, 32, 2);
  // each tuft is a little comma: lit crown, body, shadow at its foot. Woven in: small lozenges, half a metre apart
  const motif = (x, y) => { const a = Math.abs(((x + ((y >> 5) & 1) * 16) & 31) - 16), b = Math.abs((y & 31) - 16), d = a + b; return d < 2 ? .1 : d < 4 ? -.34 : d === 6 ? -.2 : 0; };
  P.ramp([0x8a7ca2, 0xa99cba, 0xc4b9d0, 0xdad2e0, 0xeee8ee], (x, y) => { const c = x >> 2, Y = wrap(y + (c & 1) * 2 + (row[c] > 1.2 ? 1 : 0), 128), a = x & 3, b = Y & 3, t = b === 0 ? (a === 1 || a === 2 ? .24 : -.06) : b === 1 ? (a === 1 ? .13 : a === 3 ? -.16 : 0) : b === 2 ? (a === 2 ? .05 : -.05) : (a === 0 || a === 3 ? -.26 : -.1); return .66 + t + motif(x, y) + v(x, y) * .07 + n(x, y) * .07; }, { dither: .3 });
  for (let i = 0; i < 22; i++) { const x = P.r.int(0, 127), y = P.r.int(0, 127); P.px(x, y, P.r.pick([0xf8f2e4, 0x8a7ca0, 0xe8c8b0])); if (P.r.chance(.4)) P.px(x + 1, y + P.r.int(0, 1), 0xf3ecdf); }
});
paint('carpet_diamond', 128, (P) => {
  const C = [[0x9c6f86, 0xb88b9c], [0xc79aa4, 0xdab4b6], [0xeed8bd, 0xf9ebd3], [0xd9826f, 0xeba088], [0x6f5380, 0x8a6c98]], n = P.cloud(40, 40, 2);
  P.scan((a, o, x, y) => { const p = Math.abs(((x & 63) - 31.5)), q = Math.abs(((y & 63) - 31.5)), d = p + q, e = 63 - d, k = d < 31.5 ? d : e, inner = d < 31.5; const i = k < 4 ? 3 : k < 8 ? 2 : k < 11 ? 4 : k > 29 ? 2 : k > 27 ? 4 : inner ? (k > 18 && k < 21 ? 3 : 1) : (k > 18 && k < 21 ? 2 : 0);
    const loop = ((x + (y >> 1)) & 1) ^ (y & 1 && (x & 3) === 0 ? 1 : 0), c = C[i][loop ? 1 : 0]; a[o] = c >> 16; a[o + 1] = c >> 8 & 255; a[o + 2] = c & 255; a[o + 3] = 255; });
  P.glaze(0xcab8c0, (x, y) => (n(x, y) - .2) * 1.1);
});
paint('carpet_office', 128, (P) => {
  const n = P.cloud(30, 30, 2), t = tones(P, 4, .05), f = tones(P, 256, 1);
  const q = (x, y) => { const h = ((x >> 6) + (y >> 6)) & 1; return h ? [y & 63, x & 63] : [x & 63, y & 63]; };
  P.ramp([0x8b8399, 0xa59dae, 0xbdb6c0, 0xd2ccd0, 0xe4dfdc], (x, y) => { const [a, b] = q(x, y), i = (y >> 6) * 2 + (x >> 6); return a === 0 || b === 0 ? .06 : .56 + t[i] + (a & 1 ? .13 : -.13) + (f[(a * 7 + (b >> 2) * 13 + i * 31) & 255] > .72 ? .2 : f[(a * 11 + (b >> 2) * 5 + i * 17) & 255] < -.78 ? -.22 : 0) + n(x, y) * .1; }, { dither: .35 });
  // coloured flecks lie along the pile, as if somebody had thought it would look cheerful
  for (let i = 0; i < 90; i++) { const x = P.r.int(0, 127), y = P.r.int(0, 127), h = ((x >> 6) + (y >> 6)) & 1, c = P.r.pick([0xd9a85a, 0xd98a78, 0x7fa9a4, 0x8272a6]); if ((x & 63) > 58 || (y & 63) > 58 || !(x & 63) || !(y & 63)) continue; for (let k = 0; k < P.r.int(2, 4); k++) P.px(h ? x + k : x, h ? y : y + k, c); }
});
/** Poured floor: trowelled patches of tone with hard edges, air holes, a hairline or two. */
function slab(P, cols = R.concrete, k = 1) {
  const n = P.cloud(38, 26, 3), m = P.cloud(12, 7, 2), sw = P.cloud(60, 60);
  P.ramp(cols, (x, y) => { const a = n(x, y), t = Math.sin((x * .7 + y + sw(x, y) * 26) * .39); return .63 + (a > .2 ? .13 : a < -.24 ? -.13 : 0) * k + m(x, y) * .09 + (t > .93 ? .1 : 0); }, { dither: .7 });
  for (let i = 0; i < 46; i++) { const x = P.r.int(0, 127), y = P.r.int(0, 127), b = P.r.chance(.25); P.px(x, y, cols[0]); if (b) P.px(x + 1, y, cols[1]).px(x, y + 1, cols[1]); P.px(x + (b ? 1 : 0), y + 1 + (b ? 1 : 0), cols[5] ?? cols[4]); }
}
paint('concrete', 128, (P) => { slab(P); P.crack(18, 30, 46, .5, 0x7d7484, 0xe6e1d6, .03, .6).crack(96, 88, 30, 2, 0x857c8a, 0xe2ddd4, 0, .6); const o = P.cloud(30, 30, 2); P.glaze(0xc3bac0, (x, y) => (o(x, y) - .34) * 1.1); });
paint('concrete_painted', 128, (P) => {
  slab(P); const n = P.cloud(11, 11, 3), w = P.cloud(44, 44, 2), sc = P.cloud(30, 3), line = (x) => x >= 57 && x < 71, bare = (x, y) => n(x, y) + w(x, y) * .7 + Math.max(0, sc(x, y) - .5) * 1.2 > (line(x) ? .36 : .56);
  const coat = [0xb7b4b4, 0xd0cdc6, 0xe2dfd4, 0xefebdf], mus = [0xa9782f, 0xcc982f, 0xe2b244, 0xf3cf74]; for (const [c, on] of [[coat, (x) => !line(x)], [mus, line]]) P.ramp(c, (x, y) => { if (!on(x) || bare(x, y)) return null; if (bare(x, y - 1) || bare(x - 1, y)) return 1; if (bare(x, y + 1) || bare(x + 1, y)) return 0; return .6 + w(x + 40, y + 9) * .22 + (sc(x, y) > .4 ? .12 : 0); }, { dither: .6 });
  P.scan((a, o, x, y) => { if ((x === 56 || x === 71) && !bare(x, y)) { a[o] *= .78; a[o + 1] *= .75; a[o + 2] *= .8; } });
  // tyre and trolley marks run along the line
  const t = P.cloud(2.5, 40, 2), r = P.cloud(20, 30); P.glaze(0x9c90a0, (x, y) => { const d = Math.min(Math.abs(x - 26 - r(1, y) * 3), Math.abs(x - 100 - r(60, y) * 3)); return d < 5 ? t(x, y) * .9 - d * .05 + .1 : 0; });
});
paint('grate', 64, (P) => {
  P.clear(); const s = R.steel, bar = (x, y, w, h, up) => { P.rect(x, y, w, h, s[2]); if (up) P.rect(x, y, 1, h, s[4]).rect(x + w - 1, y, 1, h, s[0]); else P.rect(x, y, w, 1, s[4]).rect(x, y + h - 1, w, 1, s[0]); };
  for (let i = 0; i < 64; i += 16) { bar(0, i + 6, 64, 3, false); } for (let i = 0; i < 64; i += 8) { bar(i + 2, 0, 4, 64, true); for (let j = 1; j < 64; j += 4) P.px(i + 3, j, s[5]).px(i + 4, j + 1, s[1]); }
  for (let i = 0; i < 64; i += 8) for (let j = 0; j < 64; j += 16) P.rect(i + 2, j + 6, 4, 3, s[3]).rect(i + 2, j + 6, 4, 1, s[5]).rect(i + 2, j + 9, 4, 1, s[0]);
  const n = P.cloud(16, 16, 2); P.glaze(0xc98a62, (x, y) => (n(x, y) - .2) * 1.5); P.bleed(0x6a6480);
});
paint('marble', 128, (P) => {
  const n = P.cloud(30, 30, 3), m = P.cloud(16, 16, 2), off = tones(P, 16, 64), t = tones(P, 4, .06); const vein = (x, y, i, f, w) => { const a = i & 1 ? 1 : -1, u = (x * .8 + y * a + off[i]) / f + n(x + off[i + 4], y + off[i + 8]) * w; return Math.abs(u - Math.round(u)) * f; };
  P.ramp([0x9588a8, 0xb9aec0, 0xd8d0d6, 0xebe6e2, 0xf8f4ec], (x, y) => { const i = (y >> 6) * 2 + (x >> 6), a = x & 63, b = y & 63; if (!a || !b) return .22; if (a === 1 || b === 1) return 1; const v = vein(x, y, i, 58, .62), u = vein(x + 31, y + 17, i + 4, 27, .9); return (v < 1 ? .1 : v < 2.6 ? .42 : v < 6 ? .68 : u < .7 ? .5 : .86) + t[i] + m(x, y) * .1; }, { dither: .55 });
  P.scan((a, o, x, y) => { const i = (y >> 6) * 2 + (x >> 6), v = vein(x + 5, y + 2, i, 58, .62); if ((x & 63) > 1 && (y & 63) > 1 && v < .55 && m(x + 9, y) > .1) { a[o] = 226; a[o + 1] = 184; a[o + 2] = 138; } });
});
paint('rubber_mat', 128, (P) => {
  const n = P.cloud(30, 30, 2), f = P.cloud(3, 3); P.ramp([0x4f4a62, 0x625c76, 0x767089, 0x8a849b, 0xa7a1b2], (x, y) => { const c = (x & 15) - 7.5, d = (y & 15) - 7.5, r = Math.hypot(c, d), l = (-c - d) / (r + .01); return r < 3.6 ? .66 + f(x, y) * .08 : r < 5.3 ? .6 + l * .34 : r < 6.6 ? .3 - l * .16 : .34 + f(x, y) * .1; }, { dither: .5 });
  P.glaze(0xcabfbe, (x, y) => { const r = Math.hypot((x & 15) - 7.5, (y & 15) - 7.5); return r > 6 ? (n(x, y) - .05) * 1.1 : 0; }, { cover: true });
  for (let i = 0; i < 4; i++) { const x = P.r.int(0, 7) * 16 + 7, y = P.r.int(0, 7) * 16 + 7; P.px(x - 1, y, 0x4f4a62).px(x, y + 1, 0x4f4a62).px(x + 1, y + 1, 0xb5afbe); }
});
/** Pebbles by the hundred. sets = [[dark, mid, light], ...]; gap = colour between them, fit = how much of each cell the stone fills. */
function pebbles(P, sets, { size = 9, gap = 0x5a4c60, gap2 = 0x75657a, fill = 1, round = .5 } = {}) {
  const C = P.cells(size, size * .86, .95), k = Array.from({ length: C.count }, () => [P.r.pick(sets), P.r() * .22 - .11, P.r() < fill]), n = P.cloud(6, 6);
  return P.scan((a, o, x, y) => { const c = C(x, y), [ramp, t, on] = k[c.i], e = c.e - n(x, y) * .5; if (!on) return; let v; if (e < .75) v = c.y > 0 ? gap : gap2; else { const l = (-c.x * .6 - c.y * .8) / size * 1.7 + t + (e < 1.6 ? (c.y > 0 ? -.35 : .12) : 0) + Math.min(e / size, .3) * round; v = ramp[l > .3 ? 3 : l > .02 ? 2 : l > -.28 ? 1 : 0]; } a[o] = v >> 16; a[o + 1] = v >> 8 & 255; a[o + 2] = v & 255; a[o + 3] = 255; });
}
paint('gravel', 128, (P) => {
  P.fill(0x7a6b7c); pebbles(P, [[0x837a8e, 0xa49caa, 0xc3bdc2, 0xe2ddd8], [0x8d7d80, 0xb09f99, 0xcfc0b3, 0xeadfcd], [0x9a7f7c, 0xbd9f90, 0xd8bfa8, 0xf0dfc6], [0x79728c, 0x968fa6, 0xb4afbf, 0xd5d1d8]], { size: 8.6 });
});
paint('asphalt', 128, (P) => {
  const n = P.cloud(30, 30, 2), g = P.cloud(2.2, 2.2); P.ramp([0x57516a, 0x69627a, 0x7b748a, 0x8f889a], (x, y) => .45 + g(x, y) * .34 + n(x, y) * .14, { dither: .25 });
  for (let i = 0; i < 420; i++) { const x = P.r.int(0, 127), y = P.r.int(0, 127), c = P.r.pick([[0xb8b1b8, 0x4c465f], [0xa39bab, 0x4c465f], [0xcbc2be, 0x544d66], [0xa88f92, 0x4c465f]]); P.px(x, y, c[0]); if (P.r.chance(.5)) P.px(x + 1, y, c[0]); P.px(x, y + 1, c[1]); }
  // a crack somebody filled with tar
  const T = (x, y, l, a) => { let b = 0; for (let i = 0; i < l; i++) { b = b * .85 + (P.r() - .5) * 1.1; x += Math.cos(a + b); y += Math.sin(a + b); const X = Math.floor(x), Y = Math.floor(y); P.px(X, Y, 0x453f5a).px(X + 1, Y, 0x3e3853).px(X, Y + 1, 0x453f5a).px(X + 1, Y + 1, 0x3e3853).px(X + 2, Y + 1, 0x857d92); if (i % 7 < 2) P.px(X, Y, 0x776f8c); } }; T(10, 20, 74, .35); T(60, 52, 50, 1.9);
  P.glaze(0xd0c6c4, (x, y) => (n(x + 60, y + 60) - .3) * .7, { cover: true, steps: 3 });
});
const FOOT = '.dd.dd.dd. dmmdmmdmmd dmmdmmdmmd .mm.mm.mm. ..l..l..l.';
paint('dirt', 128, (P) => {
  const n = P.cloud(26, 22, 3), g = P.cloud(4, 3.4, 2); P.ramp(R.earth, (x, y) => .52 + n(x, y) * .24 + g(x, y) * .3, { dither: .45 });
  pebbles(P, [[0x7c6664, 0x9c8276, 0xbd9f88, 0xdac2a4], [0x7d7280, 0x9c919a, 0xbbb1b2, 0xd9d1cb], [0x70555a, 0x8f7068, 0xb08d78, 0xcfae92]], { size: 11, gap: 0x57404e, gap2: 0x8a6c62, fill: .2, round: .7 });
  // roots
  for (const [x, y, l, a] of [[14, 40, 40, .3], [80, 96, 34, -.5], [70, 14, 26, 1.2]]) { let X = x, Y = y, b = 0; for (let i = 0; i < l; i++) { b = b * .8 + (P.r() - .5); X += Math.cos(a + b); Y += Math.sin(a + b); if (i % 13 > 10) continue; P.px(Math.floor(X), Math.floor(Y), 0xb48a70).px(Math.floor(X), Math.floor(Y) + 1, 0x5a4250); } }
});
paint('dirt_path', 128, (P) => {
  const n = P.cloud(40, 26, 3), g = P.cloud(7, 4, 2); P.ramp([0x8f7168, 0xa88878, 0xc0a088, 0xd5b89a, 0xe6d0b0], (x, y) => .6 + n(x, y) * .2 + g(x, y) * .13, { dither: .55 });
  pebbles(P, [[0x9a8074, 0xb59a88, 0xd0b69c, 0xeed9b9], [0x9a8f98, 0xb5abae, 0xcfc7c2, 0xebe5da]], { size: 13, gap: 0x806460, gap2: 0xa58675, fill: .13, round: .7 });
  for (const [x, y] of [[14, 12], [34, 36], [74, 58], [96, 84], [20, 98], [58, 112], [104, 24]]) P.sprite(FOOT, { d: 0x8a6d68, m: 0xa98a78, l: 0xf0dcbc }, x, y, P.r.chance(.5));
  P.crack(50, 10, 30, 1, 0x8d7069, 0xeedab8, .1).crack(110, 60, 30, 2, 0x8d7069, 0xeedab8, .1).crack(6, 62, 26, .2, 0x8d7069, 0xeedab8, .1);
});
/** Blades drawn back to front, each one dark at the root and light at the tip. */
function blades(P, cols, n, { min = 4, max = 9, lean = .5, base } = {}) {
  const m = P.cloud(30, 30, 2); P.ramp(base ?? cols.slice(0, 3), (x, y) => .45 + m(x, y) * .5, { dither: .7 });
  const S = Array.from({ length: n }, () => [P.r() * 128, P.r() * 128]).sort((a, b) => a[1] - b[1]);
  for (const [x, y] of S) { const k = P.r.int(2, 4), tone = m(x, y); for (let q = 0; q < k; q++) { const l = P.r.int(min, max), a = (q - (k - 1) / 2) * lean + P.r.range(-.2, .2), x0 = x + q - k / 2; for (let i = 0; i < l; i++) { const t = i / l; P.px(Math.floor(x0 + a * i * (.4 + t * .8)), Math.floor(y - i), cols[Math.max(0, Math.min(cols.length - 1, Math.round(t * (cols.length - 1.4) + tone * .9 + (q === 0 ? .4 : 0))))]); } } }
}
paint('grass', 128, (P) => {
  blades(P, [0x4a6a5c, 0x5f8560, 0x7fa265, 0xa2bd6e, 0xc9d885, 0xe6eba6], 520);
  for (let i = 0; i < 9; i++) P.sprite(P.r.pick(['.w. wyw .w.', 'w.w .y. w.w', '.pp pyp pp.']), { w: 0xfbf4e2, y: 0xe6b444, p: 0xf0b0b4 }, P.r.int(0, 127), P.r.int(0, 127));
});
paint('moss', 128, (P) => {
  const C = P.cells(15, 13, .95), n = P.cloud(24, 24, 2), g = P.cloud(2.4, 2.4), k = tones(P, C.count, .13);
  P.ramp([0x355250, 0x4b6c58, 0x6c8c58, 0x93ac5e, 0xbccb74, 0xdde397], (x, y) => { const c = C(x, y); return .42 + k[c.i] + Math.min(c.e, 5) * .05 - c.y * .026 - c.x * .012 + g(x, y) * .16 + n(x, y) * .1 - (c.e < 1 ? .2 : 0); }, { dither: .75 });
  for (let i = 0; i < 40; i++) { const x = P.r.int(0, 127), y = P.r.int(0, 127); P.px(x, y, 0xe89a62).px(x, y + 1, 0xb87a56).px(x, y + 2, 0x7f7a50); }
});

// ------------------------------------------------------------------ walls
const PLASTER = [0xb9aeb2, 0xcfc6c1, 0xe0d8cd, 0xebe5d9, 0xf7f2e6];
/** Hand-trowelled wall: overlapping sweeps with a lit ridge where the trowel lifted. Quiet enough for a whole room. */
function plaster(P) {
  const n = P.cloud(34, 20, 2), m = P.cloud(50, 50), T = Array.from({ length: 34 }, () => [P.r() * 128, P.r() * 128, P.r.range(12, 26), P.r.range(5, 10), P.r.range(-.7, .7), P.r()]);
  const lay = (x, y) => { let k = 0, e = 9; for (const [cx, cy, a, b, t, id] of T) { const dx = wrap(x - cx + 64, 128) - 64, dy = wrap(y - cy + 64, 128) - 64, u = dx * Math.cos(t) + dy * Math.sin(t), v = dy * Math.cos(t) - dx * Math.sin(t) + u * u * .012, d = (u / a) ** 2 + (v / b) ** 2; if (d < 1) { k = id; e = v > 0 ? (1 - Math.sqrt(d)) * b : 9; } } return [k, e]; };
  P.ramp(PLASTER, (x, y) => { const [k, e] = lay(x, y); return .68 + (k - .5) * .12 + n(x, y) * .1 + m(x, y) * .06 + (e < 1 ? -.2 : e < 2 ? .2 : 0); }, { dither: .55 });
  for (let i = 0; i < 26; i++) { const x = P.r.int(0, 127), y = P.r.int(0, 127); P.px(x, y, 0xb9aeb2).px(x + 1, y + 1, 0xf7f2e6); }
}
const drips = (P, m, n, len = 40, v = .8) => { for (let i = 0; i < n; i++) { const x = P.r.int(0, 127), y = P.r.int(0, 127), l = P.r.int(len * .4, len), k = P.r.range(.4, v); m.run(x, y, l, k); if (P.r.chance(.6)) m.run(x + 1, y + P.r.int(0, 5), l * .7, k * .7); } return m; };
paint('plaster', 128, (P) => { plaster(P); P.crack(30, 70, 20, -1, 0xb0a4aa, 0xf9f4e9, .05, .7); });
/** Red-brown courses. of(x, y) => { l, t: pixels from the brick's left and top edge, id }. Bricks are 16 x 8 with a 1 px joint. */
const course = (x, y) => { const r = wrap(y, 128) >> 3, X = wrap(x + (r & 1) * 8, 128); return { l: X & 15, t: y & 7, id: r * 8 + (X >> 4) }; };
const BRICK = [0x8a4a50, 0xad6358, 0xc87e68, 0xdc9c7e, 0xeebb98];
function bricks(P) {
  const t = tones(P, 128, .16), n = P.cloud(5, 3, 2), g = P.cloud(2.5, 2.5), w = P.cloud(50, 50), joint = [0xbcaeab, 0xd8ccc0, 0xebe1d2]; P.fill(joint[1]);
  P.plot((x, y) => { const q = course(x, y); return q.l === 15 || q.t === 7 ? joint[q.t === 7 ? (q.l < 15 && g(x, y) < .2 ? 0 : 1) : g(x, y) > .1 ? 2 : 1] : null; });
  P.ramp(BRICK, (x, y) => { const q = course(x, y); if (q.l === 15 || q.t === 7) return null; if ((q.l === 0 || q.l === 14) && (q.t === 0 || q.t === 6) && t[(q.id * 7 + q.l + q.t) & 127] > .02) return null; return .5 + t[q.id] * .8 + n(x + q.id * 9, y) * .12 + g(x, y) * .06 + (q.t === 0 ? .24 : q.t === 6 ? -.26 : 0) + (q.l === 0 ? .1 : q.l === 14 ? -.14 : 0) + w(x, y) * .06; }, { dither: .5 });
  // over-fired headers and chipped faces keep the courses from looking printed
  for (let i = 0; i < 128; i++) { const y = (i >> 3) * 8, x = (i & 7) * 16 - ((i >> 3) & 1) * 8; if (t[i] < -.13) P.glaze(0xb89cb0, () => .7, { x: Math.max(0, x), y, w: x < 0 ? 7 : 15, h: 7, dither: 0 }); if (P.r.chance(.14)) { const a = x + P.r.int(2, 11), b = y + P.r.int(2, 4); P.sprite('.dd ddl .l.', { d: 0x8f5054, l: 0xf0c3a2 }, a, b); } }
}
paint('plaster_dirty', 128, (P) => {
  plaster(P); const n = P.cloud(30, 26, 3), rag = P.cloud(7, 7, 2), H = [[34, 40, 15, 10], [104, 100, 7, 6]];
  P.glaze(0xd3c0a6, (x, y) => (n(x, y) - .12) * 1.1).glaze(0xb199a0, drips(P, P.mask(), 11, 46));
  const d = (x, y) => Math.min(...H.map(([a, b, r, s]) => Math.hypot((wrap(x - a + 64, 128) - 64) / r, (wrap(y - b + 64, 128) - 64) / s))) + rag(x, y) * .35, hole = (x, y) => d(x, y) < 1;
  // where the skin has dropped off: a grey float coat, then bricks
  P.plot((x, y) => { const e = d(x, y); if (e < 1) { if (!hole(x, y - 1) || !hole(x - 1, y)) return 0x7d6a78; if (e > .72) return (x * 3 + y) % 7 < 2 ? 0xa59690 : 0xb8a99f; const q = course(x, y); return q.l === 15 || q.t === 7 ? 0x9c8c8c : q.t === 0 ? 0xd08c76 : q.t === 6 ? 0x9a5a58 : 0xb9705f; } return hole(x, y - 1) || hole(x - 1, y) ? 0xfbf6ea : null; });
  P.crack(50, 46, 44, .4, 0x9a8b94, 0xf9f3e6, .05, .7).crack(22, 50, 38, 2.1, 0x9a8b94, 0xf9f3e6, .08).crack(98, 90, 40, -1.4, 0x9a8b94, 0xf9f3e6, .08);
});
paint('wallpaper_stripe', 128, (P) => {
  const A = [0xe6dccb, 0xf0e8d8, 0xf8f2e5], B = [0xc3b2bd, 0xd2c3c9, 0xdfd3d4], n = P.cloud(40, 60, 2), weave = P.cloud(1.5, 9);
  for (const [on, c] of [[0, A], [1, B]]) P.ramp(c, (x, y) => ((x >> 4) & 1) === on ? .55 + weave(x, y) * .25 + n(x, y) * .2 : null, { dither: .5 });
  for (let x = 0; x < 128; x += 32) P.rect(x + 1, 0, 1, 128, 0xc9a9a8).rect(x + 14, 0, 1, 128, 0xc9a9a8).rect(x + 16, 0, 1, 128, 0xa794a8).rect(x + 31, 0, 1, 128, 0xa794a8).rect(x + 18, 0, 1, 128, 0xeadfda).rect(x + 29, 0, 1, 128, 0xeadfda);
  // a small sprig on each cream stripe, half dropped
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) P.sprite('...r... ..rmr.. ..rmr.. g..r..g gg.g.gg .ggggg. ...g... ...d...', { r: 0xd98f84, m: 0xf0bc9c, g: 0xa3a893, d: 0xc9a9a8 }, i * 32 + 4, j * 32 + (i & 1) * 16 + 4);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) P.sprite('.l. lol .l.', { l: 0xeee4dd, o: 0xb09db0 }, i * 32 + 22, j * 16 + 6);
  P.glaze(0xe4cfa9, (x, y) => (n(x + 60, y) - .18) * 1.2);
  // the seam between two rolls has started to lift
  for (let y = 0; y < 128; y++) { const up = n(3, y) > .22; P.px(64, y, up ? 0x9c8894 : 0xd9cdc4); if (up) P.px(65, y, 0xfdf8ec).px(66, y, 0xf5eede); }
});
paint('wallpaper_flower', 128, (P) => {
  const n = P.cloud(40, 40, 2), w = P.cloud(9, 1.5); P.ramp([0xe2d6c6, 0xeee4d3, 0xf7f0e1], (x, y) => .58 + w(x, y) * .22 + n(x, y) * .2, { dither: .5 });
  const C = { d: 0xb9606a, r: 0xdc877f, p: 0xefb0a0, y: 0xe5b04f, h: 0xf9d6bd, g: 0x7f9d86, l: 0xa9bf9c, k: 0x5f7f78 }, big = '....pp.pp.... ...prrhrrp... ..prrhhrrrp.. ..prdrrrdrp.. .pprryyrrrpp. phrrdyydrrrrp prhrryyrrhrrd .ddrrrrrrhrd. ..prdrrrdrd.. ..drrrdrrrd.. ...ddd.ddd...', bud = '..p.. .prp. .prr. .drd. ..g.. ..g..', leaf = '...ll ..llg .llgk llggk lggk. gk...';
  for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) {
    const x = i * 64 + (j & 1) * 32 + 9, y = j * 32 + 1, f = !!((i + j) & 1), stem = (x0, y0, x1, y1, b) => { for (let k = 0; k <= 24; k++) { const t = k / 24, X = Math.round(x0 + (x1 - x0) * t + Math.sin(t * 3.14) * b), Y = Math.round(y0 + (y1 - y0) * t); P.px(X, Y, 0x7f9d86).px(X + 1, Y, 0x5f7f78); } };
    stem(x + 6, y + 9, x + 2, y + 33, 4); stem(x + 21, y + 13, x + 7, y + 24, 3); stem(x - 7, y + 18, x + 5, y + 28, -2);
    P.sprite(leaf, C, x + 8, y + 12, false).sprite(leaf, C, x - 1, y + 18, true).sprite(leaf, C, x + 13, y + 20, false).sprite(leaf, C, x - 3, y + 26, true).sprite(big, C, x, y, f).sprite(bud, C, x + 19, y + 8).sprite(bud, C, x - 9, y + 13, true);
    P.sprite('.b.b. bcbcb .byb. bcbcb .b.b.', { b: 0x9c8fb8, c: 0xc9bfd6, y: 0xe5b04f }, x + 29, y + 1).sprite('..g ggk .gk .g. kg. .g.', C, x + 30, y + 6); P.sprite('.y. yhy .y.', C, x + 22, y + 28).sprite('h.h .y. h.h', { h: 0xd9b7a8, y: 0xe5b04f }, x + 40, y + 14);
  }
  P.glaze(0xe2caa2, (x, y) => (n(x + 30, y + 60) - .2) * 1.2); P.rect(0, 0, 1, 128, 0xd3c5b6);
});
/** Glazed metro tiles, 32 x 16, in running bond with a bevelled rim and a window reflected in some. */
function metro(P, dirty) {
  const t = tones(P, 32, .07), n = P.cloud(26, 26, 2), at = (x, y) => { const r = wrap(y, 128) >> 4, X = wrap(x + (r & 1) * 16, 128); return { l: X & 31, t: y & 15, id: r * 4 + (X >> 5) }; }, gone = dirty ? [22] : [], G = dirty ? 0x8f8290 : 0xb0a4ab;
  P.ramp(R.white, (x, y) => { const { l, t: k, id } = at(x, y); if (!l || !k || gone.includes(id)) return null; const e = Math.min(l - 1, k - 1, 31 - l, 15 - k), lit = Math.min(l - 1, k - 1) === e; return e === 0 ? (lit ? .92 : .22) : e === 1 ? (lit ? 1 : .46) : .72 + t[id] + n(x, y) * .06 + ((l - k + id * 7) % 23 + 23) % 23 * 0 + (id % 3 === 0 && l + k > 13 && l + k < 17 ? .2 : id % 3 === 0 && l + k > 18 && l + k < 20 ? .2 : 0); }, { dither: .5 });
  P.plot((x, y) => { const q = at(x, y); return !q.l || !q.t ? G : gone.includes(q.id) ? (q.t < 3 || q.l < 3 ? 0x6b5c70 : (q.t % 4 < 1) ? 0xb7a596 : n(x * 3, y * 3) > 0 ? 0x9a8780 : 0x8d7a78) : null; });
  if (!dirty) return P.glaze(0xcfc0b4, (x, y) => (n(x + 40, y + 70) - .5) * .7);
  P.crack(36, 34, 26, .8, 0x7d6c78, 0xfffaf0, .1, .3).crack(104, 100, 24, 2.2, 0x7d6c78, 0xfffaf0, .1, .3);
  const m = drips(P, P.mask(), 13, 44); P.glaze(0xa08a6e, (x, y) => { const q = at(x, y), e = Math.min(q.l, q.t, 32 - q.l, 16 - q.t); return Math.max((n(x + 30, y) + .15) * (e < 3 ? .8 : .22), 0); }).glaze(0xb0906c, m);
}
paint('tile_wall', 128, (P) => metro(P)); paint('tile_wall_dirty', 128, (P) => metro(P, true));
paint('brick', 128, (P) => { bricks(P); const n = P.cloud(30, 40, 2); P.glaze(0xf0e2d0, (x, y) => (n(x, y) - .55) * .7, { cover: true }); });
paint('brick_painted', 128, (P) => {
  bricks(P); const n = P.cloud(9, 6, 2), w = P.cloud(44, 44, 2), t = tones(P, 128, .05), brush = P.cloud(12, 2), bare = (x, y) => { const q = course(x, y); return n(x, y) * .7 + w(x, y) * .7 + (q.t === 0 || q.l === 0 ? .08 : 0) > .52; };
  P.ramp([0xa99fae, 0xc4bcc0, 0xdcd6d0, 0xebe6dc, 0xf9f5ea], (x, y) => { if (bare(x, y)) return null; if (bare(x, y - 1) || bare(x - 1, y)) return 1; if (bare(x, y + 1) || bare(x + 1, y)) return .1; const q = course(x, y); return (q.t === 7 || q.l === 15 ? .26 : q.t === 0 || q.l === 0 ? .96 : q.t === 6 ? .55 : .74) + t[q.id] + brush(x, y) * .1; }, { dither: .5 });
  P.glaze(0xc4b0a4, drips(P, P.mask(), 7, 34, .6));
});
paint('wood_panel', 128, (P) => {
  const V = P.grain({ pitch: 5, wave: 6, knots: 3, up: true }), H = P.grain({ pitch: 4, wave: 4, knots: 0 }), n = P.cloud(40, 40, 2);
  // tall framed panels, one metre apart: stile, moulding, raised field
  P.ramp(R.oak, (x, y) => { const a = x & 63, l = a - 7, r = 56 - a, t = y - 9, b = 118 - y, e = Math.min(l, r, t, b), lit = e === l || e === t, s = (x >> 6) * 37;
    if (e < 0) { const rail = t < 0 || b < 0, edge = a === 63 || a === 0; return rail && !(l < 0 || r < 0) ? H(x, y) * .7 + .22 : edge ? (a ? .1 : .95) : V(x * 1.3, y) * .7 + .16 + (((l === -1 || r === -1) && rail) ? -.3 : 0); }
    return e === 0 ? .02 : e === 1 ? (lit ? .12 : .8) : e === 2 ? (lit ? .3 : .98) : e < 5 ? (lit ? .92 : .3) : e === 5 ? (lit ? 1 : .14) : V(x + s, y + s) * .76 + .16; }, { dither: .45 });
  P.glaze(0xd2ab90, (x, y) => (n(x, y) - .2) * 1.1);
});
paint('corrugated', 128, (P) => {
  const n = P.cloud(24, 40, 2), s = P.cloud(3, 40), m = P.mask();
  P.ramp(R.steel, (x, y) => { const a = (x + .5) / 16 * 6.283, lap = x & 63; return .56 + Math.sin(a) * .22 + (Math.sin(a) > .92 ? .14 : 0) + n(x, y) * .07 + s(x, y) * .05 + (lap === 0 ? -.5 : lap === 1 ? .2 : 0) + (y === 0 ? -.45 : y === 1 ? .25 : y > 125 ? -.12 : 0); }, { dither: .55 });
  for (let x = 3; x < 128; x += 16) for (const y of [8, 72]) { P.screw(x - 1, y); if (P.r.chance(.35)) { m.dot(x, y + 4, 3, .8); for (let k = -1; k < 3; k++) m.run(x + k, y + 4, P.r.int(5, 22), .7); } }
  for (let x = 0; x < 128; x++) if (n(x, 0) > .1) m.run(x, 0, P.r.int(2, 9), .6); P.glaze(0xc37a56, m, { steps: 4 });
});
paint('concrete_wall', 128, (P) => {
  slab(P, [0x8a8292, 0xa39ca5, 0xb8b2b3, 0xcac5c0, 0xdad5cb, 0xe8e4d9], .8); const n = P.cloud(40, 40, 2), g = P.cloud(30, 2.5, 2);
  // shutter boards left their print, tie bolts left their holes, rain left the rest
  P.glaze(0xa89eab, (x, y) => (y & 15) === 0 ? .55 + g(x, y) * .5 : (g(x, y) - .4) * .7).glaze(0xffffff, (x, y) => (y & 15) === 1 ? .35 : 0, { cover: true });
  for (const v of [0, 64]) P.rect(v, 0, 1, 128, 0x7d7488).rect(v + 1, 0, 1, 128, 0xe8e4d9); P.rect(0, 0, 128, 1, 0x7d7488).rect(0, 1, 128, 1, 0xe8e4d9);
  const m = drips(P, P.mask(), 5, 50, .7); for (const x of [16, 48, 80, 112]) for (const y of [24, 88]) { P.disc(x, y, 3, 0x8a8292).disc(x, y, 2, 0x6a6178).sprite('.lll l...', { l: 0xf0ece0 }, x - 1, y + 3).rect(x - 1, y - 1, 2, 2, 0x4f4762); for (let k = -1; k < 2; k++) m.run(x + k, y + 4, P.r.int(6, 34), .7); }
  P.glaze(0xaa9ca0, m).glaze(0xc9bcb4, (x, y) => (n(x, y) - .2) * 1.2);
});
paint('peg_board', 128, (P) => {
  const n = P.cloud(30, 30, 2), f = P.cloud(3, 1.6, 2), sun = (x, y) => (x > 18 && x < 52 && y > 20 && y < 44) || (x > 78 && x < 90 && y > 52 && y < 108);
  P.ramp([0xb99580, 0xcfac90, 0xdfc1a2, 0xecd3b5], (x, y) => .56 + f(x, y) * .3 + n(x, y) * .14 + (sun(x, y) ? .16 : 0), { dither: .5 });
  for (let y = 4; y < 128; y += 8) for (let x = 4; x < 128; x += 8) P.rect(x - 1, y - 1, 3, 3, 0xb08a72).rect(x - 1, y - 1, 2, 2, 0x5f4456).px(x, y + 1, 0xf2dcbf).px(x + 1, y, 0xf2dcbf).px(x + 1, y + 1, 0xf2dcbf);
  P.rect(0, 0, 128, 1, 0x7a584f).rect(0, 1, 128, 1, 0xf2dcbf).rect(0, 0, 1, 128, 0x7a584f).rect(1, 0, 1, 128, 0xf2dcbf); for (const [x, y] of [[6, 6], [62, 6], [6, 70], [62, 70]]) P.screw(x, y);
  P.glaze(0xb89a90, (x, y) => (n(x + 50, y + 20) - .3) * .7);
});
paint('cork_board', 128, (P) => {
  const C = P.cells(4.6, 4, .95), k = Array.from({ length: C.count }, () => P.r()), n = P.cloud(30, 30, 2), c = [0x8f6250, 0xb07f5c, 0xc99a6e, 0xdab285, 0xeacb9f];
  P.ramp(c, (x, y) => { const q = C(x, y), v = k[q.i]; return v < .07 ? .08 : v > .9 ? .95 - (q.y > 1 ? .2 : 0) : .4 + v * .34 + n(x, y) * .08 + (q.e < .7 ? -.24 : q.y < 0 ? .08 : 0); }, { dither: .35 });
  for (let i = 0; i < 24; i++) { const x = P.r.int(0, 127), y = P.r.int(0, 127); P.px(x, y, 0x5f3f46).px(x, y + 1, 0xf3dcb4); }
  P.glaze(0xffeccb, (x, y) => (x > 24 && x < 62 && y > 30 && y < 58) || (x > 84 && x < 108 && y > 74 && y < 106) ? .3 : 0, { cover: true, steps: 10, dither: 0 });
});
paint('wood_siding', 128, (P) => {
  const g = P.grain({ pitch: 4, wave: 4, knots: 4, size: 2 }), n = P.cloud(26, 4, 2), w = P.cloud(40, 30, 2), J = Array.from({ length: 8 }, (_, i) => (i * 53 + 20) & 127), s = tones(P, 16, 60), t = tones(P, 16, .06), at = (x, y) => { const r = (wrap(y, 128) >> 4), d = wrap(x - J[r], 128); return { r, k: y & 15, d, id: r * 2 + (d > 71 ? 1 : 0), j: d === 0 || d === 72 }; };
  const bare = (x, y) => { const q = at(x, y); return n(x, y) * .8 + w(x, y) * .55 + (q.k > 12 ? .16 : 0) + (q.d < 4 || (q.d > 69 && q.d < 76) ? .14 : 0) > .56; };
  P.ramp(R.oak, (x, y) => { const q = at(x, y); return q.k === 0 || q.j ? 0 : g(x + s[q.id], y + s[15 - q.id]) * .8 + (q.k < 3 ? -.2 : .06); }, { dither: .45 });
  P.ramp([0x9f95aa, 0xc2bac3, 0xdcd6d3, 0xece7de, 0xfaf6ec], (x, y) => { const q = at(x, y); if (q.j) return .05; if (q.k === 0) return .02; if (q.k === 1) return .3; if (bare(x, y)) return null; return (q.k === 2 ? .5 : q.k === 15 ? 1 : q.k === 14 ? .9 : .76) + t[q.id] + (g(x + s[q.id], y + s[15 - q.id]) < .4 ? -.16 : 0) + (bare(x, y - 1) ? .3 : 0) + (bare(x, y + 1) ? -.3 : 0); }, { dither: .45 });
  J.forEach((j, r) => { for (const d of [-3, 3, 69, 75]) P.px(j + d, r * 16 + 11, 0x7a6a7c).px(j + d, r * 16 + 12, 0xfaf6ec); });
});
paint('stone_wall', 128, (P) => {
  const C = P.cells(23, 15, .8), n = P.cloud(5, 5, 2), m = P.cloud(30, 30, 2), t = tones(P, C.count, .12), sets = [[0x776d82, 0x958c9b, 0xb1a9b1, 0xcbc4c4, 0xe3ddd6], [0x857580, 0xa49290, 0xc0ada3, 0xd8c7b6, 0xeadfcd], [0x6f7486, 0x8d959f, 0xa9b1b4, 0xc5cbc8, 0xdfe2da]], S = Array.from({ length: C.count }, () => P.r.pick(sets));
  P.plot((x, y) => { const q = C(x, y), e = q.e + n(x, y) * .7; if (e < 1.3) return q.y > 0 ? 0x5c5168 : 0x7d7082; const v = .56 + t[q.i] + (e < 2.8 ? (q.y + q.x * .4 > 0 ? -.26 : .3) : 0) - q.y * .016 + (n(x + 40, y) > .5 ? -.2 : n(x + 40, y) < -.6 ? .16 : 0), T = Math.max(0, Math.min(4, v * 4)), k = Math.floor(T); return S[q.i][Math.min(4, T - k > .3 + ((x + y) & 1) * .4 ? k + 1 : k)]; });
  P.glaze(0x9db27e, (x, y) => { const q = C(x, y); return (m(x, y) - .34) * (q.e < 3 ? 1.8 : .4); }, { steps: 3 });
});
paint('acoustic', 128, (P) => {
  // foam wedges, every other tile turned a quarter
  const n = P.cloud(3, 3), m = P.cloud(36, 36, 2), t = tones(P, 16, .05); P.ramp([0x7a7288, 0x9790a3, 0xb3adb9, 0xcdc8cc, 0xe6e2df], (x, y) => { const o = ((x >> 5) + (y >> 5)) & 1, a = x & 31, b = y & 31, u = (o ? a : b) & 7; if (!a || !b) return 0; return [.98, .8, .72, .64, .4, .3, .2, .04][u] * (o ? .88 : 1) + t[(y >> 5) * 4 + (x >> 5)] + n(x, y) * .06 + m(x, y) * .05; }, { dither: .45 });
  for (let i = 0; i < 9; i++) { const x = P.r.int(0, 127), y = P.r.int(0, 127); P.sprite('dd .d', { d: 0x5d5672 }, x, y); }
});

// ------------------------------------------------------------------ ceilings
/** Mineral tiles one metre square in a steel grid, worm holes and all. */
function ceiling(P, stained) {
  const n = P.cloud(40, 40, 2), t = [0, .05, -.05, .03], hole = P.mask();
  for (let i = 0; i < 150; i++) { let x = P.r.int(0, 127), y = P.r.int(0, 127); const l = P.r.chance(.35) ? P.r.int(2, 5) : 1; for (let k = 0; k < l; k++) { hole.put(x, y); x += P.r.int(0, 1); y += P.r.int(-1, 1); } }
  P.ramp(R.bone, (x, y) => .76 + t[(y >> 6) * 2 + (x >> 6)] + n(x, y) * .1, { dither: .5 });
  P.plot((x, y) => { const a = x & 63, b = y & 63; if (a < 5 || b < 5 || a > 61 || b > 61) return null; return hole(x, y) ? 0xb3a7a6 : hole(x - 1, y - 1) ? 0xfdf9ee : null; });
  if (stained) {
    const rag = P.cloud(12, 12, 2), S = [[88, 26, 20], [30, 100, 13], [104, 104, 8]];
    for (const [cx, cy, r] of S) { const f = (x, y) => { if ((x >> 6) !== (cx >> 6) || (y >> 6) !== (cy >> 6)) return 999; return Math.hypot(x - cx, (y - cy) * 1.15) + rag(x, y) * r * .32; }; P.glaze(0xd9b07c, (x, y) => { const d = f(x, y) / r; return d > 1.15 ? 0 : d > .97 ? 1 : d > .9 ? .8 : d > .62 && d < .69 ? .8 : .42; }, { steps: 4 }).glaze(0xb98a66, (x, y) => { const d = f(x, y) / r; return d > .98 && d < 1.1 ? .75 : d < .25 ? .4 : 0; }); }
  }
  for (const i of [0, 64]) P.rect(0, i, 128, 3, 0xe9e6e2).rect(i, 0, 3, 128, 0xe9e6e2).rect(0, i, 128, 1, 0xfbf9f2).rect(i, 0, 1, 128, 0xfbf9f2);
  for (const i of [0, 64]) for (const j of [0, 64]) P.rect(i + 3, j + 2, 61, 1, 0xb7afbb).rect(i + 2, j + 3, 1, 61, 0xb7afbb).rect(i + 3, j + 3, 61, 1, 0x988ca0).rect(i + 3, j + 3, 1, 61, 0x988ca0).rect(i + 3, j + 63, 61, 1, 0xc9bfbe).rect(i + 63, j + 3, 1, 61, 0xc9bfbe);
  // one tile never sat right after the electrician left
  if (stained) for (let k = 0; k < 40; k++) P.rect(4, 4 + k, Math.max(1, Math.round((40 - k) / 20)), 1, 0x5a4f6c);
}
paint('ceiling_tile', 128, (P) => ceiling(P)); paint('ceiling_tile_stained', 128, (P) => ceiling(P, true));
paint('vent_slats', 64, (P) => {
  const n = P.cloud(24, 24, 2), s = P.cloud(20, 1.5); P.ramp(R.steel, (x, y) => { const k = y & 7; return [.05, .0, .5, .95, .8, .7, .62, .3][k] + (k > 2 ? s(x, y) * .06 + n(x, y) * .06 : 0); }, { dither: .5 });
  for (const x of [0, 32]) P.rect(x, 0, 3, 64, 0xc8c8d2).rect(x, 0, 1, 64, 0xf7f6f0).rect(x + 3, 0, 1, 64, 0x5f5a74); for (const x of [0, 32]) for (const y of [13, 45]) P.px(x + 1, y, 0x5f5a74).px(x + 1, y + 1, 0xf7f6f0);
  P.glaze(0xc3b0b8, (x, y) => (y & 7) === 4 || (y & 7) === 3 ? (n(x + 20, y) + .1) * 1.1 : 0);
});
paint('light_panel', 64, (P) => {
  // prismatic plastic over two tubes; keep it near white so any glow colour works
  P.ramp([0xd9cfd0, 0xe9e0d8, 0xf5efe2, 0xfdfaf0, 0xffffff], (x, y) => { const a = Math.abs(((x + 32) & 63) - 32), tube = Math.max(0, 1 - Math.abs(Math.abs(x - 31.5) - 14) / 11), p = ((x & 3) === 0 ? -.12 : (x & 3) === 1 ? .08 : 0) + ((y & 3) === 0 ? -.12 : (y & 3) === 1 ? .06 : 0); return .42 + tube * .5 + p - (a < 5 ? .1 : 0); }, { dither: .6 });
  P.rect(0, 0, 64, 3, 0xd6d2d6).rect(0, 61, 64, 3, 0xd6d2d6).rect(0, 0, 3, 64, 0xd6d2d6).rect(61, 0, 3, 64, 0xd6d2d6).bevel(0, 0, 64, 64, 0xf8f6ee, 0x9a93aa).bevel(3, 3, 58, 58, 0x9a93aa, 0xf0ebe4);
  P.sprite('.dd. ddddd .d.dd', { d: 0xb3a2a0 }, 44, 55).px(20, 58, 0xb3a2a0).px(23, 57, 0xb3a2a0).px(12, 58, 0xc7b7b2);
});
