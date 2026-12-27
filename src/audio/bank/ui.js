// Office interface: relays, a typewriter, rubber stamps and one tired telephone.
import { sound } from '../synth.js';
import { WOOD, METAL, PLASTIC, BELL, thud, snap, rub, crumbs, hz } from './stuff.js';
const ui = (name, sec, vars, make, o) => sound(name, { group: 'ui', bus: 'ui', sec, vars, make, ...o });
const beep = (S, f, sec, t, p) => S.tone(sec, f, { wave: 'square', pw: .3 }).lp(2600).env([[0, 0], [.004, 1], [sec * .7, .7], [sec, 0]]).at(t, p);
ui('ui_blip', .09, 3, (S, i) => { beep(S, hz([7, 7.5, 6.6][i]), S.near(.045, .15), 0, .7); snap(S, S.near(2600, .2), .004, .5); }, { db: -4 });
ui('ui_ok', .35, 1, (S) => { beep(S, hz(3), .07, 0, .7); beep(S, hz(10), .15, .08, .8); snap(S, 2200, .005, .5); });
ui('ui_no', .4, 1, (S) => { beep(S, hz(-10), .1, 0, .8); beep(S, hz(-11.4), .2, .12, .9); });
ui('ui_type', .12, 5, (S) => { S.modes(.07, S.near(1250, .12), PLASTIC, { hit: .0004 }).at(0, 1); snap(S, S.near(3200, .1), .006, .7); thud(S, 170, .022, .6); snap(S, 1900, .005, .2, S.near(.055)); }, { db: -2 });
ui('ui_page', .4, 3, (S) => { S.noise(.3).bp([[0, 1500], [.15, 3400], [.3, 2000]], .6).env([[0, 0], [.13, 1], [.3, 0]], 1.3).at(0, .7); crumbs(S, 3600, .26, 300, .5, .05); });
ui('stamp', .55, 3, (S) => { thud(S, S.near(72, .06), .11, 1); S.modes(.3, 190, WOOD, { hit: .002 }).at(0, .9); S.noise(.05).bp(1300, .6).decay(.035).at(0, .5); S.modes(.2, 1500, METAL, { k: .15 }).at(.02, .15); S.noise(.05).bp(2100, 1.2).env([[0, 0], [.03, 1], [.05, 0]]).at(S.near(.17), .2); }, { db: 4, bus: 'sfx', range: 14 });
ui('paper_rustle', .6, 4, (S) => { for (let k = 0; k < 3; k++) rub(S, S.rnd(2000, 3800), S.rnd(.1, .22), S.rnd(.4, .9), k * S.near(.13, .3), .6); crumbs(S, 3900, .5, 420, .6); }, { bus: 'sfx', range: 8 });
ui('money', 1, 2, (S) => { for (let k = 0; k < 4; k++) S.modes(.05, 1500, PLASTIC).at(k * .03, .4); thud(S, 120, .06, .7, .14); S.modes(.75, hz(19), BELL, { hit: .0002, k: .6 }).at(.16, .8); S.modes(.7, hz(26), BELL, { hit: .0002, k: .5 }).at(.22, .4); for (let k = 0; k < 5; k++) S.modes(.3, S.rnd(2600, 3600), [[1, 1, .3], [1.5, .6, .2]]).at(.3 + k * .045, .22); }, { db: 2 });
ui('tube_whoosh', 1.7, 3, (S) => { const f = S.near(330, .08); S.noise(1.4).bp([[0, f], [.8, f * 3.4], [1.4, f * 1.6]], 1.4).env([[0, 0], [.75, 1], [1.4, 0]], 1.5).echo(1 / 92, .55, { damp: 2600 }).at(0, .9); for (let k = 0; k < 7; k++) S.modes(.1, S.near(520, .15), PLASTIC).at(.12 + k * .13 * S.near(1, .15), .28); thud(S, 90, .09, .9, 1.38); S.modes(.2, 300, METAL, { k: .25 }).at(1.38, .5); }, { bus: 'sfx', db: 4, range: 18 });
ui('bell', 1.6, 2, (S) => { S.modes(1.6, S.near(2093, .01), BELL, { hit: .0002, k: .9 }).at(0, 1); snap(S, 4200, .004, .3); S.modes(.08, 900, PLASTIC).at(0, .2); }, { bus: 'sfx', range: 20 });
ui('phone_ring', 2.6, 1, (S) => { for (const t0 of [0, 1.1]) for (let k = 0; k < 17; k++) S.modes(.5, k % 2 ? 1180 : 1420, BELL, { hit: .0004, k: .35, off: .004 }).at(t0 + k * .047, S.rnd(.75, 1)); S.modes(.3, 380, SHEETY).at(.01, .2); }, { bus: 'sfx', db: 4, range: 26 });
ui('toast', .7, 2, (S) => { S.noise(.2).bp([[0, 1300], [.2, 3200]], .8).env([[0, 0], [.1, 1], [.2, 0]]).at(0, .4); crumbs(S, 3000, .15, 260, .3, .05); S.modes(.6, S.near(hz(15), .005), BELL, { hit: .0004, k: .4 }).at(.14, .5); thud(S, 160, .03, .3, .14); });
const SHEETY = [[1, 1, .2], [1.8, .6, .15], [2.9, .4, .1]];
