// Painted sheets for junk, props and tools: one small sheet per thing, cut into named patches, so a whole thing is one or two draw calls.
import { paint } from '../textures.js';
const ch = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
export const mix = (a, b, k) => { const A = ch(a), B = ch(b), f = (i) => Math.round(A[i] + (B[i] - A[i]) * k); return (f(0) << 16) | (f(1) << 8) | f(2); };
/** Shade leans to violet, light leans to cream: nothing in this place goes to black or white. */
export const dk = (c, k = .28) => mix(c, 0x24174a, k), lt = (c, k = .3) => mix(c, 0xfff1cc, k), al = (c, a) => `rgba(${ch(c).join()},${a})`;
export const C = { manila: 0xe8cfa0, ink: 0x1e1b2e, red: 0xd1373f, mint: 0x9fd3b8, mustard: 0xd9a521, violet: 0x5b4b8a, pink: 0xf2a7b5, coral: 0xe2664f, teal: 0x2f7f86, cream: 0xf6e8cc, steel: 0xaeb2c6, brass: 0xd8a63c, wood: 0xb87840, bark: 0x7a4a34, rubber: 0x3b3350, paper: 0xf7efdc, leaf: 0x4fa06a };
const { manila, ink, red, mint, mustard, violet, pink, coral, teal, cream, steel, brass, wood, bark, rubber, paper, leaf } = C;
// 3x5 lettering, one octal digit per row. Smooth fonts turn to mush at this size.
const FONT = Object.fromEntries('A25755 B65656 C34443 D65556 E74647 F74644 G34553 H55755 I72227 J11152 K55655 L44447 M57755 N65555 O25552 P65644 Q25563 R65655 S34216 T72222 U55557 V55552 W55775 X55255 Y55222 Z71247 075557 126227 261247 361216 455711 574616 634652 771222 825252 925316 .00002 ,00024 !22202 ?61202 -00700 :02020 /11244 \'22000 #57575 %51245 +02720 (24442 )21112 =07070 *52725 &25256'.split(' ').map((s) => [s[0], s.slice(1)]));
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], bay = (x, y) => (B4[(y & 3) * 4 + (x & 3)] + .5) / 16;
/** One patch of a sheet, painted in its own pixels and clipped to itself. Colour null = see-through. */
export class Patch {
  constructor(P, x, y, w, h) { Object.assign(this, { P, x, y, w, h, r: P.r, b: 0xffffff }); }
  fill(c) { if (typeof c === 'number') this.b = c; return this.rect(0, 0, this.w, this.h, c); }
  rect(x, y, w, h, c) { x = Math.round(x); y = Math.round(y); let X = Math.min(this.w, x + Math.round(w)), Y = Math.min(this.h, y + Math.round(h)); x = Math.max(0, x); y = Math.max(0, y); if (X <= x || Y <= y) return this; c === null ? this.P.c.clearRect(this.x + x, this.y + y, X - x, Y - y) : this.P.rect(this.x + x, this.y + y, X - x, Y - y, c); return this; }
  px(x, y, c) { return this.rect(x, y, 1, 1, c); }
  /** Colour every pixel: f(x, y, u, v) -> colour, null, or undefined to leave it. */
  map(f, x = 0, y = 0, w = this.w, h = this.h) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = f(x + i, y + j, (i + .5) / w, (j + .5) / h); if (c !== undefined) this.px(x + i, y + j, c); } return this; }
  line(x0, y0, x1, y1, c, t = 1) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) this.rect(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, t, t, c); return this; }
  ell(cx, cy, rx, ry, c) { return this.map((x, y) => ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1 ? c : undefined); }
  disc(cx, cy, r, c) { return this.ell(cx, cy, r, r, c); }
  ring(cx, cy, r, c, t = 1) { return this.map((x, y) => { const d = Math.hypot(x + .5 - cx, y + .5 - cy); return d <= r && d > r - t ? c : undefined; }); }
  /** Ordered dither. k = how much of it shows, a number or f(u, v). */
  dith(c, k = .5, x = 0, y = 0, w = this.w, h = this.h) { return this.map((i, j, u, v) => (typeof k === 'function' ? k(u, v) : k) > bay(i, j) ? c : undefined, x, y, w, h); }
  /** Dirt that has sunk to the bottom. */
  grime(k = .7, c = dk(this.b, .3)) { this.dith(c, (u, v) => (v - .45) * 1.8 * k); return this.speck(this.w * this.h / 90, c); }
  /** Light from above left: bright rim, dark rim. */
  edge(l = lt(this.b, .45), d = dk(this.b, .35)) { return this.rect(0, 0, this.w, 1, l).rect(0, 0, 1, this.h, l).rect(0, this.h - 1, this.w, 1, d).rect(this.w - 1, 0, 1, this.h, d); }
  frame(c, i = 0, t = 1) { const { w, h } = this; return this.rect(i, i, w - 2 * i, t, c).rect(i, h - i - t, w - 2 * i, t, c).rect(i, i, t, h - 2 * i, c).rect(w - i - t, i, t, h - 2 * i, c); }
  speck(n, c) { for (let i = 0; i < n; i++) this.rect(this.r() * this.w, this.r() * this.h, this.r() < .3 ? 2 : 1, 1, c); return this; }
  /** Paint knocked off the corners and rims. */
  chips(n, c) { for (let i = 0; i < n; i++) { const s = this.r.int(0, 3), k = this.r(), l = this.r.int(1, 3); s < 2 ? this.rect(k * this.w, s ? this.h - 1 : 0, l, 1, c) : this.rect(s === 2 ? 0 : this.w - 1, k * this.h, 1, l, c); } return this; }
  scuff(n, c) { for (let i = 0; i < n; i++) { const x = this.r() * this.w, y = this.r() * this.h, l = this.r.int(2, 6); this.line(x, y, x + l, y - l * .5, c); } return this; }
  /** Boards with grain, n across (or down with v = true). */
  planks(n, c, v = false) { this.fill(c); const L = v ? this.w : this.h, M = v ? this.h : this.w, s = L / n; for (let i = 0; i < n; i++) { const t = this.r.pick([c, dk(c, .1), lt(c, .12)]), q = Math.round(i * s), e = Math.round((i + 1) * s); const b = (a, l, u, m, k) => v ? this.rect(a, u, l, m, k) : this.rect(u, a, m, l, k); b(q, e - q, 0, M, t); for (let g = 0; g < (e - q) * M / 40; g++) b(q + 1 + this.r() * (e - q - 2), 1, this.r() * M, this.r.int(3, 10), this.r() < .6 ? dk(t, .18) : lt(t, .16)); b(q, 1, 0, M, lt(t, .3)); b(e - 1, 1, 0, M, dk(c, .5)); } return this; }
  /** Rolled metal: hard bands of reflection. */
  steel(c = steel) { this.fill(c); this.map((x, y, u, v) => v < .16 ? lt(c, .55) : v < .3 ? lt(c, .25) : v > .84 ? dk(c, .4) : v > .62 ? dk(c, .2) : undefined); return this.dith(lt(c, .3), .12); }
  weave(c = dk(this.b, .16)) { return this.map((x, y) => (x + y) % 2 ? c : undefined); }
  stitch(x0, y0, x1, y1, c, on = 2, off = 2) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) if (i % (on + off) < on) this.px(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c); return this; }
  screw(x, y, c = steel) { return this.rect(x, y, 3, 3, dk(c, .5)).rect(x, y, 2, 2, c).px(x, y, lt(c, .7)).px(x + 1, y + 1, dk(c, .6)); }
  txt(s, x, y, c, k = 1) { let X = Math.round(x); for (const q of String(s).toUpperCase()) { const g = FONT[q]; if (g) for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if ((+g[j] >> (2 - i)) & 1) this.rect(X + i * k, y + j * k, k, k, c); X += 4 * k; } return this; }
  /** Centred line of lettering, inside x .. x + w. */
  ctr(s, y, c, k = 1, x = 0, w = this.w) { return this.txt(s, x + (w - (String(s).length * 4 - 1) * k) / 2, y, c, k); }
  /** Lines of writing too small to read. */
  scrawl(x, y, w, n, c = violet, gap = 3) { for (let i = 0; i < n; i++) { let a = 0; const e = w * (i === n - 1 ? .5 : .75 + this.r() * .25); while (a < e) { const l = this.r.int(2, 6); this.rect(x + a, y + i * gap, Math.min(l, e - a), 1, c); a += l + 1; } } return this; }
  /** Tea ring. */
  tea(cx, cy, r, c = dk(this.b, .22)) { return this.map((x, y) => { const d = Math.hypot(x + .5 - cx, y + .5 - cy), a = Math.atan2(y - cy, x - cx); return Math.abs(d - r) < .7 + Math.sin(a * 3) * .3 && Math.sin(a * 2 + cx) > -.8 ? c : undefined; }); }
}
export const SHEETS = new Map();
/** sheet('mug', { side: [48, 24, (p) => ...], in: [8, 8, 0x553322] }): packs the patches, registers texture 'p_mug'. A patch as wide as its sheet wraps round. */
function sheet(name, parts, W) {
  const list = Object.entries(parts).sort((a, b) => b[1][1] - a[1][1] || b[1][0] - a[1][0]), min = Math.max(...list.map((e) => e[1][0]));
  const pack = (w) => { const r = {}; let x = 0, y = 0, row = 0; for (const [k, [a, b]] of list) { if (x + a > w) { x = 0; y += row; row = 0; } r[k] = [x, y, a, b]; x += a; row = Math.max(row, b); } return { w, h: y + row, r }; };
  const S = (W ? [W] : [32, 48, 64, 80, 96, 128].filter((w) => w >= min)).map(pack).sort((a, b) => a.w * a.h - b.w * b.h || Math.abs(a.w - a.h) - Math.abs(b.w - b.h))[0]; SHEETS.set(name, S);
  paint(`p_${name}`, [S.w, S.h], (P) => { for (const [k, [, , f]] of list) { const p = new Patch(P, ...S.r[k]); typeof f === 'function' ? f(p) : p.fill(f).dith(dk(f, .14), (u, v) => v * .5); } });
}
// The Department's own mark: a manila luggage tag with a red-ringed hole.
const TAG = [11, 18, (p) => p.fill(manila).edge(lt(manila, .6), dk(manila, .3)).px(0, 0, dk(manila, .45)).px(10, 0, dk(manila, .45)).rect(4, 1, 3, 3, red).px(5, 2, ink).scrawl(2, 7, 7, 3, violet).rect(2, 14, 5, 1, red).chips(4, dk(manila, .3))];
const STRING = 0xf2e6c8, metal = (c) => (p) => p.steel(c), flat = (c) => (p) => p.fill(c).edge();

// ---------------------------------------------------------------- office
sheet('mug', {
  side: [48, 24, (p) => p.fill(cream).rect(0, 0, 48, 1, lt(cream, .8)).rect(0, 18, 48, 3, mint).rect(0, 21, 48, 1, dk(mint)).grime(.4).ctr('NOT', 4, violet).ctr('MINE', 11, violet).line(44, 2, 46, 9, dk(cream, .3)).line(46, 9, 44, 14, dk(cream, .3))],
  in: [8, 8, (p) => p.fill(0xb98f6a).dith(0x6a3e34, (u, v) => v)], tea: [16, 16, (p) => p.fill(0x6a3a2c).ring(8, 8, 8, 0x4a2630).ring(8, 8, 6, 0x8a5236).disc(6, 6, 1.6, 0xa9714a).disc(10, 9, 1, 0x9a6242)], grip: [8, 12, (p) => p.fill(cream).edge().grime(.5)], base: [8, 8, dk(cream, .3)],
});
sheet('stapler', {
  arm: [48, 14, (p) => p.fill(red).rect(0, 0, 48, 2, lt(red, .4)).rect(0, 12, 48, 2, dk(red)).rect(12, 4, 23, 7, manila).txt('DEPT.', 14, 5, ink).scuff(5, lt(red, .5)).chips(6, steel)],
  top: [32, 8, (p) => p.fill(red).edge().rect(3, 2, 14, 1, lt(red, .5)).scuff(3, dk(red))], steel: [16, 6, metal()], base: [32, 8, (p) => p.fill(rubber).edge().speck(9, lt(rubber, .3))], tag: TAG, str: [4, 4, STRING],
});
sheet('rubber_stamp', {
  wood: [32, 32, (p) => p.planks(2, 0xc8683c, true).rect(0, 5, 32, 2, lt(coral, .4)).rect(0, 22, 32, 1, dk(coral, .5)).rect(5, 8, 3, 12, lt(0xc8683c, .5))], block: [36, 12, (p) => p.planks(1, wood).rect(3, 2, 30, 8, paper).frame(dk(paper, .3), 2).ctr('LOST', 4, red).edge()],
  end: [12, 12, (p) => p.planks(1, wood).edge()], rub: [16, 4, (p) => p.fill(0x7d2440).rect(0, 0, 16, 1, red)], face: [36, 16, (p) => { p.fill(0x7d2440).frame(red, 1); const q = new Patch(p.P, p.x, p.y, 36, 16); 'TSOL'.split('').forEach((c, i) => { const g = FONT[c]; for (let j = 0; j < 5; j++) for (let k = 0; k < 3; k++) if ((+g[j] >> k) & 1) q.rect(4 + i * 7.5 + k * 2, 3 + j * 2, 2, 2, red); }); }],
});
sheet('desk_fan', {
  body: [32, 16, (p) => p.fill(mint).edge(lt(mint, .6)).grime(.6).scuff(3, dk(mint))], keys: [24, 10, (p) => p.fill(dk(mint, .35)).edge().rect(2, 2, 5, 6, cream).rect(9, 3, 5, 6, cream).rect(16, 2, 5, 6, red).txt('0', 3, 3, ink).txt('1', 10, 4, ink)],
  cage: [48, 48, (p) => { p.fill(null); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; p.line(23.5 + Math.cos(a) * 6, 23.5 + Math.sin(a) * 6, 23.5 + Math.cos(a) * 23, 23.5 + Math.sin(a) * 23, i % 2 ? steel : lt(steel, .5)); } p.ring(24, 24, 24, lt(steel, .6), 2).ring(24, 24, 15, steel).disc(24, 24, 7, mint).ring(24, 24, 7, dk(mint)).rect(21, 20, 7, 9, manila).txt('L', 23, 22, red); }],
  rim: [32, 4, metal(steel)], blade: [16, 24, (p) => p.fill(coral).edge(lt(coral, .5)).rect(3, 3, 2, 15, lt(coral, .35)).grime(.6)], tag: TAG, str: [4, 4, STRING],
});
sheet('typewriter', {
  side: [34, 14, (p) => p.fill(teal).edge(lt(teal, .4)).grime(.8).chips(8, steel).ctr('BRISK', 6, lt(teal, .75))], shell: [36, 24, (p) => p.fill(teal).edge(lt(teal, .4)).rect(8, 4, 20, 7, ink).ctr('SORRY 5', 5, brass).scuff(6, lt(teal, .3)).grime(.5)],
  keys: [36, 6, (p) => { p.fill(dk(teal, .55)); for (let i = 0; i < 9; i++) { const x = i * 4; p.rect(x, 1, 3, 4, cream).px(x + 1, 2, ink).rect(x, 5, 3, 1, dk(cream, .5)); } p.rect(16, 1, 3, 4, red); }], space: [24, 4, (p) => p.fill(cream).edge()],
  pit: [32, 10, (p) => { p.fill(ink); for (let i = 0; i < 15; i++) p.line(16, 14, 2 + i * 2, 1 + Math.abs(i - 7) * .8, i % 2 ? steel : dk(steel, .4)); }],
  page: [36, 40, (p) => p.fill(paper).edge(0xffffff, dk(paper)).txt('DEAR SIR', 3, 4, ink).txt('OR SPOON,', 1, 11, ink).scrawl(3, 20, 29, 4, dk(violet, .2), 4).rect(3, 36, 12, 1, ink)], roll: [32, 8, (p) => p.fill(0x413a58).rect(0, 1, 32, 1, 0x6d6690).rect(0, 6, 32, 2, ink)], knob: [8, 8, (p) => p.fill(ink).disc(4, 4, 3, 0x5a5274)], base: [8, 8, rubber],
});
sheet('desk_lamp', {
  shade: [32, 20, (p) => p.fill(mustard).rect(0, 0, 32, 1, lt(mustard, .7)).rect(0, 17, 32, 3, dk(mustard, .25)).rect(5, 2, 2, 13, lt(mustard, .55)).chips(6, steel).scuff(4, dk(mustard))], in: [16, 16, (p) => p.fill(0xfff3cf).disc(8, 8, 4, 0xffffff).ring(8, 8, 8, 0xe9c987)], arm: [6, 24, (p) => p.fill(mustard).edge().rect(0, 11, 6, 2, steel)],
  foot: [32, 12, (p) => p.fill(mustard).edge().grime(.8)], top: [16, 16, (p) => p.fill(mustard).ring(8, 8, 8, dk(mustard)).ring(8, 8, 6, lt(mustard, .4)).rect(6, 10, 4, 3, red)], joint: [8, 8, (p) => p.fill(steel).edge().screw(3, 3)],
});
sheet('wastebin', {
  mesh: [32, 24, (p) => p.fill(null).map((x, y) => (x + y) % 6 === 0 ? violet : (x - y + 96) % 6 === 0 ? lt(violet, .3) : undefined).rect(0, 0, 32, 3, violet).rect(0, 0, 32, 1, lt(violet, .5)).rect(0, 20, 32, 4, dk(violet, .3))], base: [16, 16, (p) => p.fill(dk(violet, .3)).ring(8, 8, 8, violet)],
  ball: [24, 24, (p) => { p.fill(paper); for (let i = 0; i < 16; i++) p.line(p.r() * 24, p.r() * 24, p.r() * 24, p.r() * 24, p.r() < .5 ? dk(paper, .22) : 0xffffff); p.txt('NO', 3, 4, red).txt('NO', 13, 14, red).scrawl(4, 11, 14, 1); }],
});
sheet('box_file', {
  spine: [20, 60, (p) => p.fill(ink).edge(0x55507a).rect(3, 6, 14, 22, manila).ctr('LOST', 9, red).ctr('A - A', 17, ink).scrawl(5, 24, 10, 1).disc(10, 44, 5, steel).disc(10, 44, 3.4, 0x0f0c1c).chips(10, 0x7a7498)],
  side: [48, 60, (p) => { p.fill(0x6d5a9c); for (let i = 0; i < 26; i++) { const x = p.r() * 48, y = p.r() * 60, c = p.r.pick([pink, mint, 0x8a78bd, dk(violet, .3)]); for (let k = 0; k < 9; k++) p.rect(x + Math.sin(k * .9 + i) * 3, y + k, 3, 1, c); } p.rect(0, 0, 6, 60, ink).rect(42, 0, 6, 8, ink).rect(42, 52, 6, 8, ink).frame(dk(violet, .4)); }], page: [18, 44, (p) => p.fill(paper).map((x) => x % 2 ? dk(paper, .22) : undefined).rect(0, 20, 18, 3, red)], cap: [18, 18, (p) => p.fill(ink).edge(0x55507a)],
});
sheet('card_drawer', {
  front: [32, 28, (p) => p.planks(3, wood).edge().rect(6, 5, 20, 9, dk(brass, .3)).rect(7, 6, 18, 7, paper).ctr('Q - ?', 7, ink).frame(dk(wood, .5)).disc(16, 21, 4, dk(wood, .45))], side: [64, 22, (p) => p.planks(2, wood).edge().rect(56, 0, 1, 22, dk(wood, .5)).rect(3, 9, 1, 5, dk(wood, .5)).tea(30, 9, 5)],
  cards: [24, 44, (p) => p.fill(paper).map((x, y) => y % 3 === 0 ? dk(paper, .45) : y % 3 === 1 ? 0xffffff : undefined).rect(2, 6, 7, 2, red).rect(13, 15, 7, 2, mint).rect(4, 27, 7, 2, mustard).rect(14, 36, 7, 2, red)], card: [24, 16, (p) => p.fill(paper).edge(0xffffff).rect(0, 3, 24, 1, red).txt('SPOON', 2, 5, ink).scrawl(2, 12, 18, 1)], brass: [8, 8, metal(brass)], in: [8, 8, dk(wood, .45)],
});
sheet('tea_tray', {
  face: [64, 44, (p) => { p.fill(coral).edge(); p.map((x, y) => { const d = Math.max(Math.abs(x - 31.5) / 28, Math.abs(y - 21.5) / 18); return d > .92 && d < 1 ? cream : undefined; }); for (const [x, y, c] of [[14, 12, pink], [50, 32, pink], [48, 12, mustard], [15, 32, mustard]]) p.disc(x, y, 4, c).disc(x, y, 1.6, cream).line(x + 4, y + 3, x + 7, y + 5, mint, 2).line(x - 6, y + 2, x - 4, y, mint, 2); p.ctr('KINDLY', 15, cream).ctr('DO NOT', 23, cream).tea(40, 26, 6, dk(coral, .3)).scuff(6, steel); }],
  rim: [48, 6, (p) => p.fill(coral).edge(lt(coral, .6)).rect(0, 2, 48, 1, cream).chips(5, steel)], under: [16, 16, metal(steel)],
});
sheet('teapot', {
  cosy: [64, 28, (p) => { p.fill(coral); p.map((x, y) => { const z = Math.abs((x % 8) - 4), k = (y + z) % 14; return k < 3 ? cream : k < 5 ? mustard : k > 10 ? violet : undefined; }); p.map((x, y) => (x + (y >> 1)) % 2 === 0 && y % 2 ? dk(coral, .25) : undefined).rect(0, 26, 64, 2, cream).rect(0, 0, 64, 2, cream); }], china: [16, 24, (p) => p.fill(mint).rect(3, 0, 3, 24, lt(mint, .7)).rect(12, 0, 4, 24, dk(mint, .2)).rect(0, 0, 16, 1, mustard)], lid: [32, 12, (p) => p.fill(mint).rect(0, 10, 32, 2, mustard).rect(3, 2, 6, 2, lt(mint, .7))], base: [8, 8, dk(mint, .35)], pom: [16, 16, (p) => p.fill(mustard).speck(40, lt(mustard, .5)).speck(40, dk(mustard, .3))],
});
sheet('office_chair', {
  seat: [48, 48, (p) => { p.fill(coral).weave(dk(coral, .1)).frame(dk(coral, .4)).stitch(3, 3, 44, 3, cream).stitch(3, 44, 44, 44, cream).stitch(3, 3, 3, 44, cream).stitch(44, 3, 44, 44, cream); p.ell(24, 27, 13, 10, dk(coral, .2)).ell(24, 27, 10, 7, dk(coral, .28)).rect(36, 9, 7, 3, cream).rect(37, 12, 4, 2, dk(cream, .3)); }],
  back: [48, 40, (p) => p.fill(coral).weave(dk(coral, .1)).frame(dk(coral, .4)).stitch(3, 3, 44, 3, cream).stitch(3, 36, 44, 36, cream).stitch(24, 3, 24, 36, dk(coral, .4)).rect(8, 9, 18, 8, manila).txt('MINE', 10, 11, ink).rect(12, 27, 5, 5, mint).stitch(11, 26, 17, 26, ink, 1, 1).stitch(11, 32, 17, 32, ink, 1, 1)],
  edge: [48, 8, (p) => p.fill(dk(coral, .2)).rect(0, 0, 48, 1, lt(coral, .3)).rect(0, 6, 48, 2, dk(coral, .5))], shell: [24, 24, (p) => p.fill(rubber).edge(lt(rubber, .3)).screw(3, 3).screw(18, 3).screw(3, 18).screw(18, 18).speck(10, lt(rubber, .2))], leg: [24, 8, metal(steel)], post: [8, 16, (p) => p.fill(steel).rect(1, 0, 2, 16, lt(steel, .7)).rect(5, 0, 3, 16, dk(steel, .4))],
});
sheet('plant_pot', {
  pot: [48, 24, (p) => p.fill(0xc9603f).rect(0, 0, 48, 6, lt(0xc9603f, .15)).rect(0, 6, 48, 1, dk(0xc9603f, .45)).grime(.9, lt(mint, .2)).rect(17, 9, 15, 13, manila).rect(17, 9, 15, 1, lt(manila, .6)).txt('DO', 18, 10, red).txt('NOT', 19, 16, red).line(6, 7, 10, 23, dk(0xc9603f, .4))],
  soil: [16, 16, (p) => p.fill(0x4a2f3a).speck(40, 0x6b4650).speck(20, 0x2c1b2c).speck(5, cream)], leaf: [16, 48, (p) => p.map((x, y, u, v) => { const c = Math.abs(x - 7.5); return c < 1 ? lt(mint, .4) : (Math.round(y + c * 1.3) % 7) < 2 ? 0x2e7a5f : c > 6 ? 0x2a6a62 : 0x4fae72; }).chips(5, mustard)], back: [16, 24, (p) => p.fill(0x357a63).map((x, y) => Math.abs(x - 7.5) < 1 ? mint : (y + Math.abs(x - 8)) % 6 === 0 ? 0x2a6057 : undefined)],
});
sheet('paper_stack', {
  form: [36, 48, (p) => p.fill(paper).edge(0xffffff, dk(paper)).ctr('FORM 88', 3, ink).rect(3, 10, 30, 1, ink).scrawl(3, 13, 30, 3).rect(3, 23, 13, 8, dk(paper, .1)).frame(dk(paper, .12)).rect(4, 24, 11, 6, paper).rect(19, 23, 13, 8, dk(paper, .22)).rect(20, 24, 11, 6, paper).scrawl(3, 35, 28, 3).ring(26, 38, 8, red).txt('NO', 23, 36, red)],
  side: [32, 12, (p) => p.fill(paper).map((x, y) => y % 2 ? dk(paper, .18) : undefined).rect(0, 4, 32, 1, pink).rect(0, 8, 32, 1, mint).speck(20, dk(paper, .35))], str: [4, 4, coral],
});
sheet('telephone', {
  body: [32, 20, (p) => p.fill(coral).edge(lt(coral, .6)).grime(.7).scuff(5, lt(coral, .4)).rect(4, 3, 2, 9, lt(coral, .5))], front: [32, 20, (p) => p.fill(coral).edge(lt(coral, .6)).rect(6, 15, 20, 4, dk(coral, .3)).chips(6, cream)],
  dial: [32, 32, (p) => { p.disc(16, 16, 16, ink).ring(16, 16, 16, 0x55507a); for (let i = 0; i < 10; i++) { const a = -.6 - i * .52; p.disc(16 + Math.cos(a) * 11, 16 + Math.sin(a) * 11, 2.6, cream).px(15.6 + Math.cos(a) * 11, 15.6 + Math.sin(a) * 11, red); } p.disc(16, 16, 5.6, manila).txt('?', 15, 14, red).rect(25, 23, 5, 2, steel); }],
  hand: [24, 12, (p) => p.fill(coral).rect(0, 2, 24, 2, lt(coral, .55)).rect(0, 9, 24, 3, dk(coral, .3))], cup: [16, 16, (p) => { p.fill(ink).ring(8, 8, 8, dk(coral, .3), 2); for (const [x, y] of [[7, 4], [4, 7], [10, 7], [7, 10], [7, 7]]) p.rect(x, y, 2, 2, 0x6d6690); }], cord: [8, 16, (p) => p.fill(rubber).map((x, y) => y % 2 ? lt(rubber, .3) : undefined)], base: [8, 8, rubber],
});
sheet('folder', {
  cover: [60, 44, (p) => p.fill(manila).edge(lt(manila, .7)).dith(dk(manila, .16), (u, v) => .1 + v * .3).rect(0, 41, 60, 1, dk(manila, .3)).ctr('DO NOT', 9, red, 2).ctr('FILE', 22, red, 2).stitch(5, 37, 54, 37, dk(manila, .4)).tea(48, 32, 7).txt('PTO', 3, 3, violet)], back: [16, 16, (p) => p.fill(manila).grime(.6)], tab: [24, 8, (p) => p.fill(lt(manila, .3)).edge().rect(2, 2, 20, 5, paper).ctr('(NONE)', 2, ink)], edge: [32, 5, (p) => p.fill(paper).map((x, y) => y === 0 || y === 4 ? dk(manila, .15) : y % 2 ? dk(paper, .2) : undefined)], page: [16, 12, (p) => p.fill(paper).edge(0xffffff).scrawl(2, 3, 12, 3)],
});
sheet('clipboard', {
  board: [40, 56, (p) => p.fill(0xa8643c).speck(90, dk(0xa8643c, .16)).speck(60, lt(0xa8643c, .2)).edge().chips(9, lt(0xa8643c, .5))], sheet: [34, 44, (p) => { p.fill(paper).edge(0xffffff, dk(paper)).ctr('DUTIES', 3, ink).rect(3, 9, 28, 1, ink); ['LOOK', 'FIND', 'SIGN', 'NAP'].forEach((s, i) => { p.rect(3, 12 + i * 8, 5, 5, dk(paper, .5)).rect(4, 13 + i * 8, 3, 3, paper).txt(s, 11, 12 + i * 8, violet); }); p.line(3, 36, 5, 40, red).line(5, 40, 9, 34, red); }], clip: [16, 8, metal(steel)], edge: [16, 4, dk(0xa8643c, .3)], pen: [16, 4, (p) => p.fill(mustard).rect(0, 0, 16, 1, lt(mustard, .5)).rect(0, 3, 16, 1, dk(mustard)).rect(13, 0, 3, 4, pink).rect(0, 0, 2, 4, cream)],
});
sheet('mop_bucket', {
  side: [64, 26, (p) => p.fill(mustard).edge(lt(mustard, .6)).ctr('PUDDLES', 6, ink).ctr('RETURNED', 13, ink).grime(1).scuff(6, dk(mustard)).chips(9, lt(mustard, .6))], in: [16, 16, dk(mustard, .5)], water: [16, 16, (p) => p.fill(0x7fb3a6).disc(5, 6, 3, 0xb6dccb).disc(11, 10, 2, 0xd3efdc).ring(8, 8, 8, 0x5e9490).speck(8, 0xd3efdc)],
  stick: [6, 40, (p) => p.planks(1, coral, true).rect(0, 0, 6, 3, cream).rect(0, 34, 6, 6, steel)], mop: [24, 16, (p) => p.fill(cream).map((x, y) => x % 3 === 0 ? dk(cream, .4) : x % 3 === 1 ? lt(cream, .6) : undefined).grime(.8, 0x9a8f9c)], press: [24, 12, (p) => p.fill(teal).edge().map((x, y) => x % 4 === 0 && y > 2 ? ink : undefined)], wheel: [8, 8, (p) => p.fill(rubber).disc(4, 4, 2, steel)],
});
sheet('wet_floor_sign', {
  face: [40, 64, (p) => { p.fill(mustard).edge(lt(mustard, .7)).grime(.5).ctr('CAUTION', 5, ink).rect(3, 12, 34, 1, ink); p.map((x, y) => { const v = (y - 15) / 28; return v >= 0 && v <= 1 && Math.abs(x - 19.5) < v * 16 + .5 ? (Math.abs(x - 19.5) > v * 16 - 2 || v > .93 ? ink : cream) : undefined; }); p.ell(24, 33, 4, 3, violet).rect(20, 28, 9, 3, violet).line(20, 33, 12, 38, violet, 2).line(26, 35, 30, 39, violet, 2).line(21, 36, 14, 40, violet, 2).px(22, 29, cream).px(26, 29, cream).ctr('FLOOR', 48, ink, 1).rect(9, 56, 22, 1, ink).rect(9, 59, 14, 1, ink).scuff(6, dk(mustard)); }], back: [16, 16, (p) => p.fill(mustard).grime(.7)], edge: [16, 4, dk(mustard, .25)],
});

// ---------------------------------------------------------------- shopping
sheet('shoe_box', {
  top: [48, 32, (p) => p.fill(pink).edge(lt(pink, .6)).frame(violet, 3).disc(24, 14, 8, cream).rect(23, 7, 3, 9, violet).rect(20, 17, 9, 2, red).ctr('SHH', 24, violet)], lid: [48, 8, (p) => p.fill(pink).edge(lt(pink, .6)).rect(0, 5, 48, 1, violet)],
  side: [48, 20, (p) => p.fill(violet).edge().grime(.6).ctr('QUIET SHOES', 4, pink).ctr('NO SQUEAK', 12, mint).chips(8, manila)], end: [32, 20, (p) => p.fill(violet).edge().grime(.6).rect(5, 3, 22, 14, paper).ctr('LEFT', 4, ink).ctr('SIZE 9', 11, red)], base: [8, 8, manila],
});
sheet('toy_hen', {
  side: [48, 36, (p) => p.fill(cream).edge(lt(cream, .8)).rect(0, 28, 48, 8, mint).ell(20, 19, 12, 8, coral).ell(18, 17, 8, 5, mustard).rect(8, 17, 16, 1, coral).disc(39, 9, 5, 0xffffff).disc(40, 9, 2.6, ink).ell(33, 17, 4, 2.6, pink).chips(9, wood).scuff(4, dk(cream, .3))],
  back: [16, 16, (p) => p.fill(cream).rect(0, 12, 16, 4, mint).grime(.4)], comb: [12, 12, (p) => p.fill(red).edge()], beak: [8, 8, (p) => p.fill(mustard).rect(0, 4, 8, 1, dk(mustard, .5))], wheel: [16, 16, (p) => p.fill(teal).disc(8, 8, 8, teal).ring(8, 8, 8, ink).disc(8, 8, 3, mustard).rect(7, 1, 2, 5, lt(teal, .4))], tread: [16, 4, ink], base: [32, 8, (p) => p.planks(1, wood)],
});
sheet('telly', {
  front: [64, 44, (p) => { p.planks(2, 0xa85a3c).edge().rect(4, 4, 44, 35, dk(violet, .6)).rect(51, 5, 10, 33, cream).disc(56, 11, 4, ink).rect(55, 8, 2, 3, red).disc(56, 21, 4, ink).rect(56, 20, 3, 2, red); for (let i = 0; i < 4; i++) p.rect(52, 28 + i * 2.5, 8, 1, ink); }],
  screen: [40, 31, (p) => { p.fill(0x3f8f93); p.map((x, y) => y % 3 === 0 ? 0x347a86 : undefined).ell(20, 15, 10, 11, 0xf3e2b0).rect(15, 11, 3, 4, ink).rect(22, 12, 3, 3, ink).rect(14, 20, 12, 2, red).px(13, 19, red).px(26, 19, red).rect(0, 26, 40, 5, violet).ctr('BACK SOON', 26, cream).px(0, 0, ink); }],
  side: [32, 32, (p) => p.planks(4, 0xa85a3c).edge()], back: [40, 28, (p) => { p.fill(rubber).edge(lt(rubber, .3)); for (let i = 0; i < 6; i++) p.rect(6, 4 + i * 3, 28, 1, ink); p.rect(12, 21, 16, 6, manila).ctr('NOISY', 21, red); }], steel: [8, 8, metal()], foot: [8, 8, ink],
});
sheet('basket', {
  wire: [48, 24, (p) => { p.fill(null); for (let x = 0; x < 48; x += 6) p.rect(x, 0, 2, 24, lt(steel, .3)); for (let y = 5; y < 24; y += 6) p.rect(0, y, 48, 2, steel); p.rect(0, 0, 48, 4, coral).rect(0, 0, 48, 1, lt(coral, .5)).rect(0, 22, 48, 2, dk(steel, .3)); }],
  floor: [32, 24, (p) => { p.fill(null); for (let x = 0; x < 32; x += 5) p.rect(x, 0, 2, 24, steel); for (let y = 0; y < 24; y += 5) p.rect(0, y, 32, 2, dk(steel, .3)); }], plate: [32, 14, (p) => p.fill(coral).edge(lt(coral, .5)).ctr('MAX 1', 2, cream).ctr('REGRET', 8, cream)], grip: [16, 6, (p) => p.fill(coral).edge()],
});
sheet('mannequin_arm', {
  skin: [32, 32, (p) => p.fill(0xf0c9a8).rect(2, 0, 4, 32, lt(0xf0c9a8, .5)).rect(24, 0, 8, 32, dk(0xf0c9a8, .18)).chips(6, cream).scuff(3, dk(0xf0c9a8, .3))], joint: [16, 6, (p) => p.fill(steel).rect(0, 2, 16, 1, ink).rect(0, 0, 16, 1, lt(steel, .6))], cuff: [32, 12, (p) => p.fill(teal).rect(0, 0, 32, 3, cream).rect(0, 9, 32, 1, dk(teal, .5)).rect(14, 5, 3, 3, mustard)],
  palm: [16, 16, (p) => p.fill(0xf0c9a8).edge().rect(3, 6, 10, 1, dk(0xf0c9a8, .35)).rect(4, 10, 7, 1, dk(0xf0c9a8, .35))], nail: [8, 16, (p) => p.fill(0xf0c9a8).edge().rect(2, 11, 4, 5, red)], end: [16, 16, (p) => p.fill(cream).ring(8, 8, 8, dk(cream)).disc(8, 8, 3, ink).ctr('L', 1, red)], tag: TAG, str: [4, 4, STRING],
});
sheet('biscuit_tin', {
  lid: [40, 40, (p) => p.fill(teal).disc(20, 20, 20, teal).ring(20, 20, 19, mustard, 2).ell(20, 22, 10, 11, cream).rect(13, 9, 14, 5, violet).rect(10, 13, 20, 2, violet).rect(15, 19, 3, 3, ink).rect(22, 19, 3, 3, ink).rect(14, 25, 12, 2, bark).rect(17, 29, 6, 1, red).scuff(3, lt(teal, .3))],
  side: [64, 20, (p) => { p.fill(teal).rect(0, 0, 64, 2, mustard).rect(0, 18, 64, 2, mustard); for (let i = 0; i < 8; i++) if (i < 2 || i > 5) p.disc(4 + i * 8, 10, 3, i % 2 ? pink : cream).px(3 + i * 8, 9, bark).px(5 + i * 8, 11, bark); p.rect(17, 3, 30, 14, cream).ctr('ASSORTED', 4, violet).ctr('BUTTONS', 11, red).chips(8, steel); }], rim: [48, 6, (p) => p.fill(mustard).edge()], base: [8, 8, metal()],
});

// ---------------------------------------------------------------- laboratory
sheet('flask', {
  glass: [48, 24, (p) => p.fill(0xbfe8e0).rect(4, 0, 3, 24, 0xffffff).rect(9, 0, 1, 24, 0xffffff).rect(40, 0, 8, 24, 0x86bfc4).rect(24, 6, 6, 1, ink).rect(24, 11, 9, 1, ink).rect(24, 16, 6, 1, ink)], neck: [24, 12, (p) => p.fill(0xcdeee6).rect(2, 0, 2, 12, 0xffffff).rect(0, 0, 24, 2, 0xffffff)], goo: [32, 16, (p) => p.fill(0xa8d83a).rect(0, 0, 32, 3, 0xe0f58a).disc(8, 9, 2, 0xd8f070).disc(21, 7, 3, 0xd8f070).disc(27, 12, 1.5, 0xf4ffc0).dith(0x5f9a3a, (u, v) => v * .7)],
  top: [16, 16, (p) => p.fill(0xc9ec5e).disc(5, 6, 3, 0xe8f89a).disc(11, 10, 2, 0x8cbf38)], cork: [16, 8, (p) => p.fill(wood).speck(12, dk(wood)).rect(0, 0, 16, 1, lt(wood))], label: [20, 14, (p) => p.fill(paper).edge().ctr('NOT', 2, red).ctr('SOUP', 8, ink)],
});
sheet('sock_jar', {
  glass: [48, 32, (p) => p.fill(0xbfe8e0).rect(4, 0, 3, 32, 0xffffff).rect(10, 0, 1, 32, 0xffffff).rect(38, 0, 10, 32, 0x86bfc4).rect(0, 0, 48, 2, 0xffffff)], fluid: [16, 16, 0x9fd3a8],
  sock: [24, 32, (p) => { p.fill(pink); for (let y = 0; y < 32; y += 8) p.rect(0, y, 24, 4, red); p.rect(0, 0, 24, 5, cream).rect(6, 19, 3, 4, ink).rect(14, 19, 3, 4, ink); }], toe: [16, 16, (p) => p.fill(cream).rect(0, 0, 16, 4, red).stitch(3, 10, 13, 10, violet)],
  lid: [32, 6, (p) => p.fill(mustard).map((x) => x % 4 === 0 ? dk(mustard, .35) : undefined).rect(0, 0, 32, 1, lt(mustard, .6))], cap: [24, 24, (p) => p.fill(mustard).ring(12, 12, 12, dk(mustard)).disc(5, 5, 1.6, ink).disc(17, 7, 1.6, ink).disc(12, 17, 1.6, ink)], label: [28, 16, (p) => p.fill(manila).edge().ctr('SUBJECT', 2, ink).ctr('LEFT', 9, red)],
});
sheet('extinguisher', {
  side: [48, 40, (p) => p.fill(red).rect(5, 0, 3, 40, lt(red, .45)).rect(38, 0, 10, 40, dk(red, .25)).grime(.5, dk(red, .4)).rect(12, 9, 24, 23, cream).ctr('SMALL', 11, ink).ctr('FIRES', 18, ink).ctr('ONLY', 25, red).chips(6, steel)], dome: [32, 8, (p) => p.fill(red).rect(4, 0, 4, 8, lt(red, .5))], steel: [16, 8, metal()], black: [16, 8, (p) => p.fill(ink).rect(0, 1, 16, 1, 0x5a5274)], dial: [12, 12, (p) => p.fill(cream).disc(6, 6, 6, cream).rect(6, 1, 5, 4, leaf).line(6, 7, 3, 3, red)], base: [8, 8, ink],
});
sheet('hard_hat', {
  shell: [64, 24, (p) => p.fill(mustard).rect(8, 0, 4, 24, lt(mustard, .55)).grime(.4).rect(21, 8, 22, 14, cream).ctr('VISIT', 9, ink).ctr('ORS', 16, red).scuff(6, dk(mustard, .3)).chips(6, cream)], ridge: [16, 16, (p) => p.fill(lt(mustard, .3)).edge()], brim: [32, 8, (p) => p.fill(dk(mustard, .12)).edge(lt(mustard, .5))], in: [16, 16, (p) => p.fill(dk(mustard, .5)).rect(0, 6, 16, 3, cream)],
});

// ---------------------------------------------------------------- village
sheet('pail', {
  side: [48, 24, (p) => p.steel(0xa9b9c4).rect(0, 0, 48, 24, 0xa9b9c4).rect(5, 0, 4, 24, lt(0xa9b9c4, .6)).rect(34, 0, 9, 24, dk(0xa9b9c4, .3)).rect(0, 0, 48, 2, lt(0xa9b9c4, .7)).rect(0, 7, 48, 1, dk(0xa9b9c4, .4)).rect(0, 17, 48, 1, dk(0xa9b9c4, .4)).grime(.7, 0x9a5a48).rect(15, 8, 19, 9, coral).ctr('WELL', 10, cream)], in: [16, 16, (p) => p.fill(dk(0xa9b9c4, .55)).rect(3, 0, 2, 16, dk(0xa9b9c4, .3))], base: [16, 16, (p) => p.fill(dk(0xa9b9c4, .45)).disc(9, 9, 4, 0x9a5a48)], wire: [8, 8, metal()], grip: [8, 8, (p) => p.planks(1, wood)],
});
sheet('pumpkin', {
  skin: [64, 32, (p) => { p.fill(0xe8842f); for (let x = 0; x < 64; x += 8) p.rect(x, 0, 2, 32, 0xa8483a).rect(x + 4, 4, 2, 20, 0xf6ab4a); p.rect(21, 10, 8, 3, ink).rect(22, 13, 5, 3, ink).rect(35, 10, 8, 3, ink).rect(36, 13, 5, 3, ink).rect(25, 21, 14, 2, ink).rect(23, 23, 3, 2, ink).rect(38, 23, 3, 2, ink).dith(0xa8483a, (u, v) => (v - .75) * 2); }], stem: [16, 12, (p) => p.fill(leaf).map((x) => x % 4 === 0 ? 0x2a6a62 : undefined)], leaf: [16, 16, (p) => p.fill(leaf).edge().line(2, 14, 13, 2, lt(leaf, .5))],
});
sheet('lantern', {
  pane: [20, 28, (p) => p.fill(0xffd36a).disc(10, 16, 7, 0xffeeb0).ell(10, 18, 3, 6, 0xffffff).ell(10, 20, 2, 3, coral).rect(0, 0, 2, 28, 0xb06a28).rect(18, 0, 2, 28, 0xb06a28)], frame: [16, 28, (p) => p.fill(teal).edge(lt(teal, .5)).grime(.8)], roof: [20, 12, (p) => p.fill(teal).rect(0, 9, 20, 3, dk(teal, .4)).rect(4, 1, 2, 7, lt(teal, .4)).chips(5, brass)], base: [32, 6, (p) => p.fill(teal).edge(lt(teal, .5)).chips(5, brass)], brass: [8, 8, metal(brass)],
});
sheet('log', {
  bark: [48, 48, (p) => { p.fill(bark); for (let i = 0; i < 12; i++) { const x = i * 4, h = p.r.int(10, 30), y = p.r.int(0, 30); p.rect(x, y, 2, h, dk(bark, .45)).rect(x + 2, (y + 14) % 40, 1, h * .6, lt(bark, .3)); } p.ell(33, 12, 8, 6, 0x6fae5a).ell(30, 10, 4, 3, 0xa4cf6a).ell(12, 36, 5, 4, 0x6fae5a); }], end: [24, 24, (p) => p.fill(0xe0b070).ring(12, 12, 12, bark, 2).ring(12, 12, 8, 0xb87840).ring(12, 12, 5, 0xb87840).disc(12, 12, 1.6, 0x8a4a34).line(12, 12, 20, 6, 0x8a4a34)], cap: [16, 8, (p) => p.fill(red).disc(4, 3, 1.6, cream).disc(12, 4, 1.6, cream)], stalk: [8, 8, cream],
});
sheet('garden_gnome', {
  coat: [48, 24, (p) => p.fill(violet).rect(23, 0, 2, 24, dk(violet, .5)).rect(27, 5, 2, 2, mustard).rect(27, 11, 2, 2, mustard).rect(27, 17, 2, 2, mustard).rect(0, 20, 48, 4, dk(violet, .3)).rect(0, 20, 48, 1, mustard).chips(8, cream).grime(.4, leaf)],
  face: [48, 16, (p) => p.fill(0xe9b48c).rect(18, 4, 4, 5, cream).rect(27, 4, 4, 5, cream).rect(20, 6, 2, 3, ink).rect(27, 6, 2, 3, ink).rect(17, 2, 6, 1, bark).rect(26, 3, 6, 1, bark).rect(12, 10, 5, 3, coral).rect(32, 10, 5, 3, coral)],
  beard: [24, 24, (p) => p.fill(leaf).map((x, y) => (x + Math.floor(y / 4) * 3) % 6 < 2 ? 0x2a6a62 : (y % 4) === 0 ? lt(leaf, .35) : undefined)], hat: [48, 24, (p) => p.fill(mustard).rect(6, 0, 4, 24, lt(mustard, .5)).rect(0, 19, 48, 3, red).grime(.4).chips(5, cream)], rose: [16, 16, (p) => { p.fill(dk(mustard, .25)); for (const [x, y] of [[7, 3], [3, 7], [11, 7], [7, 11], [7, 7]]) p.rect(x, y, 2, 2, ink); }],
  nose: [8, 8, (p) => p.fill(coral).rect(1, 1, 3, 3, lt(coral, .5))], hand: [8, 8, (p) => p.fill(0xe9b48c).edge()], file: [16, 20, (p) => p.fill(manila).edge().rect(3, 3, 10, 5, paper).rect(4, 5, 8, 1, ink).disc(8, 14, 3, red)], plinth: [48, 8, (p) => p.fill(0x9a92b4).edge().ctr('ON LEAVE', 2, ink)], top: [16, 16, (p) => p.fill(leaf).speck(20, lt(leaf))],
});
sheet('cone_sign', {
  waffle: [64, 40, (p) => { p.fill(0xe0a24e); p.map((x, y) => (x + y) % 8 < 2 || (x - y + 80) % 8 < 2 ? 0xa8603a : undefined).rect(0, 0, 64, 3, 0xf4c878); }], pink: [64, 28, (p) => p.fill(pink).rect(24, 9, 6, 2, ink).rect(25, 11, 4, 1, ink).rect(35, 9, 6, 2, ink).rect(36, 11, 4, 1, ink).rect(29, 17, 7, 5, dk(red, .3)).rect(30, 20, 5, 2, coral).rect(8, 4, 6, 9, lt(pink, .6)).dith(coral, (u, v) => (v - .6) * 1.6)],
  mint: [48, 20, (p) => { p.fill(mint).rect(6, 3, 5, 7, lt(mint, .7)); for (let i = 0; i < 9; i++) p.rect(3 + (i * 17) % 44, 4 + (i * 7) % 14, 3, 2, bark); }], sauce: [32, 8, (p) => p.fill(red).rect(3, 1, 8, 2, lt(red, .5))], base: [48, 10, (p) => p.fill(teal).edge(lt(teal, .4)).ctr('SOLD OUT', 3, cream)], top: [16, 16, (p) => p.fill(teal).grime(.4)],
});

// ---------------------------------------------------------------- too good to leave behind
const GOLD = 0xf0b82e;
sheet('gold_paperweight', { side: [48, 24, (p) => p.fill(GOLD).rect(0, 0, 48, 2, 0xfff2b0).rect(3, 3, 9, 17, 0xffe07a).rect(38, 0, 10, 24, 0xb8742e).ctr('ONE', 5, 0x8a4a2e).ctr('PAPER', 13, 0x8a4a2e).rect(0, 21, 48, 3, 0xb8742e).line(4, 18, 10, 4, 0xfff6cc, 2)], top: [16, 16, (p) => p.fill(0xffdc6a).edge(0xfff6cc, 0xb8742e)], knob: [32, 12, (p) => p.fill(GOLD).rect(4, 1, 5, 8, 0xfff6cc).rect(22, 0, 10, 12, 0xb8742e)], base: [8, 8, 0x8a4a2e] });
sheet('docket_box', {
  side: [48, 24, (p) => p.fill(teal).edge(lt(teal, .5)).rect(8, 5, 32, 13, manila).ctr('DOCKETS', 6, ink).ctr('PETTY', 12, red).screw(2, 2).screw(43, 2).screw(2, 19).screw(43, 19).chips(8, steel)], end: [24, 24, (p) => p.fill(teal).edge(lt(teal, .5)).rect(6, 9, 12, 5, brass).rect(8, 11, 8, 3, ink).grime(.6)], lid: [48, 32, (p) => p.fill(lt(teal, .12)).edge(lt(teal, .6)).frame(brass, 2).disc(24, 16, 7, brass).ctr('D', 14, ink).scuff(6, lt(teal, .4))], in: [16, 16, dk(teal, .5)],
  wad: [20, 30, (p) => p.fill(0xf7b8c4).edge(cream, coral).frame(coral, 2).ctr('5', 5, red).rect(0, 12, 20, 6, cream).ctr('100', 13, violet).ctr('5', 21, red)], cut: [16, 8, (p) => p.fill(0xf7b8c4).map((x, y) => y % 2 ? cream : undefined).rect(6, 0, 4, 8, cream)], brass: [8, 8, metal(brass)],
});
sheet('silver_trophy', {
  cup: [48, 28, (p) => p.fill(0xc6cce0).rect(5, 0, 4, 28, 0xffffff).rect(11, 0, 1, 28, 0xffffff).rect(34, 0, 10, 28, 0x7d7ba6).rect(0, 0, 48, 2, 0xffffff).rect(16, 7, 17, 13, 0xe9ecf6).ctr('BEST', 8, violet).ctr('LOSER', 14, violet).dith(0x7d7ba6, (u, v) => (v - .7) * 2)], in: [16, 16, (p) => p.fill(0x6a679a).disc(8, 9, 4, 0x8f8cb8)], stem: [32, 12, (p) => p.fill(0xb2b8d2).rect(4, 0, 3, 12, 0xffffff).rect(20, 0, 8, 12, 0x7d7ba6)], ear: [8, 8, (p) => p.fill(0xc6cce0).rect(0, 0, 8, 2, 0xffffff).rect(0, 6, 8, 2, 0x7d7ba6)], plinth: [32, 12, (p) => p.planks(1, 0x7a3c4a).rect(8, 3, 16, 7, brass).ctr('2ND', 4, ink)], wood: [16, 16, (p) => p.planks(1, 0x7a3c4a)],
});

// ---------------------------------------------------------------- tools
sheet('torch', {
  grip: [32, 32, (p) => p.fill(coral).rect(3, 0, 3, 32, lt(coral, .5)).rect(22, 0, 10, 32, dk(coral, .25)).rect(0, 4, 32, 2, ink).rect(0, 9, 32, 2, ink).rect(0, 26, 32, 3, cream).chips(5, cream)], head: [32, 12, (p) => p.fill(cream).rect(0, 0, 32, 3, mustard).rect(3, 0, 3, 12, 0xffffff).rect(22, 3, 10, 9, dk(cream, .2))], lens: [16, 16, (p) => p.fill(0xfff3cf).ring(8, 8, 8, 0xe9b860, 2).disc(8, 8, 3, 0xffffff)], off: [16, 16, (p) => p.fill(0x6a80a0).ring(8, 8, 8, steel, 2).rect(4, 4, 3, 3, 0xcfe0ea)], knob: [8, 8, (p) => p.fill(mustard).edge()], end: [16, 16, (p) => p.fill(ink).disc(8, 8, 4, coral)],
});
sheet('whistle', {
  side: [32, 24, (p) => p.fill(mustard).edge(lt(mustard, .7)).disc(20, 13, 8, dk(mustard, .2)).disc(20, 13, 6, violet).disc(18, 14, 3, coral).grime(.3)], band: [32, 12, (p) => p.fill(mustard).rect(0, 0, 32, 2, lt(mustard, .7)).rect(0, 10, 32, 2, dk(mustard, .35))], hole: [16, 12, (p) => p.fill(mustard).rect(2, 2, 12, 8, ink)], mouth: [12, 8, (p) => p.fill(cream).edge().rect(2, 3, 8, 3, ink)], cord: [4, 4, red], tag: TAG,
});
sheet('camera', {
  front: [48, 32, (p) => p.fill(cream).edge(0xffffff).rect(0, 20, 48, 12, violet).rect(0, 20, 48, 2, mustard).rect(4, 3, 10, 7, ink).rect(5, 4, 8, 5, 0xffe9a8).rect(35, 4, 8, 6, ink).rect(37, 5, 3, 2, 0x8ab6c8).rect(8, 26, 32, 3, ink)], side: [24, 32, (p) => p.fill(cream).edge(0xffffff).rect(0, 20, 24, 12, violet).rect(0, 20, 24, 2, mustard).grime(.4)],
  back: [48, 32, (p) => p.fill(cream).edge(0xffffff).rect(0, 20, 48, 12, violet).rect(35, 4, 8, 6, 0x8ab6c8).rect(4, 5, 26, 12, manila).ctr('HOLD', 6, ink, 1, 4, 26).ctr('STILL', 12, red, 1, 4, 26)], top: [32, 16, (p) => p.fill(cream).edge(0xffffff).grime(.2)], ring: [32, 8, (p) => p.fill(ink).map((x) => x % 4 === 0 ? 0x5a5274 : undefined)], lens: [16, 16, (p) => p.fill(ink).ring(8, 8, 8, steel).disc(8, 8, 5, teal).disc(8, 8, 3, 0x24174a).rect(5, 5, 2, 2, 0xffffff)], shut: [8, 8, (p) => p.fill(red).edge()],
  none: [24, 28, (p) => p.fill(paper).edge(0xffffff).rect(2, 2, 20, 18, teal).rect(2, 14, 20, 6, dk(teal, .4)).rect(9, 7, 6, 13, dk(teal, .25)).ctr('NOBODY', 22, ink)], some: [24, 28, (p) => p.fill(paper).edge(0xffffff).rect(2, 2, 20, 18, violet).ell(12, 13, 6, 9, 0x24174a).rect(2, 20, 20, 1, paper).rect(9, 8, 2, 3, cream).rect(13, 8, 2, 3, cream).ctr('AHEM', 22, red)],
});
sheet('finder', {
  face: [40, 40, (p) => { p.fill(teal).disc(20, 20, 19, paper).ring(20, 20, 19, brass, 2); for (let i = 0; i < 12; i++) { const a = i / 6 * Math.PI; p.rect(19 + Math.sin(a) * 14, 19 - Math.cos(a) * 14, 2, 2, i % 3 ? violet : red); } p.ctr('?', 25, violet).ctr('WARM', 11, coral); }], side: [32, 12, (p) => p.fill(teal).edge(lt(teal, .5)).rect(5, 4, 5, 4, ink).rect(12, 4, 5, 4, ink).rect(22, 4, 5, 4, mustard).grime(.4)], needle: [8, 24, (p) => p.fill(red).rect(0, 0, 3, 24, lt(red, .3))], butt: [8, 8, violet], hub: [8, 8, metal(brass)], grip: [16, 16, (p) => p.planks(1, 0xc8683c, true)], bulb: [8, 8, (p) => p.fill(lime()).rect(1, 1, 3, 3, 0xffffff)], brass: [16, 6, metal(brass)], tag: TAG,
});
function lime() { return 0xc8ef5a; }
sheet('plunger', { cup: [48, 16, (p) => p.fill(red).rect(4, 0, 4, 16, lt(red, .5)).rect(32, 0, 12, 16, dk(red, .3)).rect(0, 13, 48, 3, dk(red, .45))], in: [16, 16, (p) => p.fill(dk(red, .6)).ring(8, 8, 8, dk(red, .3), 2)], stick: [16, 48, (p) => { p.planks(1, wood, true); for (let y = 6; y < 44; y += 10) p.rect(0, y, 16, 3, mustard); }], grain: [48, 8, (p) => { p.planks(1, wood); for (let x = 6; x < 44; x += 10) p.rect(x, 0, 3, 8, mustard); }], end: [8, 8, (p) => p.fill(mint).edge()], tag: TAG });
sheet('boot', {
  side: [40, 32, (p) => p.fill(violet).edge(lt(violet, .4)).rect(0, 26, 40, 6, mustard).rect(0, 26, 40, 1, ink).rect(8, 18, 9, 1, ink).stitch(3, 23, 36, 23, cream).rect(24, 14, 10, 7, cream).ctr('BOING', 14, red, 1, 19, 20).grime(.3)], laces: [16, 24, (p) => { p.fill(violet); for (let y = 2; y < 22; y += 5) p.line(3, y, 12, y + 3, cream).line(12, y, 3, y + 3, cream); }], shaft: [40, 20, (p) => p.fill(violet).rect(4, 0, 3, 20, lt(violet, .4)).rect(28, 0, 12, 20, dk(violet, .3)).rect(0, 0, 40, 4, coral)], toe: [16, 16, (p) => p.fill(coral).edge(lt(coral, .5)).rect(3, 3, 4, 2, lt(coral, .7))], hole: [16, 16, 0x24174a], coil: [16, 8, (p) => p.steel()], plate: [32, 24, (p) => { p.fill(mustard).edge(); for (let i = 0; i < 4; i++) p.rect(3 + i * 7, 3, 4, 18, dk(mustard, .4)); }], rim: [32, 4, dk(mustard, .3)],
});
sheet('thermos', {
  body: [48, 40, (p) => { p.fill(mint); p.map((x, y) => { const a = x % 12 < 5, b = y % 12 < 5; return a && b ? violet : a ? 0x7f9fb0 : b ? lt(mint, .5) : undefined; }).rect(14, 12, 20, 15, manila).ctr('TEA', 14, ink).ctr('SOOTH', 21, red).rect(0, 0, 48, 3, steel).rect(0, 37, 48, 3, steel); }], cup: [32, 14, (p) => p.fill(coral).rect(3, 0, 4, 14, lt(coral, .5)).rect(22, 0, 10, 14, dk(coral, .3)).rect(0, 11, 32, 3, dk(coral, .4))], top: [16, 16, (p) => p.fill(coral).ring(8, 8, 7, lt(coral, .5)).disc(8, 8, 2, cream)], base: [8, 8, metal()], ear: [8, 8, (p) => p.fill(coral).edge()],
});
sheet('lamp', {
  glass: [32, 20, (p) => p.fill(0xffe6a0).rect(0, 0, 32, 3, 0xffc45e).rect(0, 16, 32, 4, 0xffa94a).rect(4, 4, 4, 11, 0xffffff).rect(20, 4, 4, 11, 0xffffff)], dead: [32, 20, (p) => p.fill(0x8a7fae).rect(4, 4, 3, 11, 0xcfc4e4).rect(20, 4, 3, 11, 0xcfc4e4)], cap: [32, 10, (p) => p.fill(coral).edge(lt(coral, .5)).rect(0, 7, 32, 3, dk(coral, .3)).chips(4, cream)], base: [48, 14, (p) => p.fill(coral).edge(lt(coral, .5)).rect(11, 2, 26, 9, cream).ctr('STAY', 4, violet).grime(.4)], bar: [8, 24, metal()], under: [8, 8, ink], knob: [8, 8, (p) => p.fill(mustard).edge()],
});
sheet('ladder', {
  tin: [48, 24, (p) => p.fill(mustard).edge(lt(mustard, .6)).rect(9, 4, 30, 15, cream).ctr('LADDER', 5, ink).ctr('SOFT', 12, red).rect(0, 21, 48, 3, dk(mustard, .3)).chips(6, steel)], top: [24, 24, (p) => p.fill(dk(mustard, .5)).ring(12, 12, 12, mustard, 2)], coil: [32, 8, (p) => p.fill(cream).map((x, y) => (x + y * 2) % 6 < 2 ? dk(cream, .4) : undefined)], rung: [24, 6, (p) => p.planks(1, coral).rect(0, 0, 3, 6, cream).rect(21, 0, 3, 6, cream)], hook: [8, 8, metal()], base: [8, 8, metal(mustard)],
});
// The ladder itself hangs as one tall cut-out strip, repeated along its length.
paint('p_rungs', [32, 32], (P) => { const p = new Patch(P, 0, 0, 32, 32); p.fill(null); for (const x of [2, 26]) p.rect(x, 0, 4, 32, cream).map((i, j) => (i + j) % 5 < 2 ? dk(cream, .4) : undefined, x, 0, 4, 32); for (const y of [5, 21]) p.rect(0, y, 32, 5, coral).rect(0, y, 32, 1, lt(coral, .5)).rect(0, y + 4, 32, 1, dk(coral, .45)); });
/** Where a named patch lies on its sheet, as [u0, v0, u1, v1], a hair inside its edges so neighbours never show. */
export function patchUV(name, k) { const S = SHEETS.get(name), r = S?.r[k]; if (!r) throw new Error(`no patch ${name}.${k}`); const [x, y, w, h] = r, e = .04; return [(x + e) / S.w, 1 - (y + h - e) / S.h, (x + w - e) / S.w, 1 - (y + e) / S.h]; }
