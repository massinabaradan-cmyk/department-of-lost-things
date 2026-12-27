// What things are made of: [ratio, gain, seconds to fall silent], and the few gestures most recipes start from.
export const WOOD = [[1, 1, .13], [2.57, .55, .08], [4.6, .3, .05], [6.9, .18, .03]];
export const METAL = [[1, 1, .8], [1.47, .7, .65], [2.09, .6, .55], [2.56, .4, .45], [3.9, .35, .32], [5.2, .25, .22], [7.7, .15, .12]];
export const SHEET = [[1, 1, .4], [1.31, .8, .35], [1.83, .8, .3], [2.7, .6, .24], [3.4, .5, .2], [4.9, .4, .15], [6.3, .3, .1]];   // lockers, shutters, trays
export const GLASS = [[1, 1, .5], [2.32, .6, .34], [4.25, .4, .2], [6.6, .25, .1]];
export const TILE = [[1, 1, .05], [1.9, .8, .04], [3.1, .5, .025], [4.4, .3, .015]];
export const PLASTIC = [[1, 1, .07], [1.8, .55, .05], [3.1, .35, .035], [5.3, .2, .02]];
export const BELL = [[1, 1, 1.6], [2, .5, 1.1], [2.41, .4, .9], [3.01, .3, .7], [4.52, .25, .4], [6.8, .12, .2]];
/** The body of a blow: a pitch that falls as it lands. */
export const thud = (S, f, t, p, at = 0) => S.tone(t * 1.5, [[0, f * 2.1], [t * .35, f], [t, f * .85]]).decay(t, .002).at(at, p);
/** A dry click around f. */
export const snap = (S, f, t, p, at = 0, q = .8) => S.noise(t * 1.6 + .004).bp(f, q).decay(t, .0004).at(at, p);
/** Something dragged: swells and goes. */
export const rub = (S, f, sec, p, at = 0, q = .9) => S.noise(sec).bp(f, q).env([[0, 0], [sec * .3, 1], [sec, 0]]).at(at, p);
/** Crumbs, creases, gravel: dense at first, then thinning out. */
export const crumbs = (S, f, sec, rate, p, at = 0, q = .8) => S.dust(sec, [[0, rate], [sec, rate * .04]], 1.6).bp(f, q).at(at, p);
/** Land, hop, settle: calls blow(seconds, strength 1..0, hop). */
export const tumble = (S, blow, hops = 2, gap = .13, keep = .42) => { let t = 0, g = 1; for (let i = 0; i <= hops; i++) { blow(t, g, i); t += S.near(gap, .18); gap *= .62; g *= keep; } };
/** Stick and slip: a hinge or a chair. f moves with the strain. */
export const creak = (S, f, sec, p, at = 0, rate = 55) => { const c = S.clip(sec), F = S.near(rate, .2); let t = 0; while (t < sec) { const u = t / sec; c.add(S.modes(.05, f * (1 + .35 * Math.sin(u * 3)), [[1, 1, .03], [1.9, .7, .025], [3.3, .5, .02], [4.7, .3, .015]], { off: .02 }), t, .4 + .6 * Math.sin(Math.PI * u)); t += (1 / (F * (.5 + 1.1 * Math.sin(Math.PI * u)))) * S.rnd(.8, 1.25); } return c.at(at, p); };
/** One note of a scale: semitones from A4. */
export const hz = (n) => 440 * 2 ** (n / 12);
