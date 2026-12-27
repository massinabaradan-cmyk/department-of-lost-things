// Things to wear on the front. build(g) draws in metres from the middle of the head, front = -Z: eyes at (+-.079, .022, -.155), r .065;
// nose at (0, -.045, -.225), mouth at (0, -.088, -.23), forehead at z = -.15 from y = .09 up. At most 30 triangles each.
import { HAT } from '../render/paint/avatar.js';
import { area } from '../creatures/rig.js';
import { dressNeck } from './hats.js';
const T = 'clerk_hats', A = area(128), uv = (n) => A(...HAT[n]);
const block = (g, s, size, at, o = {}) => g.box({ tex: T, uv: uv(s), size, at, faces: 'nsewt', ...o });
/** Something flat stuck to the skin, facing out. w to the wearer's left and right, h up. */
const flat = (g, s, w, h, o = {}) => g.quad([w / 2, -h / 2, 0], [-w / 2, -h / 2, 0], [-w / 2, h / 2, 0], [w / 2, h / 2, 0], { tex: T, uv: uv(s), ...o });
/** Wire rim round one eye. */
const rim = (g, x, r, n, t, o) => g.at([x, .022, -.208], [0, x < 0 ? .16 : -.16, 0], () => { for (let i = 0; i < n; i++) { const P = (k, q) => [Math.sin((k + .5) / n * -6.2832) * q, Math.cos((k + .5) / n * 6.2832) * q, 0]; g.quad(P(i + 1, r), P(i, r), P(i, r - t), P(i + 1, r - t), { tex: T, uv: uv('plain'), ...o }); } });
export const FACES = new Map(Object.entries({
  none: { name: 'As Handed In', price: 0, build() {} },
  spectacles: { name: 'Someone\'s Spectacles', price: 45, build(g) { for (const x of [-.082, .082]) rim(g, x, .078, 5, .015, { color: 0x7a3a5a }); g.quad([.02, .026, -.216], [-.02, .026, -.216], [-.02, .042, -.216], [.02, .042, -.216], { tex: T, uv: uv('plain'), color: 0x7a3a5a }); } },
  monocle: { name: 'Half a Pair of Glasses', price: 60, build(g) { rim(g, .082, .08, 7, .017, { uv: uv('brass') }); g.quad([.15, -.02, -.19], [.143, -.02, -.19], [.15, -.15, -.1], [.158, -.15, -.1], { tex: T, uv: uv('brass') }).quad([.158, -.15, -.1], [.15, -.15, -.1], [.143, -.02, -.19], [.15, -.02, -.19], { tex: T, uv: uv('brass') }); } },
  moustache: { name: 'Supervisor\'s Moustache', price: 50, build(g) { for (const s of [-1, 1]) { g.box({ tex: T, uv: uv('felt'), color: 0x6a3a3a, size: [.07, .034, .026], at: [s * .036, -.07, -.226], rot: [0, s * -.3, s * -.2], faces: 'newtb', taper: [.85, .8] }); const a = [s * .066, -.09, -.215], b = [s * .068, -.062, -.215], c = [s * .132, -.05, -.19]; g.tri(...(s > 0 ? [a, b, c] : [b, a, c]), { tex: T, uv: [.02, .8, .2, .8, .1, .95], color: 0x6a3a3a }); } } },
  eyebrows: { name: 'Clip-On Eyebrows', price: 30, build(g) { for (const s of [-1, 1]) g.box({ tex: T, uv: uv('felt'), color: 0x4a2a4e, size: [.115, .036, .036], at: [s * .082, .118, -.158], rot: [0, s * -.2, s * -.24], taper: [.8, .7], faces: 'newtb' }); } },
  plaster: { name: 'Sticking Plaster', price: 15, build(g) { for (const r of [.7, -.75]) g.at([-.01, .085, r > 0 ? -.156 : -.159], [-.32, 0, r], () => flat(g, 'plain', .1, .032, { color: 0xf4b890 })); g.at([-.01, .085, -.162], [-.32, 0, .7], () => flat(g, 'plain', .03, .03, { color: 0xffe0c0 })); } },
  peg: { name: 'Peg, For the Smell', price: 25, build(g) { for (const s of [-1, 1]) block(g, 'wood', [.018, .034, .1], [s * .014, -.028, -.24], { rot: [.45, s * .14, 0], faces: 'newt' }); block(g, 'brass', [.054, .014, .014], [0, -.03, -.242], { faces: 'nt' }); } },
  form_note: { name: 'Do Not Remove', price: 20, build(g) { g.at([.0, .098, -.168], [-.34, 0, .1], () => { flat(g, 'form', .085, .095, { color: 0xffe890 }); flat(g, 'form', .085, .095, { uv: [uv('form')[2], uv('form')[1], uv('form')[0], uv('form')[3]], color: 0xffe890 }); }); } },
  tie: { name: 'Interview Tie', price: 65, neck: 'tie', build(g) { dressNeck(g, 'tie'); } },
}));
