// Rooms. Each loop is a circle of 8 to 16 seconds: a bed that moves slowly, and a few small events far away that you stop noticing.
import { sound } from '../synth.js';
import { WOOD, METAL, SHEET, PLASTIC, BELL, thud, snap, crumbs, creak, hz } from './stuff.js';
const TAU = Math.PI * 2, amb = (name, sec, make, o) => sound(name, { group: 'amb', sec, sr: 11025, loop: true, grit: .35, bits: 12, range: 30, make, ...o }), prop = (name, sec, make, o) => amb(name, sec, make, { group: 'prop', sr: 22050, range: 9, ...o });
const air = (S, f, p, lo = .5, k = 5, q = .5) => S.noise(undefined, 'pink').bp(f, q).env(S.drift(k, lo, 1)).at(0, p);
const drone = (S, f, p, wave = 'sine', k = 2, lo = .5) => S.tone(undefined, f, { wave, ph: S.r() }).env(S.lfo(k, lo, 1)).at(0, p);
const drop = (S, f, t, p, room = .9) => S.tone(.09, [[0, f], [.012, f * .8], [.09, f * 1.5]]).decay(.07, .001).room(room, .8, { size: 1.8, damp: 3000 }).at(t, p);

// an office that never quite closes: ventilation, somebody typing three rooms away, a capsule in the pneumatic tubes
amb('amb_hq', 14, function* (S) {
  S.noise(undefined, 'pink').lp(330).env(S.drift(5, .6, 1)).at(0, .7); drone(S, 100, .1, 'tri'); drone(S, 200.6, .04, 'sine', 3); yield; air(S, 1500, .12, .3, 7); yield;
  for (const [t0, n] of [[2.1, 9], [3.9, 5], [9.2, 11]]) { let t = t0; for (let i = 0; i < n; i++) { S.modes(.06, S.near(900, .1), PLASTIC).room(.5, .8, { size: 1.6, damp: 1800 }).lp(1700).at(t, S.rnd(.13, .24)); t += S.rnd(.09, .24); } } S.modes(.9, 1560, BELL, { k: .4 }).room(.7, .8, { size: 1.6 }).lp(2000).at(11.4, .08); yield;
  S.noise(2.4).bp([[0, 260], [1.3, 720], [2.4, 300]], 2).env([[0, 0], [1.3, 1], [2.4, 0]], 1.6).room(.8, .5, { size: 2 }).at(6, .34);
});
// a very large empty shop: air, a sun-warmed skylight ticking, an escalator that still tries
amb('amb_mall', 16, function* (S) {
  S.noise(undefined, 'pink').lp(260).env(S.drift(4, .6, 1)).at(0, .7); air(S, 700, .3, .3, 6, .8); yield; drone(S, hz(-24), .1, 'sine', 1, .2); drone(S, hz(-17), .07, 'sine', 2, .1); drone(S, hz(-8.1), .03, 'sine', 3, 0); yield;
  for (let i = 0; i < 16; i++) S.modes(.1, S.near(320, .06), SHEET, { k: .3 }).room(1.6, .9, { size: 3, damp: 1700 }).at(i + S.rnd(-.03, .03), i % 4 ? .08 : .14); yield;
  for (const [t, f] of [[3.4, 1900], [3.62, 1700], [10.7, 2050]]) S.modes(.1, f, METAL, { k: .1 }).room(2, 1, { size: 3, damp: 2600 }).at(t, .12); S.modes(.6, 140, WOOD, { hit: .004, k: 2 }).room(2.4, 1, { size: 3, damp: 1200 }).at(7.9, .28);
});
// behind the shops: pipes, a transformer, something with a loose screw
amb('amb_mall_back', 12, function* (S) {
  S.noise(undefined, 'brown').lp(210).env(S.drift(4, .6, 1)).at(0, .8); S.noise(undefined, 'pink').through(118, [[1, 1, .5], [2.1, .6, .4], [3.3, .3, .3]]).env(S.drift(6, .3, 1)).at(0, .4); yield; S.tone(undefined, 100, { wave: 'rect' }).lp(700).env(S.lfo(2, .7, 1)).at(0, .13); yield;
  for (const [t, k] of [[1.7, 7], [6.2, 4], [9.4, 9]]) for (let i = 0; i < k; i++) S.modes(.3, S.near(610, .02), METAL, { k: .25 }).room(.7, .7, { size: 1.3, damp: 2400 }).at(t + i * S.near(.11 + i * .02, .2), .16 / (1 + i * .3)); yield;
  S.dust(undefined, (t) => 14 * (.5 + .5 * Math.sin(TAU * t / 6)) ** 4).through(480, SHEET, { k: .3 }).at(0, .1); creak(S, 210, 1.1, .06, 4.2, 26);
});
// clean air, a steady fifth, instruments that agree with each other
amb('amb_facility', 12, function* (S) {
  air(S, 1300, .4, .7, 4); S.noise(undefined, 'pink').lp(300).env(S.drift(5, .7, 1)).at(0, .5); yield; drone(S, 120, .16, 'tri', 1, .8); drone(S, 180.3, .07, 'sine', 3, .4); drone(S, 1210, .012, 'sine', 5, .1); yield;
  for (let i = 0; i < 4; i++) S.tone(.12, i === 2 ? 1175 : 1318).env([[0, 0], [.01, 1], [.1, .8], [.12, 0]]).room(.9, .7, { size: 1.7 }).at(i * 3 + .8, .075); for (const t of [2.2, 8.6]) for (let i = 0; i < 6; i++) snap(S, 1700, .01, .12, t + i * .06);
});
// further down than the drawings go
amb('amb_facility_deep', 16, function* (S) {
  for (const [f, p, k] of [[41, .7, 1], [41.6, .6, 2], [61.9, .4, 3], [82.7, .25, 2]]) drone(S, f, p, 'tri', k, .3); yield; S.noise(undefined, 'brown').bp(S.drift(4, 110, 320), 2.5).env(S.drift(5, .3, 1)).at(0, .6); yield;
  S.noise(undefined, 'pink').through(233, [[1, 1, 2.4], [1.503, .7, 2], [2.01, .4, 1.6], [2.53, .3, 1.2]]).env(S.drift(6, 0, 1), 1.6).at(0, .2); yield;
  for (const [t, f] of [[4.4, 96], [11.8, 81]]) S.tone(2.6, [[0, f], [1.2, f * 1.12], [2.6, f * .92]], { fm: [1.41, [[0, .4], [1.2, 2.4], [2.6, .2]]] }).env([[0, 0], [1.1, 1], [2.6, 0]], 1.5).room(2.6, 1, { size: 3, damp: 900 }).at(t, .2); drop(S, 760, 8.3, .07, 2.4);
});
// dusk: leaves, a cricket with opinions, one bird that only knows a question
amb('amb_forest', 16, function* (S) {
  S.noise(undefined, 'pink').bp(S.drift(5, 420, 900), .5).env(S.drift(6, .25, 1)).at(0, .7); yield; S.noise().bp(S.drift(7, 2300, 3600), .7).env(S.drift(6, .05, 1), 1.5).at(0, .28); yield;
  S.tone(undefined, 4100, { fm: [1.5, .4] }).mul((t) => { const a = (t * 2.5) % 1, b = (t * 20) % 1; return a < .45 ? Math.sin(Math.PI * b) ** 2 : 0; }).env(S.drift(4, .1, 1)).at(0, .09); S.tone(undefined, 3650).mul((t) => ((t * 1.25) % 1 < .5 ? Math.sin(Math.PI * ((t * 15) % 1)) ** 2 : 0)).env(S.drift(5, 0, 1)).at(0, .06); yield;
  for (const [t, f] of [[2.6, 1500], [3.5, 1500], [9.8, 1380], [13.1, 1620]]) { S.tone(.16, [[0, f], [.16, f * .97]]).env([[0, 0], [.03, 1], [.16, 0]]).room(1.3, .7, { size: 2.6 }).at(t, .15); S.tone(.26, [[0, f * .84], [.26, f * 1.42]]).env([[0, 0], [.05, 1], [.26, 0]]).room(1.3, .7, { size: 2.6 }).at(t + .24, .17); }
  crumbs(S, 2600, .5, 90, .05, 6.4); creak(S, 180, 1.4, .05, 11.2, 18);
});
// a long pipe breathing
amb('amb_tunnel', 13, function* (S) {
  const P = S.noise(undefined, 'pink').env(S.drift(5, .25, 1)); P.copy().through(73, [[1, 1, 1.2], [2.02, .8, 1], [3.05, .5, .8], [4.1, .3, .6]]).at(0, .9); yield; P.copy().bp(S.drift(4, 260, 520), 3).at(0, .35); yield; S.noise(undefined, 'brown').lp(120).env(S.drift(3, .5, 1)).at(0, .5); yield;
  for (const [t, f] of [[1.2, 900], [4.9, 1120], [5.25, 860], [9.7, 1010]]) drop(S, f, t, .12, 2.4);
});
amb('wind', 14, function* (S) { S.noise(undefined, 'pink').bp(S.drift(6, 260, 760), 1.1).env(S.drift(6, .15, 1), 1.3).at(0, .9); yield; S.noise().bp(S.drift(5, 700, 1500), 7).env(S.drift(7, 0, 1), 2).at(0, .25); yield; S.noise(undefined, 'brown').lp(140).env(S.drift(5, .3, 1)).at(0, .5); });

// ------------------------------------------------------------------ things that stand somewhere
prop('hum_light', 8, (S) => { S.tone(undefined, 120, { wave: 'rect' }).hp(300).peak(2400, 9, 2).env(S.drift(7, .75, 1)).at(0, .8); S.tone(undefined, 100, { wave: 'tri' }).at(0, .25); S.dust(undefined, (t) => (Math.sin(TAU * t / 8 * 3) > .9 ? 40 : 1.2), 2).hp(1500).at(0, .5); }, { db: -5, range: 6 });
prop('hum_machine', 8, function* (S) { S.tone(undefined, 50, { wave: 'saw' }).lp(420).env(S.lfo(2, .8, 1)).at(0, .8); S.tone(undefined, 149.4, { wave: 'tri' }).env(S.lfo(3, .5, 1)).at(0, .3); yield; S.noise(undefined, 'pink').bp(900, .7).mul((t) => .6 + .4 * Math.sin(TAU * 12.5 * t)).at(0, .4); yield; for (let k = 0; k < 16; k++) S.modes(.1, S.near(520, .04), SHEET, { k: .3 }).at(k * .5 + S.rnd(-.01, .01), k % 4 ? .1 : .22); });
prop('fan', 8, function* (S) { S.noise(undefined, 'pink').bp(620, .5).mul((t) => .55 + .45 * Math.sin(TAU * 9 * t) ** 2).at(0, .9); yield; S.noise(undefined, 'pink').lp(200).mul((t) => .6 + .4 * Math.sin(TAU * 4.5 * t)).at(0, .5); drone(S, 98, .18, 'tri', 2, .8); yield; for (let k = 0; k < 18; k++) S.modes(.06, 1300, PLASTIC).at(k * 8 / 18, k % 9 === 4 ? .2 : .07); });
prop('drip', 11, (S) => { for (const [t, f] of [[.4, 980], [2.9, 1040], [5.1, 940], [5.42, 1290], [8.6, 1010]]) { drop(S, S.near(f), t, S.rnd(.7, 1), 1.1); snap(S, 3000, .005, .2, t); } S.noise(undefined, 'pink').lp(500).at(0, .012); }, { db: -2, range: 11 });
prop('clock_tick', 8, (S) => { for (let k = 0; k < 8; k++) { S.modes(.1, k % 2 ? 1250 : 1580, WOOD, { hit: .0003, k: .5 }).room(.25, .4).at(k + .2, k % 2 ? .75 : 1); S.modes(.06, 3400, METAL, { k: .06 }).at(k + .212, .3); snap(S, 2100, .006, .2, k + .7); } }, { db: -4, range: 8 });
prop('crt_hum', 8, (S) => { S.tone(undefined, 7867, { vib: [.25, .01] }).env(S.lfo(3, .7, 1)).at(0, .16); S.tone(undefined, 60, { wave: 'saw' }).lp(900).at(0, .55); S.tone(undefined, 120, { wave: 'rect' }).bp(1100, 1).env(S.drift(6, .5, 1)).at(0, .3); S.noise().hp(3000).env(S.drift(8, .4, 1)).at(0, .08); }, { db: -7, range: 5 });
prop('water_run', 9, function* (S) { S.noise().bp(S.drift(6, 900, 1500), .5).env(S.drift(9, .7, 1)).at(0, .45); S.noise(undefined, 'pink').lp(400).at(0, .4); yield; for (let k = 0; k < 170; k++) { const f = S.rnd(380, 1500); S.tone(.05, [[0, f], [.05, f * S.rnd(1.2, 1.9)]]).decay(.04, .004).at(S.r() * 9, S.rnd(.2, .7)); if (k % 40 === 39) yield; } });
prop('fire', 10, function* (S) { S.noise(undefined, 'brown').lp(260).mul(S.drift(37, .4, 1)).at(0, .8); S.noise(undefined, 'pink').bp(900, .5).mul(S.drift(53, .2, 1)).at(0, .3); yield; S.dust(undefined, S.drift(9, 3, 26), 2.5).bp(2600, .6).at(0, .9); yield; for (let k = 0; k < 9; k++) S.modes(.07, S.rnd(500, 1100), WOOD, { hit: .0003, k: .5 }).at(S.r() * 10, S.rnd(.3, .8)); });
// one drum, one duvet and somebody's button
prop('dryer', 9.6, function* (S) {
  S.tone(undefined, 58, { wave: 'saw' }).lp(300).env(S.lfo(8, .7, 1)).at(0, .5); S.noise(undefined, 'pink').bp(420, .6).env(S.lfo(8, .4, 1)).at(0, .6); yield;
  for (let k = 0; k < 8; k++) { const t = k * 1.2; thud(S, S.near(62, .08), .13, S.rnd(.7, 1), t); S.noise(.3).lp(600).decay(.2, .02).at(t, .5); thud(S, 85, .08, .4, t + S.near(.55)); for (let j = 0; j < 3; j++) S.modes(.15, S.near(1450, .05), SHEET, { k: .3 }).at(t + .3 + S.r() * .7, S.rnd(.08, .22)); } }, { range: 14 });
// between stations: a tuning whine and someone reading a list too quietly to follow
prop('radio_static', 12, function* (S) {
  S.noise().bp(1700, .4).env(S.drift(9, .3, 1)).at(0, .7); S.dust(undefined, 25, 2).bp(2200, .5).at(0, .5); yield; S.tone(undefined, S.drift(6, 700, 2300)).env(S.drift(8, 0, 1), 2).at(0, .12); yield;
  const w = 'aeioux', c = 'bdgmnlrs'; for (const t0 of [1.5, 7]) { const say = []; let t = 0; while (t < 2.7) { say.push([t, c[Math.floor(S.r() * 8)], .8], [t + .06, w[Math.floor(S.r() * 6)], 1]); t += S.rnd(.15, .27); if (S.r() < .2) { say.push([t, '_', 0]); t += .2; } } say.push([2.85, '_', 0]); S.voice(3, { say, f0: [[0, 118], [1.4, 104], [3, 92]], small: 1, air: .1 }).bp(1200, .8).drive(2.5).env([[0, 0], [.4, 1], [2.4, .8], [3, 0]]).at(t0, .4); yield; }
}, { db: -2 });

// ------------------------------------------------------------------ music
/** Run with yield*. [note, beats] pairs into calls of play(note, seconds, length in seconds); null rests. */
const tune = function* (notes, beat, play) { let t = 0; for (const [n, l] of notes) { if (n !== null) play(n, t * beat, l * beat); t += l; yield; } };
// "Closing Time at Pennyweather": a store waltz in F for vibraphone, tired organ, bass and brushes, on a tape that has been round too often
sound('muzak', { group: 'music', bus: 'music', sec: 30, sr: 11025, loop: true, grit: .4, bits: 12, range: 26, *make(S) {
  const B = 30 / 48, VIBE = [[1, 1, 1.9], [3.98, .28, .5], [9.6, .07, .12]], bars = [[-16, 0, 3, 7], [-19, -4, 0, 3], [-14, -2, 1, 5], [-21, -5, 1, 3], [-12, -5, 0, 3], [-19, -3, 0, 3], [-14, -4, 1, 5], [-21, -5, 1, 3], [-16, 0, 3, 7], [-16, -6, 0, 3], [-23, -4, 1, 5], [-23, -4, -2, 4], [-12, -5, 0, 3], [-19, -3, 0, 3], [-14, -2, 1, 5], [-16, -4, 0, 5]];
  const lead = [[0, 1.5], [3, .5], [7, 1], [5, 2], [0, 1], [1, 1.5], [5, .5], [8, 1], [7, 3], [10, 1], [7, 1], [3, 1], [9, 2], [0, 1], [5, 1.5], [1, .5], [-2, 1], [3, 2], [null, 1], [0, 1.5], [3, .5], [7, 1], [6, 2], [3, 1], [5, 1.5], [8, .5], [12, 1], [10, 2], [4, 1], [3, 1.5], [7, .5], [10, 1], [9, 1], [7, 1], [3, 1], [1, 1.5], [5, .5], [7, 1], [8, 2.4], [null, .6]];
  yield* tune(lead, B, (n, t, l) => { S.modes(1.8, hz(n), VIBE, { hit: .0012, off: .002 }).mul((x) => 1 + .3 * Math.sin(x * 33)).fade(.001, .5).at(t + S.rnd(-.012, .02), l > 1 ? .5 : .38); }); yield;
  for (let i = 0; i < 16; i++) { const [b, ...ch] = bars[i], t = i * 3 * B; S.pluck(1.3, hz(b), { t60: 1.4, bright: .22 }).lp(700).at(t, .42); S.pluck(.6, hz(b + 7), { t60: .7, bright: .2 }).lp(700).at(t + 2 * B, .2); for (const n of ch) S.tone(3.2 * B, hz(n) * S.near(1, .0022), { wave: 'tri', vib: [5.4, .07] }).env([[0, 0], [.16, 1], [2.6 * B, .75], [3.2 * B, 0]]).at(t, .085); for (const k of [1, 2]) S.noise(.16).hp(2600).env([[0, 0], [.05, 1], [.16, 0]], 1.4).at(t + k * B, .05); yield; }
  S.out.tape([[.4, .0065], [.93, .003], [6.1, .0012]]); yield; S.out.hp(170); yield; S.out.lp(3100); yield; S.out.peak(1100, 3, .8); yield; S.out.room(1.3, .3, { size: 2.4, damp: 1900 }); yield; S.noise(undefined, 'pink').hp(900).at(0, .012);
} });
// an ice-cream van where no road goes: a music box in D with one bent tooth, carried in and out by the wind
sound('icecream_far', { group: 'music', bus: 'music', db: -5, sec: 16, sr: 11025, loop: true, grit: .5, bits: 11, range: 60, *make(S) {
  const E = 1 / 3, BOX = [[1, 1, 1.5], [2.76, .35, .6], [5.4, .16, .25]], T = [[5, 1], [9, 1], [12, 1], [14, 2], [12, 1], [7, 1], [10, 1], [14, 1], [12, 3], [9, 1], [12, 1], [17, 1], [16, 1], [14, 1], [12, 1], [10, 1], [7, 1], [3.4, 1], [5, 3], [2, 1], [5, 1], [9, 1], [10, 2], [9, 1], [7, 1], [3.4, 1], [7, 1], [9, 3], [null, 1], [9, 1], [7, 1], [5, 2], [2, 1], [5, 3], [null, 3]];
  yield* tune(T, E, (n, t, l) => { S.modes(1.5, hz(n), BOX, { hit: .0003, off: .003 }).at(t + S.rnd(-.015, .02), S.rnd(.7, 1)); if (l > 1) S.modes(1.2, hz(n - 12), BOX, { off: .003 }).at(t, .4); }); yield;
  S.out.tape([[.25, .012], [.8, .004]]); yield; S.out.drive(1.6); yield; S.out.hp(350).lp(2300); yield; S.out.room(2.4, .9, { size: 3, damp: 1500 }); S.out.env(S.drift(5, .3, 1)); yield; S.noise(undefined, 'pink').bp(500, .6).env(S.drift(6, .2, 1)).at(0, .05);
} });
