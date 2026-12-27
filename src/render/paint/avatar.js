// The clerks' fur. One 256 px skin per look, one shared sheet for hats, faces and neckwear, one luggage tag per name.
import { paint, Painter } from '../textures.js';
import { onHead } from '../../player/sculpt.js';
const INK = 0x1e1b2e, CREAM = 0xfff1d6, RED = 0xd1373f;
const mix = (a, b, k) => [16, 8, 0].reduce((o, s) => o | (Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) << s), 0);
const dark = (c, k = .3) => mix(c, 0x3a1c5a, k), pale = (c, k = .3) => mix(c, 0xfff4d8, k), lum = (c) => (((c >> 16) & 255) * .3 + ((c >> 8) & 255) * .59 + (c & 255) * .11) / 255;
const mul = (c, k) => [16, 8, 0].reduce((o, s) => o | (Math.round(((c >> s) & 255) * k) << s), 0);
/** Paint a piece of an atlas in its own coordinates; it cannot spill into its neighbours. */
function piece(P, x, y, w, h, fn) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const q = new Painter(cv, `clerk${x},${y},${w}`); fn(q, w, h); P.c.drawImage(cv, x, y); }
/** Where things are on the skin, in pixels from the top left. head = the whole head, unrolled round the mouth; body, arm, leg and finger wrap once round. */
export const SKIN = { head: [0, 0, 128, 128], body: [128, 0, 128, 72], arm: [128, 72, 64, 56], leg: [192, 72, 64, 56], palm: [0, 128, 64, 48], finger: [64, 128, 32, 48], foot: [96, 128, 48, 48], fur: [144, 128, 48, 48], tail: [192, 128, 64, 32], ear: [192, 160, 32, 32], white: [224, 160, 32, 32], iris: [144, 176, 32, 32], mouth: [176, 192, 48, 24], lid: [0, 176, 48, 16], brow: [48, 176, 16, 16], tongue: [64, 176, 24, 32], tooth: [88, 176, 8, 8] };
/** Where the skin is for every fourth pixel of the head cell, once for everybody. */
let map = null; const headMap = () => map ??= (() => { const n = 65, a = new Float32Array(n * n * 3); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) a.set(onHead((i / (n - 1) - .5) * 2 * Math.PI, (.5 - j / (n - 1)) * 2 * Math.PI), (j * n + i) * 3); return (x, y) => { const i = Math.min(63, x >> 1), j = Math.min(63, y >> 1), u = x / 2 - i, v = y / 2 - j, q = (k, c) => a[k * 3 + c]; return [0, 1, 2].map((c) => (q(j * n + i, c) * (1 - u) + q(j * n + i + 1, c) * u) * (1 - v) + (q(j * n + n + i, c) * (1 - u) + q(j * n + n + i + 1, c) * u) * v); }; })();

/** A coat as three colours: in the shade, itself, in the light. Soft in between. */
const coat = (c) => (lum(c) > .8 ? [mix(c, 0x4a4660, .5), c, 0xffffff] : lum(c) < .3 ? [mix(c, 0x08060e, .55), c, mix(c, 0xc8c0d4, .3)] : [mix(mul(c, .42), 0x241a30, .25), c, mix(c, 0xfff2d0, .34)]);
const tone = (K, v) => (v < .6 ? mix(K[0], K[1], Math.max(0, v / .6)) : mix(K[1], K[2], Math.min(1, (v - .6) / .4)));
/** Short dense fur: fine hairs along y, some lying across each other, in soft clumps. -1..1 */
const hairs = (q) => { const a = q.cloud(1.4, 4), b = q.cloud(2, 5), c = q.cloud(12, 12, 2); return (x, y) => a(x + Math.sin(y * .3) * .6, y) * .42 + b(x + y * .3, y) * .3 + c(x, y) * .34; };
/** Everything a clerk is made of, in the colours of one look. */
export function paintClerk(P, { body, belly, skin, eyes, tail }) {
  const F = coat(body), L = coat(belly), D = coat(lum(body) < .3 ? mix(body, 0x120e1a, .4) : mix(mul(body, .55), 0x2e2238, .2)), S = coat(skin), blush = mix(skin, 0xc8485a, .3), bare = coat(mix(skin, 0x5a3a40, .16)), at = tone;
  const furry = (cell, K, light = () => 0, amp = .3) => piece(P, ...cell, (q, w, h) => { const v = hairs(q); q.plot((x, y) => at(typeof K === 'function' ? K(x, y, w, h, q) : K, .56 + v(x, y) * amp + light(x / w, y / h))); });
  piece(P, ...SKIN.head, (q, w, h) => { // a pale face, two lobes round the eyes and a muzzle, and whiskers on the cheeks; hair runs backwards from the mouth
    const pos = headMap(), fine = q.cloud(1.6, 6), low = q.cloud(9, 9, 2), rag = q.cloud(2.2, 5);
    q.plot((x, y) => {
      const [X, Y, Z] = pos(x, y), dx = x - 64, dy = y - 64, r = Math.hypot(dx, dy), f = (Math.atan2(dy, dx) / Math.PI + 1) * 64, hr = fine(f * 2 % 128, r * 2) * .4 + fine((f * 3 + 40) % 128, r * 1.7 + 30) * .3 + low(x, y) * .35, ax = Math.abs(X), rough = rag(f * 2 % 128, r) * .09 + low(x, y) * .05;
      const lobe = Z < .02 ? Math.min(Math.hypot((ax - .068) / .073, (Y - .022) / .071), Math.hypot(X / .118, (Y + .088) / .072)) + rough : 9, chops = Math.hypot((ax - .155) / .05, (Y + .085) / .062, (Z + .005) / .075) + rough * 2.4; const v = .56 + hr * .3;
      if (lobe < 1.06) { let c = at(S, v + .04 - hr * .12); const edge = lobe > .94 ? (lobe - .94) / .12 : 0; if (edge) c = mix(c, at(F, v - .22), edge); const eye = Math.hypot((ax - .076) / .07, (Y - .02) / .064); if (eye < 1) c = mix(c, blush, (1 - eye) * .55); const nose = Math.hypot(X / .036, (Y + .036) / .022, (Z + .21) / .05); if (nose < 1.1) c = mix(c, at(bare, .42 + hr * .1), Math.min(1, (1.1 - nose) * 2.4)); if (Math.hypot((ax - .015) / .0085, (Y + .041) / .0065) < 1 && Z < -.17) c = 0x1a0e14; const lip = r / 64 * Math.PI, la = Math.abs(dy) / 64 * Math.PI; if (Math.abs(dx) / 64 * Math.PI < .46 && la < .13 && lip < .5) c = mix(c, mix(bare[0], 0x5a2430, .4), .75 * (1 - la / .13)); return c; }
      if (chops < 1.05) return mix(at(L, v + .02), at(F, v), chops > .8 ? (chops - .8) / .25 : 0); return at(F, v + (Y > .1 ? .04 : 0));
    });
  });
  piece(P, ...SKIN.body, (q, w, h) => { // the middle of the cell = the shirt front
    const v = hairs(q), rag = q.cloud(2, 7), low = q.cloud(10, 10), back = q.cloud(3, 9);
    q.plot((x, y) => { const k = v(x, y) * .3 + .56, e = Math.hypot((x - 63.5) / (17 + y * .05), (y - 38) / 25) + rag(x, y) * .1 + low(x, y) * .05, sp = Math.abs(((x + 64) % 128) - 64), dk = sp < 9 ? Math.max(0, 1 - sp / 9 + back(x, y) * .4) * .7 : 0; const f = mix(at(F, k - (y > 60 ? .1 : 0)), at(D, k), Math.min(1, dk)); return e < .93 ? at(L, k + .03) : e < 1.08 ? mix(at(L, k - .04), at(F, k - .12), (e - .93) / .15) : f; });
  });
  const sleeve = (cell, from, to) => piece(P, ...cell, (q, w, h) => { const v = hairs(q), rag = q.cloud(2, 9); q.plot((x, y) => { const k = v(x, y) * .3 + .56, m = Math.min(1, Math.max(0, (y / h + rag(x, y) * .07 - from) / (to - from))); return mix(at(F, k), at(D, k + .04), m); }); }); // dark forearms and shins, like oversleeves, as grown
  sleeve(SKIN.arm, .5, .66); sleeve(SKIN.leg, .55, .8);
  piece(P, ...SKIN.palm, (q, w, h) => { // u once round: top of the hand at 1/4, palm at 3/4; v from the knuckles (bottom) to the wrist (top)
    const v = hairs(q), n = q.cloud(4, 4, 2), rag = q.cloud(2, 6); q.plot((x, y) => { const u = x / w, z = y / h, top = Math.sin(u * Math.PI * 2), furry = Math.max(z < .24 ? 1 : 0, top > 0 ? 1 : 0) && z + rag(x, y) * .1 < (top > -.1 ? .62 : .2); if (furry) return at(D, .58 + v(x, y) * .3);
      let c = at(bare, .62 + n(x, y) * .14); if (top < -.2) { const pad = Math.min(Math.hypot((u - .64) / .09, (z - .42) / .2), Math.hypot((u - .86) / .09, (z - .42) / .2), Math.hypot((u - .75) / .2, (z - .78) / .11)); if (pad < 1) c = mix(c, blush, (1 - pad) * .9); if (Math.abs(z - .6 - Math.sin(u * 22) * .025) < .014) c = mix(c, bare[0], .5); } return c; }); });
  piece(P, ...SKIN.finger, (q, w, h) => { const n = q.cloud(4, 4, 2); q.plot((x, y) => { const z = y / h, u = Math.abs(x / w - .25), back = u < .25; let c = at(bare, .62 + n(x, y) * .13); if (back) for (const k of [.34, .4, .72]) if (Math.abs(z - k) < .016) c = mix(c, bare[0], .5); if (!back && z < .3) c = mix(c, blush, .5); if (z < .2) c = mix(c, 0x37305e, Math.min(.72, (.2 - z) * 6)); if (u < .11 && z > .03 && z < .15) c = mix(0xcdbcb4, 0x37305e, z < .06 ? .55 : .12); return c; }); }); // ink from the stamp pad never quite comes off
  piece(P, ...SKIN.foot, (q, w, h) => { const v = hairs(q), n = q.cloud(4, 4, 2), rag = q.cloud(2, 5); q.plot((x, y) => { const top = Math.sin(x / w * Math.PI * 2); return top > .1 && y / h + rag(x, y) * .12 < .6 ? at(D, .58 + v(x, y) * .3) : mix(at(bare, .58 + n(x, y) * .16), 0x4a3a38, top < -.4 ? .22 : 0); }); });
  furry(SKIN.fur, F); furry(SKIN.brow, D, () => -.12);
  piece(P, ...SKIN.tail, (q, w, h) => { const E = tail === 'inked' ? coat(0x2c2450) : tail === 'plain' ? F : L, v = hairs(q), rag = q.cloud(4, 2); q.plot((x, y) => { const X = x / w + rag(x, y) * .025, k = .56 + v(y * 2 % h, x * 2 % h) * .28, ring = tail === 'ringed' && Math.floor(X * 10) % 2 === 1; return at(X > .72 || ring ? E : F, k); }); });
  piece(P, ...SKIN.ear, (q, w, h) => { const v = hairs(q), n = q.cloud(5, 5, 2); q.plot((x, y) => { const r = y / h; return r < .5 ? mix(at(bare, .2 + r * .8 + n(x, y) * .12), blush, .4 - r * .5) : r < .62 ? mix(at(bare, .7), at(F, .7), (r - .5) / .12) : at(F, .54 + v(x, y) * .3); }); });
  piece(P, ...SKIN.white, (q, w, h) => { const n = q.cloud(4, 9); q.plot((x, y) => { const r = y / h; let c = mix(0xf4f1ec, 0xb09a98, Math.max(0, r - .35) * 1.3); if (r > .38 && Math.abs(n(x, 0) - n(x + 2, y * .3)) < .05) c = mix(c, 0xb8484c, .45); return c; }); });
  piece(P, ...SKIN.iris, (q, w) => { q.clear(); const c = lum(eyes) < .22 ? mix(eyes, 0x8a7a70, .3) : eyes, ray = q.cloud(2, 40); q.plot((x, y) => { const X = x - 15.5, Y = y - 15.5, d = Math.hypot(X, Y), f = (Math.atan2(Y, X) / Math.PI + 1) * 16; if (d > 15.8) return null; if (Math.hypot(X + 5, Y + 6) < 3.7) return 0xffffff; if (Math.hypot(X - 5.5, Y - 6) < 1.8) return 0xd8dce8; return d > 13.6 ? mix(c, 0x0c0a10, .78) : d < 9 ? 0x09070c : mix(mix(c, 0x100c14, Y < 0 ? .5 : .12), 0xfff0c8, Math.max(0, ray(f, 0)) * .3 + (Y > 4 ? .16 : 0)); }); });
  piece(P, ...SKIN.mouth, (q, w, h) => q.plot((x, y) => mix(0x8a3a44, 0x12060c, Math.min(1, y / h * 1.5))));
  piece(P, ...SKIN.lid, (q, w, h) => { const n = q.cloud(5, 3, 2); q.plot((x, y) => { const c = at(coat(mix(skin, blush, .4)), .5 + n(x, y) * .14); return y > h - 3 ? mix(c, 0x120c14, .85) : y % 5 === 2 ? mix(c, S[0], .22) : c; }); });
  piece(P, ...SKIN.tongue, (q, w, h) => { const n = q.cloud(2, 2); q.plot((x, y) => mix(mix(0xc4505c, 0x6a2030, Math.max(0, .5 - y / h)), 0xffb0b0, Math.max(0, n(x, y)) * .25 + (Math.abs(x - w / 2) < 1 ? -.0 : .04))); });
  piece(P, ...SKIN.tooth, (q) => q.plot((x, y) => mix(0xe9dfc6, 0xa88a62, y < 3 ? .5 - y * .15 : 0)));
}
paint('clerk', 256, (P) => paintClerk(P, { body: 0x6cc4a0, belly: 0xf6ebc6, skin: 0xffd2ae, eyes: 0x5b4b8a, tail: 'pale' }));
paint('clerk_shadow', 32, (P) => { P.clear(); P.ramp([0x3a2060, 0x2a1650], (x, y) => (Math.hypot(x - 15.5, y - 15.5) + ((x >> 1) + (y >> 1)) % 2 * 1.6 < 14.5 ? .5 : null)); });

/** A luggage tag. The name is set as large as it will go, then cut to hard pixels. */
export const TAG = [96, 128];
export function paintTag(cv, name, col = 0xe8cfa0) {
  [cv.width, cv.height] = TAG; const P = new Painter(cv, 'tag'), [w, h] = TAG, f = P.cloud(18, 18, 2);
  P.ramp([dark(col, .22), col, pale(col, .35)], (x, y) => .62 + f(x, y) * .25 - y / h * .15, { dither: .8 }); P.rect(0, 0, w, 2, dark(col, .35)).rect(0, h - 3, w, 3, dark(col, .4)).rect(0, 0, 2, h, dark(col, .3)).rect(w - 2, 0, 2, h, dark(col, .35));
  P.disc(48, 15, 11, RED).disc(48, 15, 7, dark(RED, .3)).disc(48, 15, 5, INK); P.rect(8, 32, w - 16, 1, RED).rect(8, h - 22, w - 16, 1, RED);
  for (let i = 0; i < 24; i++) if (i % 5 !== 3) P.rect(10 + i * 2, h - 15, i % 3 ? 1 : 2, 8, INK); P.disc(79, h - 11, 6, RED).disc(79, h - 11, 4, col).rect(75, h - 12, 9, 2, RED);
  const words = String(name || 'Unclaimed').slice(0, 24).split(/\s+/).filter(Boolean), lines = []; for (const s of words) { const l = lines.at(-1); if (l && (l.length + s.length < 9 || lines.length > 2)) lines[lines.length - 1] = `${l} ${s}`; else lines.push(s); }
  const t = document.createElement('canvas'); t.width = w; t.height = h; const c = t.getContext('2d', { willReadFrequently: true }), room = 70 / lines.length; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000';
  lines.forEach((s, i) => { let px = Math.min(26, room); do c.font = `900 ${px}px "Arial Narrow", Arial, sans-serif`; while (c.measureText(s).width > w - 12 && --px > 7); c.fillText(s, w / 2, 33 + room * (i + .5) + 1); });
  const a = c.getImageData(0, 0, w, h).data; P.scan((d, o) => { if (a[o + 3] > 110) { d[o] = 0x1e; d[o + 1] = 0x1b; d[o + 2] = 0x2e; } });
}
paint('clerk_tag', TAG, (P) => paintTag(P.cv, ''));

// ------------------------------------------------------------ hats and faces: 16 cells of 32 px, light enough to be tinted
export const HAT = Object.fromEntries('felt knit cone form wicker brass china jelly box wood leaf toast sock glass plain shade'.split(' ').map((n, i) => [n, [(i % 4) * 32, (i >> 2) * 32, 32, 32]]));
paint('clerk_hats', 128, (P) => {
  const cell = (n, fn) => piece(P, ...HAT[n], fn);
  cell('felt', (q, w, h) => { const f = q.cloud(9, 9, 2); q.ramp([0x9a86ae, 0xc8b8d0, 0xe8dee6, 0xffffff], (x, y) => .82 - y / h * .35 + f(x, y) * .25, { dither: .9 }); for (let x = 1; x < w; x += 4) q.rect(x, h - 4, 2, 1, 0x6a4a7a); });
  cell('knit', (q, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = [0xd1373f, 0xf2a7b5, 0xfff1d6, 0xd9a521][(y >> 3) % 4], r = y % 3, k = x % 4; q.px(x, y, r === 0 ? (k % 3 === 0 ? pale(c, .35) : c) : r === 1 ? (k % 3 ? pale(c, .15) : c) : dark(c, .3)); } });
  cell('cone', (q, w, h) => { const f = q.cloud(8, 8, 2); q.ramp([0xa83a3a, 0xe2664f, 0xff8a50], (x, y) => .75 - y / h * .2 + f(x, y) * .3); q.ramp([0xc0b0c8, 0xf4ecec, 0xffffff], (x, y) => (y > 9 && y < 18 ? .7 + f(x, y) * .4 : null)); q.rect(0, 9, w, 1, 0xa83a3a).rect(0, 18, w, 1, 0xa83a3a); for (let i = 0; i < 7; i++) q.line(q.r.int(0, 31), q.r.int(18, 28), q.r.int(0, 31), q.r.int(24, 31), 0x8a3440); });
  cell('form', (q, w, h) => { q.fill(0xfbf4e4).mottle(6, 9); q.rect(0, 0, w, 1, 0xd8c8b8).rect(3, 3, 14, 2, INK); for (let y = 8; y < 29; y += 3) q.rect(3, y, q.r.int(14, 26), 1, 0x8a94b8); q.rect(4, 20, 6, 6, 0x5b4b8a).rect(5, 21, 4, 4, 0xfbf4e4).line(5, 23, 6, 25, RED).line(6, 25, 10, 19, RED); q.disc(23, 22, 6, RED).disc(23, 22, 4, 0xfbf4e4).rect(18, 21, 11, 3, RED); });
  cell('wicker', (q, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const over = ((x >> 2) + (y >> 2)) % 2, k = over ? y % 4 : x % 4; q.px(x, y, k === 0 ? 0xf4d088 : k === 3 ? 0x7a4a34 : over ? 0xd8a050 : 0xb87c40); } });
  cell('brass', (q, w, h) => { const f = q.cloud(10, 4); q.ramp([0x7a4a30, 0xb07a24, 0xe0aa30, 0xffdc70, 0xfff6c8], (x, y) => .95 - Math.abs(y / h - .28) * 1.25 + f(x, y) * .12, { dither: .8 }); q.rect(0, h - 2, w, 2, 0x6a3c38); });
  cell('china', (q, w, h) => { q.ramp([0xc4bcd8, 0xf4f0f4, 0xffffff], (x, y) => .9 - y / h * .5, { dither: .8 }); q.rect(0, 2, w, 2, 0x2f7f86).rect(0, h - 3, w, 1, 0x2f7f86); for (const x of [8, 24]) { q.disc(x, 15, 4, 0xd1373f).disc(x, 15, 1, 0xf6d050); q.line(x - 5, 21, x + 4, 20, 0x3f9a78).disc(x - 5, 19, 1, 0x3f9a78).disc(x + 5, 20, 1, 0x3f9a78); } });
  cell('jelly', (q, w, h) => { const f = q.cloud(9, 9); q.ramp([0xb8245a, 0xe8486a, 0xff8a90, 0xffd0c0], (x, y) => .55 - y / h * .25 + f(x, y) * .2 + (x % 8 < 2 ? .3 : x % 8 > 5 ? -.18 : 0), { dither: .7 }); for (const [x, y] of [[4, 10], [15, 20], [25, 7]]) q.disc(x, y, 1, 0xffb060); });
  cell('box', (q, w, h) => { const f = q.cloud(20, 3); q.ramp([0xa87448, 0xcf9a62, 0xe4b87c], (x, y) => .6 + f(x, y) * .3); q.rect(13, 0, 6, h, 0xf0d8a0).rect(13, 0, 1, h, 0xc09a68).rect(18, 0, 1, h, 0xc09a68); q.rect(3, 24, 8, 1, INK); q.line(7, 13, 7, 22, RED).line(7, 12, 4, 15, RED).line(7, 12, 10, 15, RED); q.rect(22, 13, 7, 4, RED).rect(25, 17, 1, 5, RED).rect(23, 22, 5, 1, RED); });
  cell('wood', (q) => { const g = q.grain({ pitch: 6, wave: 4, knots: 1 }); q.ramp([0x7a4438, 0xa86a40, 0xd09a58, 0xecc07c], g, { dither: .6 }); });
  cell('leaf', (q, w, h) => { const f = q.cloud(10, 10); q.ramp([0x1f6a60, 0x3a9a68, 0x6cc470, 0xb8e880], (x, y) => .55 + f(x, y) * .2 - (Math.abs(x - 16) < 1 ? -.4 : 0) - ((y + Math.abs(x - 16)) % 7 === 0 ? .25 : 0), { dither: .6 }); });
  cell('toast', (q, w, h) => { const f = q.cloud(7, 7, 2); q.ramp([0x9a5230, 0xc87c3c, 0xeab060, 0xf8d490], (x, y) => .98 - Math.max(Math.abs(x - 15.5), Math.abs(y - 15.5)) / 20 + f(x, y) * .28, { dither: .8 }); q.rect(0, 0, w, 2, 0x8a4430).rect(0, h - 2, w, 2, 0x8a4430).rect(0, 0, 2, h, 0x8a4430).rect(w - 2, 0, 2, h, 0x8a4430); });
  cell('sock', (q, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = y < 6 ? 0xe2664f : (y >> 2) % 2 ? 0x2f9a98 : 0xfff1d6; q.px(x, y, x % 3 === 0 ? dark(c, .24) : (y + x) % 4 === 0 ? pale(c, .3) : c); } });
  cell('glass', (q, w, h) => { q.ramp([0x6ab0c8, 0xa8e0e0, 0xf0fffa], (x, y) => .5 + ((x + y) % 32 < 7 ? .5 : 0) - y / h * .25, { dither: .6 }); q.rect(0, 0, w, 2, 0x4a3a6a).rect(0, h - 2, w, 2, 0x4a3a6a).rect(0, 0, 2, h, 0x4a3a6a).rect(w - 2, 0, 2, h, 0x4a3a6a); });
  cell('plain', (q, w, h) => { const f = q.cloud(8, 8, 2); q.ramp([0xc8bcd0, 0xeee6ec, 0xffffff], (x, y) => .75 + f(x, y) * .3 - y / h * .3, { dither: .8 }); });
  cell('shade', (q, w, h) => { const f = q.cloud(12, 12); q.ramp([0xc88a6a, 0xf0c890, 0xffeec0], (x, y) => .5 + (x % 4 === 0 ? -.35 : x % 4 === 1 ? .3 : 0) + f(x, y) * .15 + y / h * .2, { dither: .5 }); for (let x = 0; x < w; x++) { q.rect(x, 0, 1, 3, 0xd1373f); q.rect(x, h - (x % 4 < 2 ? 5 : 3), 1, 5, x % 4 < 2 ? 0xd1373f : 0xf2a7b5); } });
});
