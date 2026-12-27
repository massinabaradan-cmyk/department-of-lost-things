// Wet work. Nothing here is a recording of anything; most of it is filtered noise with a grudge.
import { sound } from '../synth.js';
import { WOOD, METAL, thud, snap, rub, crumbs } from './stuff.js';
const gore = (name, sec, vars, make, o) => sound(name, { group: 'item', sec, vars, make, ...o });
/** One bubble bursting in something thick: a pitch that jumps up, with a lick of noise on it. */
const blob = (S, f, t, at, p) => { S.tone(t * 1.4, [[0, f], [t, f * S.rnd(1.7, 2.6)]]).decay(t, .003).at(at, p); S.noise(t).bp(f * 4, 1.2).decay(t * .6, .001).at(at, p * .5); };
gore('gore_drop', .3, 5, (S) => { blob(S, S.near(420, .3), .05, 0, 1); snap(S, S.near(1500, .3), .01, .35); }, { db: -8, range: 9 });
gore('gore_squelch', .7, 5, (S) => { for (let t = 0; t < .34; t += S.rnd(.025, .07)) blob(S, S.near(230, .4), S.rnd(.04, .08), t, S.rnd(.4, 1)); S.noise(.4).bp([[0, 500], [.3, 1300]], 1.4).env([[0, 0], [.05, 1], [.4, 0]]).at(0, .5); thud(S, 75, .07, .7); }, { range: 14 });
gore('gore_tear', .9, 4, (S) => { S.dust(.6, [[0, 160], [.6, 700]], 1.2).bp(1900, .7).env([[0, 0], [.08, .6], [.5, 1], [.6, 0]]).at(0, 1); S.noise(.6).bp([[0, 700], [.55, 2600]], 1.6).env([[0, 0], [.1, .5], [.52, 1], [.6, 0]]).at(0, .55); for (let k = 0; k < 5; k++) blob(S, S.near(260, .3), .06, .42 + k * .05, .7); }, { range: 18 });
gore('gore_bone', .5, 4, (S) => { S.modes(.2, S.near(640, .15), WOOD, { hit: .0004, k: .6 }).at(0, 1); snap(S, 2600, .006, 1); snap(S, 1700, .008, .7, .03); crumbs(S, 1900, .22, 130, .5, .04); thud(S, 95, .05, .8); }, { range: 16 });
/** The whole of being caught, in one breath and a half: taken, folded, put down. */
gore('gore_taken', 1.9, 2, (S) => { thud(S, 46, .2, 1); S.noise(.5).lp([[0, 2600], [.4, 240]]).decay(.35, .004).at(0, .8); snap(S, 1500, .02, .7); for (let t = .26; t < .95; t += S.rnd(.03, .09)) blob(S, S.near(170, .45), S.rnd(.05, .1), t, S.rnd(.4, .9)); S.dust(.4, [[0, 300], [.4, 700]], 1.2).bp(1500, .7).env([[0, 0], [.2, 1], [.4, 0]]).at(.24, .6); S.modes(.25, 480, WOOD, { hit: .0005, k: .7 }).at(.62, .9); snap(S, 2300, .008, .9, .62); thud(S, 38, .4, 1, .98); S.noise(.8).lp(210).env([[0, 0], [.1, 1], [.8, 0]]).at(1, .5); }, { db: 5 });
/** Somebody large breathing through something wet, close by. */
gore('gore_breath', 2.6, 3, (S) => { S.noise(1).bp([[0, 420], [.9, 900]], 1.3).env([[0, 0], [.6, .7], [1, 0]]).at(0, .7); S.noise(1.3).bp([[0, 700], [1.2, 260]], 1.1).env([[0, 0], [.18, 1], [1.3, 0]]).at(1.1, 1); for (let k = 0; k < 6; k++) blob(S, S.near(180, .3), .05, S.rnd(1.2, 2.1), .25); }, { group: 'creature', db: -4, range: 9 });
gore('gore_flies', 9, 1, (S) => { for (const [f, a] of [[186, 1], [211, .8], [242, .55]]) S.tone(undefined, f, { wave: 'tri', vib: [7, .35] }).bp(f * 2.4, 1.2).at(0, a * .5); }, { loop: true, group: 'prop', range: 6 });
/** Below hearing and slightly out of tune with itself: the sound of a room with something the matter. */
gore('gore_hum', 12, 1, (S) => { S.tone(undefined, 41).at(0, 1); S.tone(undefined, 43.5).at(0, .8); S.tone(undefined, 82.5).at(0, .25); S.noise(undefined, 'brown').lp(150).at(0, .5); }, { loop: true, group: 'amb', db: 3, range: 14 });
// what the building does by itself
gore('far_phone', 3.4, 1, (S) => { for (const t of [.2]) for (const u of [0, .55]) { for (const f of [430, 512]) S.tone(.42, f, { fm: [23, .5] }).env([[0, 0], [.02, 1], [.38, 1], [.42, 0]]).lp(1300).at(t + u, .5); } S.noise(3.3).lp(300).env([[0, 0], [.6, .3], [2.9, .3], [3.3, 0]]).at(0, .1); }, { db: -3, range: 60 });
gore('tube_dies', 1.1, 3, (S) => { snap(S, 3100, .006, 1); S.tone(.5, [[0, 120], [.5, 84]], { wave: 'saw' }).bp(700, .8).env([[0, 0], [.01, 1], [.5, 0]]).at(0, .7); S.modes(.5, 1450, METAL, { k: .3 }).at(.02, .5); snap(S, 2200, .005, .6, .34); }, { range: 34 });
gore('drag_far', 2.6, 3, (S) => { for (const t of [0, 1.25]) { rub(S, S.near(330, .15), 1, 1, t, .8); S.dust(.9, 90).bp(900).env([[0, 0], [.3, 1], [.9, 0]]).at(t, .4); thud(S, 60, .09, .5, t + .95); } }, { group: 'mech', range: 26 });
