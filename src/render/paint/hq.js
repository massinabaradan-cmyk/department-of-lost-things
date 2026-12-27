// Sub-basement 4: the catalogue wall, its carpet and paper, and one sheet of small patches for all the furniture.
import { paint, tex } from '../textures.js';
import { Patch, SHEETS, C, dk, lt } from './props.js';
const { manila, ink, red, mint, mustard, violet, pink, coral, teal, cream, steel, brass, wood, paper } = C;
const plum = 0x3a2c62;

// mint paper with a small printed luggage tag, every other one the other way up
paint('hq_wall', 64, (P) => {
  P.fill(mint); const n = P.cloud(26, 34, 2); P.ramp([0x86bfa8, 0x93c9b2, mint, 0xaaddc4], (x, y) => .55 + n(x, y) * .4, { dither: .5 });
  for (const [x, y, up] of [[10, 8, 1], [42, 40, 0], [42, 8, 0], [10, 40, 1]]) { P.rect(x, y, 10, 15, 0x7fb8a2).rect(x + 1, y + 1, 8, 13, 0xb8e6cf); const q = up ? y + 2 : y + 10; P.rect(x + 3, q, 4, 3, coral).rect(x + 4, q + 1, 2, 1, teal); for (const k of [6, 9]) P.rect(x + 2, up ? y + k : y + k - 4, 6, 1, 0x7fb8a2); }
});
// painted boards below the rail
paint('hq_dado', [64, 32], (P) => {
  P.fill(teal); for (let i = 0; i < 4; i++) { const x = i * 16; P.rect(x, 0, 16, 32, i % 2 ? 0x2c7880 : teal).rect(x, 0, 1, 32, 0x1f4f68).rect(x + 1, 0, 1, 32, 0x4a9ca0).bevel(x + 4, 5, 9, 19, 0x1f5a70, 0x4a9ca0); }
  P.rect(0, 0, 64, 2, 0x5cb0ae).rect(0, 28, 64, 4, 0x2a3a68).rect(0, 27, 64, 1, 0x1f4f68); for (const [x, y] of [[20, 20], [39, 12], [55, 24], [7, 26]]) P.rect(x, y, 3, 2, 0x7cc4b8);
});
// violet carpet: drawers and buttons, a pattern nobody admits to choosing
paint('hq_carpet', 64, (P) => {
  P.fill(0x5f4c98); const n = P.cloud(20, 20, 2); P.ramp([0x4c3b80, 0x57458e, 0x6552a0], (x, y) => .5 + n(x, y) * .45, { dither: .5 });
  for (const [x, y, a, b] of [[0, 0, mustard, coral], [32, 32, mustard, coral], [32, 0, 0x8d74c8, pink], [0, 32, 0x8d74c8, pink]]) { P.rect(x + 8, y + 8, 16, 16, 0x43336f); for (let i = 0; i < 8; i++) P.rect(x + 15 - i, y + 8 + i, 2 + i * 2, 1, a).rect(x + 15 - i, y + 23 - i, 2 + i * 2, 1, a); P.disc(x + 16, y + 16, 3, 0x43336f).rect(x + 14, y + 15, 2, 2, b).rect(x + 17, y + 15, 2, 2, b); }
});
// catalogue drawers, 4 x 4 to a sheet
paint('hq_cards', 128, (P) => {
  P.fill(0x5a2f45); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = i * 32, y = j * 32, c = P.r.pick([0xc47a44, 0xb86c3e, 0xcf8850, 0xc47a44]), odd = i === 2 && j === 1; P.rect(x + 1, y + 1, 30, 30, odd ? coral : c).bevel(x + 1, y + 1, 30, 30, lt(c, .4), dk(c, .5)); for (let k = 0; k < 3; k++) P.rect(x + 4 + P.r.int(0, 8), y + 5 + k * 9, P.r.int(6, 14), 1, dk(c, .18));
    P.rect(x + 7, y + 6, 18, 10, dk(brass, .35)).rect(x + 8, y + 7, 16, 8, paper).rect(x + 10, y + 9, P.r.int(6, 12), 2, P.r.chance(.3) ? red : violet).rect(x + 10, y + 12, P.r.int(3, 9), 1, violet); P.rect(x + 11, y + 20, 10, 5, dk(c, .55)).rect(x + 11, y + 19, 10, 3, brass).rect(x + 11, y + 19, 10, 1, lt(brass, .6));
  }
});
// ---------------------------------------------------------------- furniture sheet
const W = 128, H = 160, P0 = {
  wood: [0, 0, 32, 32, (p) => p.planks(4, 0xc07a48).edge()], dark: [32, 0, 32, 32, (p) => p.planks(4, 0x6a4470).edge().grime(.4)], steel: [64, 0, 32, 32, (p) => p.fill(mint).edge(lt(mint, .6), dk(mint, .5)).screw(3, 3).screw(27, 3).screw(3, 27).screw(27, 27).grime(.6).scuff(4, lt(mint, .4))],
  sofa: [96, 0, 32, 32, (p) => { p.fill(mustard); for (let x = 0; x < 32; x += 4) p.rect(x, 0, 1, 32, dk(mustard, .3)).rect(x + 1, 0, 1, 32, lt(mustard, .25)); p.frame(dk(mustard, .4)).grime(.4).rect(20, 12, 7, 6, coral).stitch(19, 11, 27, 11, cream).stitch(19, 18, 27, 18, cream); }],
  clock: [0, 32, 32, 32, (p) => { p.fill(null).disc(16, 16, 16, ink).disc(16, 16, 15, red).disc(16, 16, 12.5, cream); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; p.rect(15.2 + Math.sin(a) * 10, 15.2 - Math.cos(a) * 10, 2, 2, i % 3 ? violet : ink); } p.rect(12, 21, 8, 3, manila).rect(13, 22, 6, 1, violet); }],
  radio: [32, 32, 32, 16, (p) => { p.planks(2, wood).edge().rect(2, 2, 15, 12, dk(wood, .55)); for (let i = 0; i < 5; i++) p.rect(3, 3 + i * 2, 13, 1, manila); p.rect(19, 3, 11, 5, 0xffe0a0).rect(24, 3, 1, 5, red).disc(22, 12, 2, cream).disc(27, 12, 2, cream); }],
  kettle: [32, 48, 32, 16, (p) => p.fill(coral).rect(0, 0, 32, 2, lt(coral, .5)).rect(6, 3, 3, 8, lt(coral, .6)).rect(0, 12, 32, 1, cream).grime(.5)],
  rug: [64, 32, 32, 32, (p) => p.fill(coral).frame(manila, 0, 1).frame(violet, 2, 3).frame(mustard, 6, 1).disc(16, 16, 7, pink).disc(16, 16, 5, violet).disc(16, 16, 2, mustard).weave(dk(coral, .1)).speck(12, manila)],
  box: [96, 32, 32, 32, (p) => p.fill(0xd6a066).edge(lt(0xd6a066, .4), dk(0xd6a066, .4)).rect(0, 14, 32, 4, lt(manila, .3)).rect(5, 20, 9, 8, manila).rect(8, 21, 3, 2, red).scrawl(6, 24, 7, 2).txt('LOST', 14, 5, violet).grime(.5)],
  locker: [0, 64, 16, 32, (p) => p.fill(coral).edge(lt(coral, .5), dk(coral, .5)).rect(4, 4, 8, 1, plum).rect(4, 6, 8, 1, plum).rect(4, 8, 8, 1, plum).rect(3, 12, 10, 5, manila).scrawl(4, 14, 8, 1).rect(12, 19, 2, 5, brass).grime(.7)], locker2: [16, 64, 16, 32, (p) => p.fill(mustard).edge(lt(mustard, .5), dk(mustard, .5)).rect(4, 4, 8, 1, plum).rect(4, 6, 8, 1, plum).rect(4, 8, 8, 1, plum).rect(3, 12, 10, 5, cream).rect(5, 13, 5, 3, red).rect(12, 19, 2, 5, steel).grime(.7)],
  lip: [32, 64, 32, 8, (p) => { p.fill(brass).edge(); for (let i = 0; i < 3; i++) p.rect(3 + i * 10, 1, 8, 6, paper).rect(4 + i * 10, 3, 5, 1, i === 1 ? red : violet); }], hazard: [32, 72, 32, 8, (p) => p.map((x, y) => ((x + y) >> 2) % 2 ? mustard : plum)],
  tea: [64, 64, 32, 32, (p) => p.fill(cream).edge(lt(cream, .6), dk(cream, .4)).rect(3, 3, 26, 9, coral).ctr('TEA', 5, cream).rect(8, 14, 16, 12, plum).rect(14, 14, 4, 3, steel).rect(11, 24, 10, 2, steel).rect(26, 15, 3, 3, red).rect(26, 20, 3, 3, mint)],
  fish: [96, 64, 16, 8, (p) => p.fill(null).ell(7, 4, 5, 3, coral).rect(12, 1, 2, 6, mustard).rect(11, 3, 2, 2, coral).px(4, 3, ink).rect(7, 2, 2, 4, cream)], bubble: [112, 64, 16, 8, (p) => p.fill(0xbfeee2)],
  brass: [32, 80, 16, 16, (p) => p.fill(brass).edge(lt(brass, .6), dk(brass, .5)).rect(3, 0, 2, 16, lt(brass, .5)).rect(12, 0, 3, 16, dk(brass, .25))], red: [48, 80, 16, 16, (p) => p.fill(red).edge(lt(red, .4), dk(red, .5)).rect(3, 0, 2, 16, lt(red, .4))],
  books: [96, 72, 32, 24, (p) => { p.fill(plum); let x = 0; while (x < 32) { const w = p.r.int(3, 6), h = p.r.int(15, 23), c = p.r.pick([red, mustard, mint, pink, manila, teal, violet]); p.rect(x, 24 - h, w - 1, h, c).rect(x, 28 - h, w - 1, 2, lt(c, .6)); x += w; } }],
  garden: [0, 96, 32, 32, (p) => { p.fill(0x7fe0d0).rect(0, 14, 32, 18, 0x5cae62).disc(24, 7, 4, 0xfff0a8).ell(7, 13, 9, 5, 0x3a8a5e).ell(22, 15, 10, 4, 0x48985c); for (let i = 0; i < 16; i++) p.rect(p.r() * 32, 18 + p.r() * 13, 2, 2, p.r.pick([pink, red, cream, mustard])); p.rect(14, 19, 4, 13, manila).rect(15, 16, 2, 3, manila); }],
  glass: [32, 96, 32, 32, (p) => p.fill(0x2f9c98).dith(0x68d0bc, (u, v) => 1 - v * 1.3).rect(0, 28, 32, 4, 0xe0b868).speck(10, coral)], cards: [64, 96, 32, 32, (p) => { p.fill(0xc47a44).edge(lt(wood, .4), dk(wood, .5)).rect(6, 5, 20, 11, dk(brass, .3)).rect(7, 6, 18, 9, paper).rect(9, 8, 12, 2, red).rect(9, 12, 8, 1, violet).rect(9, 21, 14, 6, dk(wood, .6)).rect(9, 20, 14, 3, brass); }],
  velvet: [96, 96, 32, 32, (p) => p.fill(0x8c3468).dith(0x6a2860, (u, v) => v * .7).frame(brass, 0, 2)], tag: [0, 128, 16, 32, (p) => p.fill(manila).edge(lt(manila, .6), dk(manila, .35)).disc(8, 5, 3, red).disc(8, 5, 1, plum).scrawl(3, 12, 10, 4, violet, 4).rect(3, 28, 7, 1, red)],
  pattern: [16, 128, 32, 32, (p) => { p.fill(pink); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) p.disc(i * 8 + 4, j * 8 + 4, 3, (i + j) % 2 ? coral : violet).disc(i * 8 + 4, j * 8 + 4, 1, cream); p.edge(); }],
  arrow: [48, 128, 32, 32, (p) => { p.fill(mustard).edge(); p.map((x, y) => (y > 3 && y < 16 && Math.abs(x - 15.5) < y - 3) || (y >= 16 && y < 28 && Math.abs(x - 15.5) < 5) ? plum : undefined); }],
  peg: [80, 128, 32, 32, (p) => { p.fill(0xb8865a).edge(); for (let y = 3; y < 32; y += 5) for (let x = 3; x < 32; x += 5) p.rect(x, y, 2, 2, dk(wood, .55)); p.rect(5, 6, 3, 14, cream).rect(13, 6, 8, 3, red).rect(16, 6, 2, 15, steel).rect(25, 6, 2, 13, mustard); }],
};
paint('hq_atlas', [W, H], (P) => { for (const [x, y, w, h, f] of Object.values(P0)) f(new Patch(P, x, y, w, h)); });
/** uv rectangle of a patch of the furniture sheet, for Geo's uv option. */
export const patch = (n) => { const [x, y, w, h] = P0[n]; return [(x + .02) / W, 1 - (y + h - .02) / H, (x + w - .02) / W, 1 - (y + .02) / H]; };

// ---------------------------------------------------------------- all the office clutter on one sheet: a desk full of it is then a single draw call
const CLUTTER = ['box_file', 'office_chair', 'typewriter', 'telephone', 'card_drawer', 'plant_pot', 'wet_floor_sign', 'teapot', 'desk_lamp', 'mug', 'paper_stack', 'wastebin'], SIDE = 256, spot = new Map();
{ let x = 0, y = 0, row = 0; for (const n of CLUTTER) { const { w, h } = SHEETS.get(n); if (x + w > SIDE) { x = 0; y += row; row = 0; } spot.set(n, [x, y]); x += w; row = Math.max(row, h); } }
paint('hq_clutter', SIDE, (P) => { for (const [n, [x, y]] of spot) P.c.drawImage(tex(`p_${n}`).image, x, y); });
/** uv rectangle of one patch of an office sheet, on the shared clutter sheet. */
export const clutter = (name, part) => { const [X, Y] = spot.get(name), [x, y, w, h] = SHEETS.get(name).r[part]; return [(X + x + .02) / SIDE, 1 - (Y + y + h - .02) / SIDE, (X + x + w - .02) / SIDE, 1 - (Y + y + .02) / SIDE]; };
