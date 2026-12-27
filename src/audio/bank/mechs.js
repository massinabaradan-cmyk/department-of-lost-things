// Doors, shutters, levers. Everything is a size too big for its user, so it is lower and slower than it should be.
import { sound } from '../synth.js';
import { WOOD, METAL, SHEET, PLASTIC, BELL, thud, snap, rub, creak } from './stuff.js';
const mech = (name, sec, vars, make, o) => sound(name, { group: 'mech', sec, vars, make, ...o });
const latch = (S, at, p, f = 1500) => { snap(S, f, .008, p, at); S.modes(.12, S.near(f * .6, .06), METAL, { hit: .0005, k: .15 }).at(at, p * .8); };
mech('door_handle', .35, 3, (S) => { latch(S, 0, .7, 1700); S.modes(.2, 780, SHEET, { k: .35 }).at(.01, .3); rub(S, 1300, .1, .2, .03); latch(S, S.near(.13), 1, 1250); }, { db: -4 });
mech('door_open', .6, 3, (S) => { latch(S, 0, .7); thud(S, 90, .06, .5, .015); creak(S, S.near(380, .1), .32, .3, .07, 60); S.noise(.4).bp(380, .6).env([[0, 0], [.12, 1], [.4, 0]]).at(.03, .35); }, { db: -2 });
mech('door_close', .6, 3, (S) => { S.noise(.14).lp(500).env([[0, 0], [.1, 1], [.14, 0]]).at(0, .25); S.modes(.35, S.near(125, .06), WOOD, { hit: .004, k: 1.4 }).at(.12, 1); thud(S, 68, .1, .8, .12); latch(S, .15, .5); });
mech('door_slam', 1.3, 4, (S) => { S.modes(.5, S.near(98, .06), WOOD, { hit: .003, k: 2 }).at(0, 1); thud(S, 48, .22, 1); S.noise(.12).lp(1900).decay(.08).room(1, .7, { size: 2, damp: 2600 }).at(0, .9); latch(S, .02, .5); for (let k = 1; k < 5; k++) S.modes(.12, 420, SHEET, { k: .3 }).at(.03 + k * S.near(.036, .2), .3 / k); }, { db: 4, range: 34 });
mech('door_creak', .8, 5, (S, i) => { const f = S.near([410, 520, 350, 610, 460][i], .06); creak(S, f, S.rnd(.42, .7), 1, 0, S.rnd(38, 78)); }, { db: -7 });
mech('door_bump', .45, 3, (S) => { S.modes(.3, S.near(150, .08), WOOD, { hit: .004 }).at(0, 1); thud(S, 80, .07, .7); S.modes(.15, 700, SHEET, { k: .3 }).at(.03, .15); }, { db: -2 });
mech('door_locked', .55, 3, (S) => { for (const [t, p] of [[0, 1], [.09, .7], [.17, .85], [.27, .4]]) { latch(S, S.near(t, .06), p, S.near(1050, .06)); S.modes(.14, 165, WOOD, { hit: .003 }).at(t, p * .7); } });
mech('door_unlock', .7, 2, (S) => { for (let k = 0; k < 4; k++) snap(S, 3300, .005, .3, k * .035); rub(S, 2100, .1, .15, .1); latch(S, .2, 1, 950); thud(S, 105, .06, .8, .2); S.modes(.45, 1320, METAL, { k: .4 }).at(.21, .25); });
// asked for about six times a second while something slides, so each is one lump of the movement
mech('slide_move', .26, 5, (S) => { S.noise(.24).bp(S.near(520, .2), .8).env([[0, 0], [.06, 1], [.24, 0]]).at(0, 1); S.modes(.12, S.near(240, .2), WOOD, { hit: .002 }).at(S.rnd(.02, .1), .4); S.dust(.22, 160).bp(1500).at(0, .35); }, { db: -6 });
mech('slide_end', .5, 3, (S) => { S.modes(.3, S.near(170, .08), WOOD, { hit: .002, k: 1.4 }).at(0, 1); thud(S, 75, .08, .8); S.modes(.35, 640, SHEET, { k: .6 }).at(.012, .4); });
mech('shutter_move', .3, 5, (S) => { for (let k = 0; k < 4; k++) S.modes(.16, S.near(430, .15), SHEET, { hit: .0008, k: .45, off: .04 }).at(k * S.near(.052, .25), S.rnd(.5, 1)); S.noise(.26).bp(900, .7).env([[0, 0], [.08, 1], [.26, 0]]).at(0, .4); }, { db: -4 });
mech('lever_tick', .15, 4, (S) => { S.modes(.1, S.near(1150, .06), METAL, { hit: .0004, k: .12 }).at(0, 1); snap(S, 2400, .006, .6); thud(S, 210, .02, .4); }, { db: -5 });
mech('lever_clunk', .9, 3, (S) => { latch(S, 0, .5, 1900); thud(S, 62, .13, 1, .02); S.modes(.7, S.near(215, .05), METAL, { hit: .002, k: .6 }).at(.02, .8); S.modes(.3, 130, WOOD, { hit: .003 }).at(.02, .7); for (let k = 0; k < 3; k++) S.modes(.1, 870, SHEET, { k: .25 }).at(.1 + k * .045, .28 - k * .08); }, { db: 2, range: 20 });
mech('button_press', .3, 3, (S) => { S.modes(.08, S.near(780, .06), PLASTIC).at(0, .9); thud(S, 150, .035, .8); S.modes(.08, S.near(1050, .06), PLASTIC).at(S.near(.1, .1), .5); snap(S, 2900, .005, .35); }, { db: -3 });
mech('button_dead', .3, 2, (S) => { S.modes(.07, S.near(360, .12), PLASTIC, { hit: .002 }).at(0, 1); thud(S, S.near(95, .12), .05, .9); S.tone(.1, 92, { wave: 'square' }).lp(900).env([[0, 0], [.01, 1], [.1, 0]]).at(.05, .3); }, { db: -4 });
mech('valve_tick', .35, 5, (S) => { S.modes(.12, S.near(610, .08), METAL, { k: .18 }).at(0, 1); S.tone(.2, [[0, S.near(520, .15)], [.2, S.near(660, .15)]], { fm: [1.41, 1.4], vib: [24, .6] }).env([[0, 0], [.05, 1], [.2, 0]]).at(.02, .16); rub(S, 1500, .16, .3); }, { db: -5 });
mech('valve_done', 1.1, 2, (S) => { thud(S, 80, .1, 1); S.modes(.8, 310, METAL, { hit: .0015, k: .7 }).at(0, .9); S.noise(.8).hp(1800).env([[0, 0], [.03, 1], [.25, .4], [.8, 0]]).at(.06, .4); S.modes(.6, 930, BELL, { k: .3 }).at(.03, .2); });
