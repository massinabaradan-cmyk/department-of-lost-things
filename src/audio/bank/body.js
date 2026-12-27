// Hands, landings and other things a sack with mittens does. Heard constantly, so: short, soft on top, never twice the same.
import { sound } from '../synth.js';
import { WOOD, METAL, GLASS, TILE, PLASTIC, thud, snap, rub, crumbs, creak } from './stuff.js';
const hand = (name, make, o) => sound(`hand_${name}`, { group: 'hand', sec: .5, vars: 5, range: 12, make, ...o });
const mitten = (S, p = .5, f = 95) => { thud(S, S.near(f, .1), .06, p); S.noise(.05).lp(900).decay(.03, .002).at(0, p * .5); };
hand('soft', (S) => { mitten(S, 1, 78); S.noise(.16).lp(S.near(620, .15)).decay(.11, .004).at(0, .8); rub(S, 1500, .12, .1, .02); });
hand('wood', (S) => { mitten(S, .35, 120); S.modes(.3, S.near(265, .09), WOOD, { hit: .0009, k: 1.35 }).at(0, 1); snap(S, 1700, .012, .3); });
hand('metal', (S) => { mitten(S, .35); S.modes(.95, S.near(390, .1), METAL, { hit: .0011, off: .02 }).at(0, 1); snap(S, 3400, .01, .3); }, { sec: 1 });
hand('glass', (S) => { mitten(S, .4, 120); S.modes(.6, S.near(1480, .07), GLASS, { hit: .0005, k: .8 }).at(0, .9); snap(S, 5200, .006, .25); }, { sec: .7 });
hand('dirt', (S) => { mitten(S, .7, 70); crumbs(S, S.near(1900, .2), .2, 1500, .7, .004); S.noise(.12).bp(620, .6).decay(.08, .003).at(0, .8); });
hand('tile', (S) => { mitten(S, .4, 130); S.modes(.12, S.near(1050, .08), TILE, { hit: .0005 }).room(.32, .4, { size: .8, damp: 5200 }).at(0, 1); snap(S, 4200, .008, .4); }, { sec: .6 });
hand('stone', (S) => { mitten(S, .8, 105); S.noise(.06).bp(S.near(1250, .12), .6).decay(.028, .0005).at(0, .9); rub(S, 2600, .07, .16, .01); });
hand('water', (S) => { S.noise(.35).bp([[0, 2600], [.06, 1100], [.35, 500]], .7).decay(.24, .004).at(0, .9); thud(S, 85, .08, .5); for (let k = 0; k < 5; k++) { const f = S.rnd(420, 1100); S.tone(.09, [[0, f], [.09, f * 1.9]]).decay(.06, .004).at(.04 + S.r() * .24, S.rnd(.15, .4)); } }, { sec: .6 });
hand('paper', (S) => { S.noise(.06).bp(2500, .6).decay(.035).at(0, .8); crumbs(S, 3600, .18, 900, .7, .008, .5); thud(S, 120, .035, .4); });
hand('default', (S) => { mitten(S, .8); S.modes(.15, S.near(330, .1), PLASTIC, { hit: .0014 }).at(0, .7); });
sound('climb_grab', { group: 'body', sec: .4, vars: 5, db: -3, make(S) { rub(S, S.near(1100, .2), .13, .7, 0, .7); thud(S, 130, .04, .8, .05); creak(S, S.near(520, .15), S.rnd(.12, .2), .22, .09, 70); } });
sound('launch', { group: 'body', sec: .5, vars: 4, db: -3, make(S) { const f = S.near(150, .12); S.tone(.24, [[0, f], [.07, f * 2.3], [.24, f * 1.5]], { wave: 'tri' }).decay(.2, .008).at(0, .35); S.noise(.42).bp([[0, 400], [.12, 1500], [.42, 600]], .8).env([[0, 0], [.07, 1], [.42, 0]], 1.4).at(0, 1); thud(S, 90, .06, .5); } });
sound('land', { group: 'body', sec: .7, vars: 4, make(S) { thud(S, S.near(58, .1), .16, 1); S.noise(.1).lp(700).decay(.08, .002).at(0, .7); S.noise(.34).bp([[0, 900], [.34, 380]], .8).env([[0, 0], [.05, 1], [.34, 0]], 1.6).at(.05, .3); if (S.r() < .7) S.voice(.18, { say: [[0, 'm', .3], [.03, 'u', 1], [.11, '_', 0]], f0: [[0, S.near(230, .1)], [.18, 150]], air: .3 }).at(.06, .16); } });
sound('bounce', { group: 'body', sec: .9, vars: 4, make(S) { const f = S.near(120, .1); S.tone(.8, (t) => f * (1 + 1.2 * Math.exp(-t * 6)) * (1 + .16 * Math.sin(t * 62) * Math.exp(-t * 3)), { fm: [2, [[0, 1.6], [.8, .2]]] }).decay(.7, .004).at(0, 1); thud(S, 75, .1, .7); S.modes(.6, 640, [[1, 1, .3], [1.51, .8, .3], [2.2, .5, .2]]).at(.01, .12); } });
// filed under "elsewhere": sucked down a tube, a wobbling slide, and a stamp to prove it
sound('misplaced', { group: 'body', sec: 2.2, vars: 2, db: 2, range: 20, make(S) { S.noise(1.2).bp([[0, 350], [.9, 2600], [1.2, 900]], 1.6).env([[0, 0], [.95, 1], [1.2, 0]], 1.5).at(0, .55); S.tone(1.25, [[0, 760], [.3, 820], [1.25, 130]], { wave: 'tri', vib: [9, .8] }).env([[0, 0], [.04, 1], [1, .8], [1.25, 0]]).at(.05, .6); S.modes(.5, 170, WOOD, { hit: .003 }).room(.5, .4).at(1.42, 1); thud(S, 70, .14, .9, 1.42); snap(S, 1500, .02, .4, 1.43); S.modes(.6, 1900, GLASS, { k: 1.2 }).at(1.66, .14); } });
