// Painted sheets for the lost objects: one small sheet per thing, cut into named patches, and a luggage tag on every one of them.
import { paint } from '../textures.js';
import { Patch as Base, C, dk, lt } from './props.js';
/** Dirt here is one hard, wavy tide mark: dithered grime crawls on things that move about. */
class Patch extends Base { grime(k = .7, c = dk(this.b, .24)) { return this.map((x, y) => y > this.h * (1 - .2 * k) + Math.sin(x * .7) * 1.4 + Math.sin(x * .23) * 1.6 ? c : undefined); } }
const { manila, ink, red, mint, mustard, violet, pink, coral, teal, cream, steel, brass, wood, bark, rubber, paper, leaf } = C;
/** name -> { patch: [u0, v0, u1, v1] } on texture 'lost_<name>' */
export const CUT = new Map();
const tag = (word, c) => [18, 22, (p) => p.fill(manila).edge(lt(manila, .6), dk(manila, .35)).rect(0, 0, 2, 2, dk(manila, .5)).rect(16, 0, 2, 2, dk(manila, .5)).rect(6, 1, 6, 5, red).rect(8, 2, 2, 3, ink).ctr(word, 8, ink).rect(2, 15, 14, 2, c).rect(2, 18, 6, 2, violet)];
function atlas(name, W, word, parts) {
  const list = Object.entries({ ...parts, tag: tag(word, C[['red', 'teal', 'coral', 'violet'][word.charCodeAt(0) % 4]]), str: [4, 4, cream] }).sort((a, b) => b[1][1] - a[1][1] || b[1][0] - a[1][0]), at = {}; let x = 0, y = 0, row = 0;
  for (const [k, [w, h]] of list) { if (x + w > W) { x = 0; y += row; row = 0; } at[k] = [x, y, w, h]; x += w; row = Math.max(row, h); } const H = y + row, e = .06;
  CUT.set(name, Object.fromEntries(Object.entries(at).map(([k, [a, b, w, h]]) => [k, [(a + e) / W, 1 - (b + h - e) / H, (a + w - e) / W, 1 - (b + e) / H]])));
  paint(`lost_${name}`, [W, H], (P) => { for (const [k, [, , f]] of list) { const p = new Patch(P, ...at[k]); typeof f === 'function' ? f(p) : p.fill(f).rect(0, p.h * .7, p.w, p.h, dk(f, .18)); } });
}
const plain = (c) => (p) => p.fill(c).edge(lt(c, .4), dk(c, .35)), metal = (c) => (p) => p.steel(c), board = (c, n = 1, v = false) => (p) => p.planks(n, c, v).edge(lt(c, .35), dk(c, .45));
/** Upright bands of light on something round. */
const round = (c) => (p) => p.fill(c).map((x, y, u) => u % .5 < .08 ? lt(c, .55) : u % .5 < .16 ? lt(c, .25) : u % .5 > .36 ? dk(c, .22) : undefined);

// ---------------------------------------------------------------- lost-a
atlas('umbrella', 64, 'WET', {
  furl: [48, 32, (p) => { p.fill(violet); for (let i = 0; i < 6; i++) p.rect(i * 8, 0, 2, 32, lt(violet, .35)).rect(i * 8 + 5, 0, 3, 32, dk(violet, .35)); p.rect(0, 12, 48, 4, mustard).rect(0, 15, 48, 1, dk(mustard)).rect(20, 12, 4, 4, cream); }],
  top: [32, 40, (p) => { p.fill(violet).map((x, y, u, v) => { const a = Math.abs(u - .5); return a > .44 ? lt(violet, .5) : v > .86 ? mustard : v > .8 ? dk(violet, .4) : undefined; }); for (const [x, y] of [[11, 26], [20, 18], [22, 29], [14, 11]]) p.disc(x, y, 2.4, pink); p.rect(6, 22, 5, 5, mint).stitch(5, 21, 11, 21, ink, 1, 1).stitch(5, 27, 11, 27, ink, 1, 1); }],
  under: [16, 32, (p) => p.fill(dk(violet, .4)).rect(0, 0, 2, 32, steel).rect(7, 0, 1, 32, dk(violet, .6))], shaft: [6, 24, metal(steel)], grip: [10, 24, board(coral, 1, true)],
});
atlas('suitcase', 64, 'MORE', {
  side: [64, 42, (p) => { p.fill(coral).edge().grime(.7).chips(12, cream); p.rect(11, 0, 6, 42, 0x8a4a3c).rect(47, 0, 6, 42, 0x8a4a3c).rect(11, 0, 1, 42, 0xb8705a).rect(47, 0, 1, 42, 0xb8705a).rect(11, 12, 6, 6, brass).rect(13, 14, 2, 2, ink).rect(47, 12, 6, 6, brass).rect(49, 14, 2, 2, ink); p.rect(21, 7, 22, 13, mint).frame(dk(coral, .4)).ctr('MISLAY', 8, violet).ctr('ON SEA', 14, violet).disc(27, 31, 6, mustard).txt('5', 26, 29, ink).rect(35, 26, 10, 9, violet).rect(36, 27, 8, 3, pink).rect(36, 31, 5, 2, cream); }],
  edge: [48, 12, (p) => p.fill(dk(coral, .18)).rect(0, 5, 48, 2, brass).rect(0, 7, 48, 1, dk(brass, .5)).rect(8, 0, 5, 12, 0x8a4a3c).rect(35, 0, 5, 12, 0x8a4a3c).edge()], corner: [8, 8, (p) => p.fill(0x8a4a3c).edge(0xb8705a).rect(3, 3, 2, 2, brass)], grip: [16, 6, plain(0x8a4a3c)],
});
atlas('clock', 64, 'LATE', {
  face: [32, 32, (p) => { p.fill(dk(wood, .35)).disc(16, 16, 16, brass).disc(16, 16, 14, cream).ring(16, 16, 11, dk(cream, .25)); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; p.rect(15 + Math.sin(a) * 11.5, 15 - Math.cos(a) * 11.5, 2, 2, i % 3 ? violet : red); } p.txt('6', 15, 5, ink).txt('12', 13, 22, ink).disc(16, 16, 2, red); }],
  front: [40, 48, (p) => p.planks(3, wood, true).edge().rect(3, 40, 34, 5, dk(wood, .4)).rect(4, 41, 32, 3, brass).ctr('EARLIER', 34, cream)], side: [16, 48, board(wood, 1, true)], foot: [48, 8, board(dk(wood, .25))], hand: [4, 16, plain(ink)], bell: [16, 12, metal(brass)], bob: [10, 10, (p) => p.fill(brass).disc(5, 5, 5, lt(brass, .5)).disc(5, 6, 3, brass)],
});
atlas('phone', 64, 'YES?', {
  body: [40, 24, (p) => p.fill(teal).edge(lt(teal, .5)).rect(4, 3, 3, 10, lt(teal, .4)).grime(.7).scuff(4, lt(teal, .4)).rect(28, 14, 8, 6, manila).txt('?', 31, 15, red)],
  dial: [32, 32, (p) => { p.fill(teal).disc(16, 16, 16, cream).ring(16, 16, 16, dk(cream, .35)); for (let i = 0; i < 8; i++) { const a = -.4 - i * .62; p.disc(16 + Math.cos(a) * 11, 16 + Math.sin(a) * 11, 2.8, ink); } p.disc(16, 16, 6, mustard).ctr('NO', 14, ink); }],
  hand: [32, 10, (p) => p.fill(ink).rect(0, 1, 32, 2, 0x6d6690).rect(0, 7, 32, 3, 0x120f1f)], cup: [12, 12, (p) => p.fill(ink).disc(6, 6, 5, 0x55507a).rect(3, 3, 2, 2, ink).rect(7, 3, 2, 2, ink).rect(3, 7, 2, 2, ink).rect(7, 7, 2, 2, ink)], cradle: [12, 8, metal(brass)],
});
atlas('chair', 64, 'SIT', {
  seat: [32, 32, (p) => { p.fill(red).edge(lt(red, .4)).frame(mustard, 2).stitch(4, 4, 28, 4, cream).ell(16, 18, 10, 8, dk(red, .25)).ell(16, 18, 7, 5, dk(red, .4)); }],
  back: [32, 40, (p) => { p.planks(4, wood, true).edge(); p.ell(10, 14, 5, 6, cream).ell(22, 14, 5, 6, cream).disc(11, 15, 2.6, ink).disc(23, 15, 2.6, ink).rect(5, 7, 10, 2, dk(wood, .6)).rect(17, 7, 10, 2, dk(wood, .6)).rect(11, 27, 10, 3, dk(wood, .6)).rect(9, 25, 2, 3, dk(wood, .6)).rect(21, 25, 2, 3, dk(wood, .6)); }],
  rear: [24, 32, board(wood, 3, true)], leg: [8, 32, (p) => p.planks(1, wood, true).rect(0, 26, 8, 6, dk(wood, .5)).rect(0, 6, 8, 2, mustard)], rail: [24, 6, board(dk(wood, .15))],
});
atlas('jar', 64, 'THU', {
  glass: [48, 32, (p) => { p.fill(0x7fc8b8).rect(0, 26, 48, 6, 0x4f9a98).rect(0, 0, 48, 2, 0xc9f2dc); for (const x of [2, 26]) p.rect(x, 3, 4, 20, 0xc9f2dc).rect(x + 5, 6, 2, 12, 0xa5dfcc); p.rect(10, 9, 14, 14, paper).rect(10, 9, 14, 2, red).txt('THU', 11, 14, ink).rect(34, 9, 12, 12, 0xa5dfcc); }],
  lid: [32, 10, (p) => p.fill(brass).map((x) => x % 4 === 0 ? dk(brass, .4) : x % 4 === 1 ? lt(brass, .5) : undefined).rect(0, 8, 32, 2, dk(brass, .5))], top: [16, 16, (p) => p.fill(brass).disc(8, 8, 7, lt(brass, .25)).rect(4, 5, 2, 2, ink).rect(10, 5, 2, 2, ink).rect(7, 10, 2, 2, ink)], glow: [16, 16, (p) => p.fill(0xfff0a0).disc(8, 8, 5, 0xffffe0).rect(4, 6, 2, 3, coral).rect(10, 6, 2, 3, coral)],
});
atlas('boot', 64, 'HOP', {
  shaft: [64, 28, (p) => { p.fill(mustard).edge().rect(0, 0, 64, 5, dk(mustard, .4)).rect(0, 4, 64, 1, cream); p.grime(.7); for (let i = 0; i < 4; i++) p.line(26, 8 + i * 5, 37, 12 + i * 5, cream, 2).rect(24, 8 + i * 5, 3, 2, ink).rect(38, 8 + i * 5, 3, 2, ink); p.stitch(2, 24, 62, 24, cream); }],
  foot: [40, 20, (p) => p.fill(mustard).edge().stitch(1, 5, 39, 5, cream).grime(1).ell(30, 8, 6, 3, lt(mustard, .5)).rect(4, 9, 8, 7, coral).stitch(3, 8, 13, 8, ink, 1, 1).stitch(3, 16, 13, 16, ink, 1, 1)], toe: [20, 20, (p) => p.fill(mustard).edge().rect(0, 12, 20, 2, dk(mustard, .4)).ell(8, 6, 5, 3, lt(mustard, .5)).grime(1)], sole: [40, 8, (p) => p.fill(rubber).rect(0, 0, 40, 2, cream).map((x, y) => y > 4 && x % 6 < 2 ? ink : undefined)], in: [8, 8, dk(bark, .4)],
});
atlas('mirror', 64, 'YOU', {
  glass: [40, 64, (p) => { p.fill(0x5c9aa6).map((x, y) => { const k = (x + y * .7) % 46; return k < 7 ? 0x9fd6d2 : k < 10 ? 0x7ab8bc : y > 48 ? 0x47788e : undefined; }); p.frame(0x35516e, 0, 2).rect(4, 54, 3, 4, 0x35516e).rect(33, 6, 3, 3, 0x35516e).rect(31, 9, 2, 5, 0x35516e); }],
  frame: [48, 10, (p) => { p.fill(brass).rect(0, 0, 48, 2, lt(brass, .6)).rect(0, 8, 48, 2, dk(brass, .5)); for (let i = 0; i < 6; i++) p.disc(4 + i * 8, 5, 2.4, i % 2 ? coral : dk(brass, .3)); }], back: [24, 32, board(bark, 3, true)], foot: [24, 8, metal(brass)], shade: [24, 48, (p) => { p.fill(null).ell(12, 12, 10, 7, violet).rect(5, 17, 14, 4, violet).ell(12, 33, 10, 14, violet).rect(6, 9, 4, 5, cream).rect(14, 9, 4, 5, cream).rect(8, 11, 2, 3, ink).rect(16, 11, 2, 3, ink).rect(11, 0, 2, 7, violet).rect(8, 25, 8, 2, dk(violet, .4)); }],
});
atlas('kettle', 64, 'HOT', {
  body: [64, 32, (p) => { p.fill(red).rect(0, 0, 64, 2, lt(red, .5)).grime(.8); for (const x of [4, 36]) p.rect(x, 5, 4, 16, lt(red, .45)).rect(x + 5, 7, 2, 9, lt(red, .25)); for (const x of [18, 50]) p.disc(x, 13, 5, cream).disc(x, 13, 2, mustard); p.rect(0, 26, 64, 2, cream).chips(8, steel); }], lid: [32, 10, (p) => p.fill(red).rect(0, 7, 32, 3, cream).rect(4, 1, 4, 4, lt(red, .5))], spout: [16, 24, round(red)], grip: [16, 8, board(wood)], steam: [16, 16, (p) => p.fill(null).disc(8, 8, 7, 0xd7e6ea).disc(6, 6, 4, 0xf4fbf4).rect(9, 11, 4, 3, 0xaec5d2)], base: [8, 8, dk(red, .55)],
});
atlas('globe', 64, 'N', {
  map: [64, 40, (p) => { p.fill(0x3f9aa6).rect(0, 19, 64, 1, 0x7cc6c0); for (const x of [0, 16, 32, 48]) p.rect(x, 0, 1, 40, 0x2f7f86); const land = (c, l) => l.forEach(([x, y, a, b]) => p.ell(x, y, a, b, c)); land(leaf, [[12, 13, 8, 6], [17, 22, 4, 8], [8, 30, 5, 3]]); land(mustard, [[37, 15, 9, 5], [42, 25, 4, 7]]); land(pink, [[55, 26, 6, 5], [57, 11, 4, 3]]); p.rect(0, 0, 64, 5, cream).rect(0, 36, 64, 4, cream).txt('LOST', 32, 13, ink).txt('?', 11, 20, red).line(18, 12, 34, 24, red); }],
  ring: [32, 6, metal(brass)], stand: [32, 12, board(bark)], arrow: [8, 16, (p) => p.fill(red).edge(lt(red, .5)).txt('N', 2, 5, cream)],
});
atlas('trumpet', 64, 'TOOT', {
  tube: [32, 8, metal(brass)], bell: [48, 24, (p) => p.fill(lt(brass, .22)).map((x, y, u, v) => (u * 4) % 1 < .16 ? lt(brass, .7) : (u * 4) % 1 > .7 ? dk(brass, .3) : v < .12 ? lt(brass, .5) : undefined).rect(8, 10, 5, 3, dk(brass, .45)).rect(30, 6, 4, 3, dk(brass, .45))], in: [24, 24, (p) => p.fill(dk(brass, .35)).disc(12, 12, 8, dk(brass, .55)).disc(12, 12, 4, ink)], valve: [8, 20, (p) => p.steel(steel).rect(0, 0, 8, 4, cream).rect(0, 4, 8, 1, ink).rect(0, 13, 8, 2, brass)], key: [8, 8, plain(coral)],
});
atlas('snowglobe', 64, 'BRR', {
  glass: [64, 32, (p) => { p.fill(0x6fb4cf).rect(0, 22, 64, 10, 0xe8f4ee).rect(0, 20, 64, 3, 0xb9dbe2).rect(0, 0, 64, 5, 0x4d8bb4); for (const x of [5, 27, 48]) p.rect(x, 5, 3, 9, 0xd9f2f4).rect(x + 4, 6, 1, 4, 0xa8d8e4); for (const [x, c] of [[13, coral], [36, violet], [56, mustard]]) p.rect(x, 15, 6, 8, c).rect(x - 1, 13, 8, 3, 0xe8f4ee).rect(x + 2, 18, 2, 3, 0xfff0a0); }],
  base: [48, 14, (p) => p.fill(teal).rect(0, 0, 48, 2, brass).rect(0, 12, 48, 2, dk(teal, .5)).grime(.5).ctr('LITTLE', 5, cream, 1, 0, 24).ctr('MISLAY', 5, cream, 1, 24, 24)], flake: [8, 8, (p) => p.fill(null).rect(2, 2, 4, 4, 0xf4fbf4)],
});
atlas('sock', 48, 'LEFT', {
  leg: [24, 40, (p) => { for (let y = 0; y < 40; y += 5) p.rect(0, y, 24, 5, (y / 5) % 2 ? coral : cream); p.rect(0, 0, 24, 6, teal).map((x, y) => y < 6 && x % 3 === 0 ? dk(teal, .35) : undefined).rect(20, 6, 4, 34, dk(coral, .3)).rect(6, 27, 6, 6, mint).stitch(5, 26, 12, 26, ink, 1, 1).stitch(5, 33, 12, 33, ink, 1, 1); }],
  foot: [24, 16, (p) => { for (let x = 0; x < 24; x += 5) p.rect(x, 0, 5, 16, (x / 5) % 2 ? coral : cream); p.grime(.4).txt('L', 11, 5, ink); }], toe: [12, 16, (p) => p.fill(teal).edge().stitch(1, 2, 1, 14, cream)], edge: [8, 24, dk(coral, .25)], heel: [8, 8, (p) => p.fill(teal).stitch(1, 1, 7, 7, cream)],
});

// ---------------------------------------------------------------- lost-b
atlas('duck', 64, 'DUCK', {
  body: [48, 24, (p) => { p.fill(mustard).rect(0, 0, 48, 2, lt(mustard, .5)).grime(.8).chips(8, steel); for (const x of [10, 34]) p.ell(x, 12, 8, 6, coral).ell(x, 10, 7, 4, lt(coral, .25)).line(x - 5, 14, x + 5, 14, cream); p.rect(22, 0, 1, 24, dk(mustard, .4)).rect(22, 4, 2, 2, steel).rect(22, 18, 2, 2, steel); }],
  head: [32, 16, (p) => p.fill(teal).rect(0, 13, 32, 3, cream).disc(8, 6, 4, cream).disc(24, 6, 4, cream).disc(9, 6, 2, ink).disc(23, 6, 2, ink)], bill: [12, 8, (p) => p.fill(coral).edge().rect(0, 4, 12, 1, dk(coral, .5))], foot: [12, 12, (p) => p.fill(coral).edge().rect(3, 6, 1, 6, dk(coral, .5)).rect(8, 6, 1, 6, dk(coral, .5))], key: [16, 12, (p) => p.fill(null).disc(4, 6, 4, brass).disc(12, 6, 4, brass).rect(3, 5, 2, 2, ink).rect(11, 5, 2, 2, ink).rect(6, 4, 4, 4, dk(brass, .2))],
});
const face = (stone) => (p) => { const d = dk(stone, .3), l = lt(stone, .5); p.fill(stone).rect(0, 0, 40, 6, d).rect(5, 13, 12, 3, d).rect(23, 13, 12, 3, d).rect(7, 17, 9, 5, l).rect(24, 17, 9, 5, l).rect(10, 18, 3, 4, dk(stone, .6)).rect(27, 18, 3, 4, dk(stone, .6)).rect(18, 15, 4, 12, l).rect(22, 17, 2, 11, d).rect(7, 29, 12, 4, dk(stone, .45)).rect(21, 29, 12, 4, dk(stone, .45)).rect(17, 30, 6, 2, dk(stone, .45)).rect(4, 28, 4, 2, dk(stone, .45)).rect(32, 28, 4, 2, dk(stone, .45)).rect(15, 35, 10, 2, d); };
atlas('bust', 64, 'HMM', {
  face: [40, 40, face(0xb8aec8)], side: [24, 40, (p) => p.fill(0xb8aec8).rect(0, 0, 24, 12, dk(0xb8aec8, .3)).rect(2, 3, 12, 2, 0xb8aec8).rect(6, 7, 14, 2, 0xb8aec8).rect(9, 16, 7, 10, lt(0xb8aec8, .4)).rect(11, 18, 3, 6, dk(0xb8aec8, .5))], robe: [48, 24, (p) => { p.fill(0xa79cbc); for (let i = 0; i < 6; i++) p.line(24 + (i - 3) * 3, 0, i * 9, 24, i % 2 ? dk(0xa79cbc, .3) : lt(0xa79cbc, .5), 3); }], plinth: [40, 16, (p) => p.fill(teal).edge(lt(teal, .4)).grime(.5).rect(5, 3, 30, 9, brass).ctr('A MAN', 5, ink)], top: [16, 16, dk(0xb8aec8, .2)],
});
atlas('carpet', 64, 'LONG', {
  roll: [64, 48, (p) => { p.fill(red); for (let x = 0; x < 64; x += 16) for (let y = 0; y < 48; y += 16) { p.map((i, j) => { const d = Math.abs(i - x - 7.5) + Math.abs(j - y - 7.5); return d < 3 ? cream : d < 5 ? teal : d < 7 ? mustard : undefined; }, x, y, 16, 16); } p.rect(0, 0, 3, 48, violet).rect(61, 0, 3, 48, violet).rect(3, 0, 2, 48, mustard).rect(59, 0, 2, 48, mustard).rect(20, 0, 3, 48, bark).rect(42, 0, 3, 48, bark); }],
  end: [32, 32, (p) => { p.fill(dk(red, .5)).map((x, y) => { const a = Math.atan2(y - 15.5, x - 15.5) / 6.283, d = Math.hypot(x - 15.5, y - 15.5) / 5 - a; return (d % 1 + 1) % 1 < .5 ? 0xd7b896 : undefined; }).disc(16, 16, 2, ink); }], fringe: [32, 8, (p) => p.fill(null).map((x, y) => y < 2 || x % 4 < 2 ? cream : undefined)],
});
atlas('balloon', 64, 'UP', {
  skin: [48, 32, (p) => { p.fill(pink).rect(0, 24, 48, 8, dk(pink, .22)); for (const x of [4, 28]) p.rect(x, 7, 4, 9, 0xfff1ee).rect(x + 5, 6, 2, 5, lt(pink, .5)); p.rect(12, 14, 3, 3, violet).rect(20, 14, 3, 3, violet).rect(14, 20, 7, 2, violet); }], brick: [32, 16, (p) => p.fill(0xb8543f).edge(lt(coral, .4)).rect(4, 4, 24, 8, dk(0xb8543f, .3)).ctr('STAY', 5, cream).chips(8, cream)], end: [16, 16, (p) => p.fill(0xa84a3a).edge(lt(coral, .3)).grime(.6)], line: [4, 16, cream], knot: [8, 8, dk(pink, .35)],
});
atlas('handle', 48, 'KNOB', {
  plate: [20, 48, (p) => p.fill(brass).edge(lt(brass, .6), dk(brass, .5)).screw(9, 3).screw(9, 42).frame(dk(brass, .25), 2).rect(8, 30, 5, 5, ink).rect(9, 34, 3, 6, ink).grime(.4)], bar: [24, 10, metal(brass)], end: [10, 10, (p) => p.fill(brass).disc(5, 5, 4, lt(brass, .4))], wood: [20, 48, (p) => p.planks(2, coral, true).chips(12, 0x7a3a34)], light: [8, 8, 0xd8fff0],
});
atlas('lamp', 64, 'SHY', {
  shade: [64, 28, (p) => { p.fill(mint).grime(.4); for (let x = 0; x < 64; x += 8) p.rect(x, 0, 2, 28, dk(mint, .25)); p.rect(0, 0, 64, 2, coral).rect(0, 22, 64, 3, coral).map((x, y) => y > 24 ? (x % 4 < 2 ? coral : dk(mint, .3)) : undefined).rect(18, 8, 5, 5, violet).stitch(17, 7, 24, 7, ink, 1, 1); }],
  lit: [64, 28, (p) => { p.fill(0xffe7a0).rect(0, 0, 64, 6, 0xffd078).rect(0, 20, 64, 8, 0xffb868); for (let x = 0; x < 64; x += 8) p.rect(x, 0, 2, 28, 0xe89a5a); p.rect(0, 22, 64, 3, coral); }], pole: [8, 48, (p) => p.planks(1, bark, true).rect(0, 14, 8, 4, brass).rect(0, 34, 8, 4, brass)], foot: [40, 12, (p) => p.planks(1, bark).edge().rect(0, 2, 40, 2, brass)], bulb: [12, 12, (p) => p.fill(0xb9a8c8).disc(5, 5, 3, cream)], on: [12, 12, (p) => p.fill(0xfff6c8)],
});
atlas('horse', 64, 'WHOA', {
  body: [48, 28, (p) => { p.fill(cream).edge().grime(.5); for (const [x, y, r] of [[8, 9, 4], [40, 17, 5], [31, 5, 3], [13, 20, 3]]) p.disc(x, y, r, teal); p.rect(17, 0, 15, 19, red).rect(17, 17, 15, 2, mustard).rect(17, 0, 1, 19, mustard).rect(31, 0, 1, 19, mustard).chips(8, wood); }],
  head: [32, 24, (p) => { p.fill(cream).edge().rect(22, 0, 10, 24, lt(pink, .2)).disc(13, 8, 4, ink).rect(12, 5, 2, 2, cream).rect(26, 12, 3, 4, violet).rect(17, 0, 3, 24, red).rect(17, 11, 15, 2, red).rect(24, 19, 8, 2, dk(coral, .4)); }],
  mane: [16, 24, (p) => p.fill(coral).map((x, y) => (x + (y >> 1)) % 6 < 2 ? dk(coral, .35) : undefined)], leg: [10, 24, (p) => p.fill(cream).edge().rect(0, 18, 10, 6, violet).rect(0, 10, 10, 2, red)], rock: [48, 8, (p) => p.planks(1, coral).rect(0, 0, 48, 2, mustard).chips(6, wood)], bar: [16, 6, board(wood)],
});
atlas('echo', 64, 'WHAT', {
  tin: [64, 28, (p) => { p.fill(teal).rect(0, 0, 64, 2, steel).rect(0, 26, 64, 2, dk(steel, .4)).rect(6, 5, 24, 17, cream).rect(38, 5, 24, 17, cream); for (const x of [6, 38]) p.txt('ECHO', x + 4, 7, red).txt('CHO', x + 6, 13, coral).txt('O', x + 10, 17, pink); p.rect(33, 0, 2, 28, dk(teal, .4)).chips(6, steel); }], lid: [16, 16, (p) => p.fill(steel).disc(8, 8, 7, lt(steel, .4)).disc(8, 8, 5, steel)], in: [16, 16, (p) => p.fill(ink).disc(8, 8, 6, dk(teal, .5)).disc(8, 8, 3, ink)], rim: [24, 6, metal(steel)],
});
atlas('cake', 64, 'WISH', {
  side: [48, 20, (p) => { p.fill(0xe8b070).rect(0, 8, 48, 4, red).rect(0, 11, 48, 1, dk(red, .4)).rect(0, 0, 48, 4, pink); for (let i = 0; i < 8; i++) p.rect(i * 6 + 1, 3, 3, 2 + i % 3 * 2, pink); p.rect(6, 15, 3, 2, dk(0xe8b070, .3)).rect(20, 14, 4, 2, dk(0xe8b070, .3)).rect(38, 16, 3, 2, dk(0xe8b070, .3)); }], top: [32, 32, (p) => { p.fill(pink).disc(16, 16, 16, lt(pink, .3)).ring(16, 16, 15, 0xffffff, 3); p.ctr('SORRY', 21, red); for (const [x, y, c] of [[9, 9, teal], [22, 8, mustard], [25, 16, violet], [6, 17, coral]]) p.rect(x, y, 3, 2, c); }],
  plate: [32, 8, (p) => p.fill(mint).rect(0, 0, 32, 2, cream).rect(0, 6, 32, 2, dk(mint, .4))], candle: [8, 16, (p) => p.fill(cream).line(0, 2, 8, 6, teal, 2).line(0, 8, 8, 12, teal, 2)], flame: [8, 12, (p) => p.fill(0xffc040).ell(4, 7, 3, 4, 0xfff6c8).rect(0, 0, 8, 2, coral)], berry: [8, 8, (p) => p.fill(red).rect(2, 2, 2, 2, cream)],
});
atlas('magnet', 64, 'GRIP', {
  arm: [32, 16, (p) => p.fill(red).edge(lt(red, .5)).rect(2, 3, 26, 3, lt(red, .35)).grime(.6).scuff(5, lt(red, .5))], tip: [16, 16, (p) => p.fill(steel).rect(0, 0, 16, 3, lt(steel, .7)).rect(0, 12, 16, 4, dk(steel, .4)).rect(4, 5, 3, 3, dk(steel, .3))], face: [16, 16, (p) => p.fill(steel).edge().ctr('+', 5, red)], bow: [32, 16, (p) => p.fill(red).edge(lt(red, .5)).ctr('MINE', 5, cream)],
});
atlas('ball', 64, 'HEEL', {
  skin: [64, 40, (p) => { p.fill(0x3d8f9a); const cl = [0x5fc0b4, 0x2f6f8c, 0x5b4b8a]; for (let i = 0; i < 9; i++) { const x = p.r() * 64, y = p.r() * 40, c = cl[i % 3]; for (let k = 0; k < 12; k++) p.rect((x + k * 2) % 64, y + Math.sin(k * .7 + i) * 4, 4, 3, c); } p.rect(27, 8, 4, 4, ink).rect(34, 8, 4, 4, ink).rect(30, 15, 5, 4, ink).rect(27, 7, 4, 1, lt(teal, .6)).rect(34, 7, 4, 1, lt(teal, .6)).txt('GOOD', 25, 24, cream).rect(5, 6, 6, 4, 0xd0f4e4); }],
});
atlas('fishbowl', 64, 'BLUB', {
  bowl: [64, 28, (p) => { p.fill(0x57a9bd).rect(0, 0, 64, 6, 0xb6e4dc).rect(0, 6, 64, 2, 0xe4fbf0).rect(0, 22, 64, 6, pink); for (let i = 0; i < 9; i++) p.rect(i * 7 + 2, 22 + i % 2 * 2, 4, 2, i % 3 ? coral : cream); for (const x of [4, 36]) p.rect(x, 9, 3, 9, 0xb6e4dc); p.rect(18, 14, 2, 9, leaf).rect(21, 11, 2, 12, leaf).rect(52, 13, 2, 10, leaf).rect(49, 16, 2, 7, leaf); }],
  water: [16, 16, (p) => p.fill(0x7cc6cf).disc(8, 8, 5, 0xa5dfdc).rect(5, 5, 4, 2, 0xe4fbf0)], fish: [16, 10, (p) => p.fill(coral).edge().rect(11, 2, 3, 3, cream).rect(12, 3, 2, 2, ink).rect(6, 0, 2, 10, cream).rect(14, 7, 2, 1, ink)], fin: [8, 8, (p) => p.fill(mustard).rect(0, 2, 8, 1, dk(mustard, .4)).rect(0, 5, 8, 1, dk(mustard, .4))], rim: [24, 4, 0xe4fbf0],
});
atlas('accordion', 64, 'PFFT', {
  left: [32, 40, (p) => { p.fill(violet).edge(lt(violet, .5)).frame(mustard, 2); for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) p.disc(9 + i * 7, 8 + j * 6, 2, cream); p.rect(2, 36, 28, 1, mustard); }], keys: [16, 40, (p) => { p.fill(cream); for (let j = 0; j < 8; j++) p.rect(0, j * 5, 16, 1, dk(cream, .5)); for (const j of [1, 2, 4, 5, 6]) p.rect(0, j * 5 - 1, 9, 3, ink); }], wall: [16, 40, plain(violet)], fold: [24, 32, (p) => p.fill(red).map((x) => x % 6 < 2 ? lt(red, .35) : x % 6 > 3 ? dk(red, .4) : undefined).rect(0, 0, 24, 2, mustard).rect(0, 30, 24, 2, mustard)], strap: [24, 6, (p) => p.fill(bark).edge().stitch(1, 2, 23, 2, cream)],
});
