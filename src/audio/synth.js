// Offline synthesis: recipes in, short crunchy samples out. No Web Audio in here, so it runs in a worker, in Node and in tests.
// A recipe draws clips (S.noise, S.tone, S.modes, S.voice ...), shapes them (.lp .decay .drive .room ...) and mixes them with .at(seconds, peak).
// In a loop every full-length clip is a circle: noise, filters, echoes and tails all run across the seam, so nothing ever clicks.
import { rng, hash } from '../core/events.js';
const TAU = Math.PI * 2, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), STEP = 32;   // STEP: samples between updates of a moving filter or voice

/** Every known sound: name -> definition. */
export const SOUNDS = new Map();
/**
 * Loudness each group is normalised to, in dB (see loudness()). A recipe nudges itself with `db`. Written down in docs/SOUNDS.md.
 * hand is low because it is heard five times a second; amb is low because it never stops.
 */
export const LEVELS = { hand: -23, body: -20, item: -20, mech: -20, ui: -26, travel: -16, amb: -31, prop: -29, music: -27, tool: -22, creature: -21, voice: -20 };
/**
 * sound('door_slam', { group: 'mech', sec: .9, vars: 3, make(S, i) { S.noise(.05).lp(900).decay(.05).at(0, 1); ... } })
 * group: loudness group in LEVELS     sec: length (one-shots are trimmed to what is audible)     vars: how many different takes
 * sr: 22050 or 11025                  loop: a seamless circle of exactly sec                     db: louder or softer than its group
 * grit: 0 clean .. 1 PlayStation      bus: 'sfx' | 'music' | 'ui' | 'voice'                      range: metres until silence when play() gives none
 * make may be a generator: yield between heavy layers and devices without workers render it in thin slices.
 */
export function sound(name, def) { SOUNDS.set(name, { name, group: 'item', sec: .5, vars: 1, sr: 22050, loop: false, db: 0, grit: .7, bits: 10, bus: 'sfx', range: 14, ...def }); }

// ------------------------------------------------------------------ curves
/** number | [[t, value], ...] | t => value, all as t => value. With log, points are joined in pitch instead of in Hz. */
export const track = (v, log = false) => typeof v === 'number' ? () => v : typeof v === 'function' ? v : (t) => { let i = 0; while (i < v.length - 1 && v[i + 1][0] <= t) i++; const a = v[i], b = v[i + 1]; if (!b || t <= a[0]) return a[1]; const k = (t - a[0]) / (b[0] - a[0]); return log ? a[1] * (b[1] / a[1]) ** k : a[1] + (b[1] - a[1]) * k; };
/** Formants of a middling throat: f Hz, v voiced, h breathed, s hissed at sf, n nose open. */
const MOUTH = {
  a: { f: [750, 1150, 2500, 3500], v: 1 }, e: { f: [510, 1800, 2500, 3500], v: 1 }, i: { f: [300, 2250, 3000, 3700], v: .9 }, o: { f: [520, 870, 2450, 3400], v: 1 }, u: { f: [330, 830, 2300, 3300], v: .9 }, x: { f: [600, 1230, 2450, 3450], v: 1 }, y: { f: [280, 2150, 2900, 3600], v: .7 },
  w: { f: [310, 680, 2250, 3300], v: .7 }, l: { f: [370, 1080, 2650, 3400], v: .65 }, r: { f: [340, 1080, 1600, 3200], v: .65 }, m: { f: [260, 1050, 2150, 3200], v: .5, n: 1 }, n: { f: [260, 1500, 2350, 3300], v: .5, n: 1 },
  b: { f: [210, 760, 2200, 3200], v: .1 }, d: { f: [210, 1650, 2600, 3300], v: .1 }, g: { f: [210, 1950, 2300, 3300], v: .1 }, h: { f: [560, 1400, 2500, 3500], v: 0, h: 1 }, s: { f: [300, 1700, 2600, 3500], v: 0, s: .5, sf: 4600 }, t: { f: [300, 1750, 2600, 3500], v: 0, s: .35, sf: 3600 }, _: { f: null, v: 0 },
};

// ------------------------------------------------------------------ clips
/** A piece of sound. Shaping methods change it in place and return it. */
export class Clip {
  constructor(S, d) { this.S = S; this.d = d; }
  get circ() { return this.S.loop && this.d.length === this.S.n; }
  each(f) { const d = this.d, k = 1 / this.S.sr; for (let i = 0; i < d.length; i++) d[i] = f(d[i], i * k, i); return this; }
  gain(g) { const d = this.d; for (let i = 0; i < d.length; i++) d[i] *= g; return this; }
  norm(peak = 1) { let m = 0; for (const x of this.d) { const a = x < 0 ? -x : x; if (a > m) m = a; } return m > 1e-9 ? this.gain(peak / m) : this; }
  /** Multiply by a level that changes over time (see track). bend > 1 makes falls hollow, < 1 makes them round. */
  env(v, bend = 1) { const f = track(v), { d, S } = this, n = d.length; let a = f(0); for (let i = 0; i < n; i += 16) { const b = f(Math.min(n, i + 16) / S.sr), m = Math.min(16, n - i); for (let j = 0; j < m; j++) { const x = a + (b - a) * j / 16; d[i + j] *= bend === 1 ? x : x ** bend; } a = b; } return this; }
  /** Attack in a seconds, then fall by 60 dB in t60 seconds. */
  decay(t60, a = .0008) { const { d, S } = this, r = 10 ** (-3 / (t60 * S.sr)), na = Math.max(1, a * S.sr); let g = 1; for (let i = 0; i < d.length; i++) { d[i] *= i < na ? (.5 - .5 * Math.cos(Math.PI * i / na)) : g; if (i >= na) g *= r; } return this; }
  fade(a = .002, b = a) { const { d, S } = this, n = d.length, na = S.len(a), nb = S.len(b); for (let i = 0; i < na && i < n; i++) d[i] *= i / na; for (let i = 0; i < nb && i < n; i++) d[n - 1 - i] *= i / nb; return this; }
  /** Beat against another clip or a function of time. */
  mul(o) { const d = this.d; if (o instanceof Clip) for (let i = 0; i < d.length; i++) d[i] *= o.d[i] ?? 0; else this.each((x, t) => x * o(t)); return this; }
  add(o, t = 0, g = 1) { const at = Math.round(t * this.S.sr), { d } = this, s = o.d; if (this.circ) for (let i = 0, j = ((at % d.length) + d.length) % d.length; i < s.length; i++) { d[j] += s[i] * g; if (++j === d.length) j = 0; } else for (let i = Math.max(0, -at); i < s.length && i + at < d.length; i++) d[i + at] += s[i] * g; return this; }
  /** Mix into the result at t seconds, scaled so that this clip's own peak is `peak`. raw() keeps its level. */
  at(t = 0, peak = 1) { this.norm(peak); return this.raw(t); }
  raw(t = 0, g = 1) { this.S.out.add(this, t, g); return this; }
  copy() { return new Clip(this.S, this.d.slice()); }
  pad(sec) { const d = new Float32Array(this.d.length + this.S.len(sec)); d.set(this.d); this.d = d; return this; }
  rev() { this.d.reverse(); return this; }

  // ---- filters (cutoff: Hz, points or function of time)
  biquad(kind, f, q = .707, db = 0) {
    const { d, S } = this, n = d.length, still = typeof f === 'number', F = track(f, true), A = 10 ** (db / 40); let b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    const set = (t) => {
      const w = TAU * clamp(F(t), 8, S.sr * .47) / S.sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q); let a0 = 1 + al; a1 = -2 * c; a2 = 1 - al;
      if (kind === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (kind === 'hp') { b1 = -(1 + c); b0 = b2 = -b1 / 2; } else if (kind === 'bp') { b0 = al; b1 = 0; b2 = -al; } else if (kind === 'notch') { b0 = b2 = 1; b1 = a1; } else if (kind === 'peak') { b0 = 1 + al * A; b1 = a1; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; } else {
        const k = 2 * Math.sqrt(A) * al, h = kind === 'hs' ? 1 : -1; b0 = A * ((A + 1) + h * (A - 1) * c + k); b1 = -2 * h * A * ((A - 1) + h * (A + 1) * c); b2 = A * ((A + 1) + h * (A - 1) * c - k); a0 = (A + 1) - h * (A - 1) * c + k; a1 = 2 * h * ((A - 1) - h * (A + 1) * c); a2 = (A + 1) - h * (A - 1) * c - k; }
      b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
    };
    const run = (from, write) => { for (let i = from; i < n; i++) { if (!still && (i % STEP === 0 || i === from)) set(i / S.sr); const x = d[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; if (write) d[i] = y; } };
    if (still) set(0); if (this.circ) run(Math.max(0, n - S.len(1.5)), false); run(0, true); return this;
  }
  lp(f, q) { return this.biquad('lp', f, q); } hp(f, q) { return this.biquad('hp', f, q); } bp(f, q = 1) { return this.biquad('bp', f, q); } notch(f, q = 2) { return this.biquad('notch', f, q); }
  peak(f, db, q = 1) { return this.biquad('peak', f, q, db); } low(f, db) { return this.biquad('ls', f, .707, db); } high(f, db) { return this.biquad('hs', f, .707, db); }
  /** One pole, for slopes that should not sound like a filter. */
  soft(f) { const { d, S } = this, a = 1 - Math.exp(-TAU * f / S.sr); let y = 0; if (this.circ) for (const x of d) y += (x - y) * a; for (let i = 0; i < d.length; i++) d[i] = y += (d[i] - y) * a; return this; }
  /** Let this clip shake a body: table of [ratio, gain, t60]. The clip becomes what the body sounds like. */
  through(f, table, { keep = 0, k = 1 } = {}) {
    const { d, S } = this, src = d.slice(), n = d.length; for (let i = 0; i < n; i++) d[i] *= keep;
    for (const [m, g, t60] of table) { const w = TAU * f * m / S.sr; if (w > 2.95) continue; const r = 10 ** (-3 / (t60 * k * S.sr)), c1 = 2 * r * Math.cos(w), c2 = -r * r, s = Math.sin(w) * g; let y1 = 0, y2 = 0; const run = (from, write) => { for (let i = from; i < n; i++) { const y = src[i] * s + c1 * y1 + c2 * y2; y2 = y1; y1 = y; if (write) d[i] += y; } }; if (this.circ) run(Math.max(0, n - S.len(t60 * k * 1.5)), false); run(0, true); }
    return this;
  }

  // ---- dirt, tape, space
  /** Push into soft clipping; k 1 warm .. 6 crushed. */
  drive(k = 2) { this.norm(); const g = 1 / Math.tanh(k), d = this.d; for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * k) * g; return this; }
  /** Read the clip along a warped clock: list of [Hz, depth as a fraction of speed]. Tape wow is about [.6, .006], flutter [6, .002]. */
  tape(list) { const { S } = this, L = list.map(([f, dep]) => { const q = this.circ ? Math.max(1, Math.round(f * S.sec)) / S.sec : f; return [TAU * q, dep / (TAU * q) * S.sr, S.r() * TAU]; }); return this.read((i) => { let p = i; for (const [w, a, ph] of L) p += a * (Math.sin(w * i / S.sr + ph) - Math.sin(ph)); return p; }); }
  /** Play faster or slower (k = 2: an octave up, half as long). */
  speed(k) { return this.read((i) => i * k, Math.floor(this.d.length / k)); }
  read(pos, n = this.d.length) { const s = this.d, N = s.length, o = new Float32Array(n), circ = this.circ, at = (i) => circ ? s[((i % N) + N) % N] : i < 0 || i >= N ? 0 : s[i]; for (let i = 0; i < n; i++) { const p = pos(i), j = Math.floor(p), k = p - j, a = at(j - 1), b = at(j), c = at(j + 1), e = at(j + 2), m1 = (c - a) / 2, m2 = (e - b) / 2, q = b - c; o[i] = ((2 * q + m1 + m2) * k - 3 * q - 2 * m1 - m2) * k * k + m1 * k + b; } this.d = o; return this; }
  /** Repeats every sec, each fb as loud and duller than the last. Very short times make a pipe: tuned to 1 / sec, or an octave lower and hollow when fb < 0. */
  echo(sec, fb = .4, { mix = 1, damp = 6000, dry = 1 } = {}) {
    const { S } = this, L = sec * S.sr, Ln = Math.floor(L), fr = L - Ln, B = new Float32Array(Ln + 2), a = 1 - Math.exp(-TAU * damp / S.sr), circ = this.circ; if (!circ) this.pad(Math.min(3, sec * Math.max(1, Math.log(.003) / Math.log(Math.abs(fb) + 1e-6)))); const d = this.d, n = d.length; let w = 0, z = 0;
    const run = (write) => { for (let i = 0; i < n; i++) { const N = B.length, r0 = (w - Ln + N) % N, r1 = (r0 - 1 + N) % N, e = B[r0] * (1 - fr) + B[r1] * fr; z += (e - z) * a; const x = d[i]; B[w] = x + z * fb; w = (w + 1) % N; if (write) d[i] = x * dry + z * mix; } }; if (circ) run(false); run(true); return this;
  }
  /** A little baked-in space: four damped delay lines feeding each other. size 1 is an office, 3 a hall. */
  room(t60 = .4, mix = .3, { size = 1, damp = 3400, pre = 0 } = {}) {
    const { S } = this, sr = S.sr, circ = this.circ; if (!circ) this.pad(t60 * .8 + pre); const d = this.d, n = d.length, L = [.0113, .0171, .0239, .0317].map((x) => Math.max(8, Math.round(x * size * sr))), B = L.map((l) => new Float32Array(l)), G = L.map((l) => 10 ** (-3 * l / sr / t60)), z = [0, 0, 0, 0], v = [0, 0, 0, 0], a = 1 - Math.exp(-TAU * damp / sr), P = new Float32Array(Math.max(1, S.len(pre))), D = [.0047, .0036].map((x) => new Float32Array(Math.max(4, Math.round(x * Math.sqrt(size) * sr))));
    let k = 0; const run = (write) => { for (let i = 0; i < n; i++, k++) { const dry = d[i], pi = k % P.length; let x = pre ? P[pi] : dry; P[pi] = dry; for (const A of D) { const q = k % A.length, o = A[q], y = o - x * .6; A[q] = x + y * .6; x = y; } let s = 0; for (let j = 0; j < 4; j++) { z[j] += (B[j][k % L[j]] - z[j]) * a; v[j] = z[j] * G[j]; s += v[j]; } s *= .5; for (let j = 0; j < 4; j++) B[j][k % L[j]] = x + v[j] - s; if (write) d[i] = dry + (v[0] - v[1] + v[2] - v[3]) * mix; } }; if (circ) run(false); run(true); return this;
  }
}

// ------------------------------------------------------------------ the kit a recipe gets
export class Synth {
  constructor({ sr = 22050, sec = 1, loop = false } = {}, seed = 1) { this.sr = sr; this.loop = loop; this.r = rng(seed); this.n = Math.round(sec * sr); this.sec = this.n / sr; this.out = new Clip(this, new Float32Array(this.n)); }
  len(sec) { return Math.max(1, Math.round(sec * this.sr)); }
  clip(sec) { return new Clip(this, new Float32Array(sec === undefined ? this.n : this.len(sec))); }
  rnd(lo, hi) { return lo + this.r() * (hi - lo); }
  /** x, give or take a few per cent. */
  near(x, by = .04) { return x * (1 + (this.r() * 2 - 1) * by); }
  /** Slow movement for loops, as functions of time that meet themselves at the seam. lfo: k whole waves. drift: wanders through k random heights. */
  lfo(k, lo = 0, hi = 1, ph = this.r()) { return (t) => lo + (hi - lo) * (.5 + .5 * Math.sin(TAU * (k * t / this.sec + ph))); }
  drift(k, lo = 0, hi = 1) { const h = Array.from({ length: k }, () => this.r()), a = Math.min(...h), b = Math.max(...h) - a || 1; return (t) => { const p = (t / this.sec * k) % k, i = Math.floor(p), u = (1 - Math.cos((p - i) * Math.PI)) / 2; return lo + (hi - lo) * ((h[i] + (h[(i + 1) % k] - h[i]) * u) - a) / b; }; }

  // ---- sources
  /** colour: white | pink | brown. */
  noise(sec, colour = 'white') {
    const c = this.clip(sec), d = c.d, r = this.r; for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; if (colour === 'white') return c;
    let a = 0, b = 0, e = 0; const run = (write) => { for (let i = 0; i < d.length; i++) { const x = d[i]; let y; if (colour === 'pink') { a = .997 * a + .029 * x; b = .963 * b + .16 * x; e = .57 * e + .43 * x; y = a * 1.4 + b + e + x * .06; } else y = a = a * .992 + x * .1; if (write) d[i] = y; } }; if (c.circ) run(false); run(true); return c;
  }
  /** Sparse clicks of random size: gravel, paper, embers. rate per second (may change over time), pow > 1 = mostly small ones. */
  dust(sec, rate = 60, pow = 2) { const c = this.clip(sec), R = track(rate), k = 1 / this.sr; for (let i = 0; i < c.d.length; i++) if (this.r() < R(i * k) * k) c.d[i] = (this.r() < .5 ? -1 : 1) * this.r() ** pow; return c; }
  /** Oscillator. f: Hz, points or function. wave: sine | tri | saw | square (pw = width) | rect. fm: [ratio, index (may change over time)]. vib: [Hz, semitones]. */
  tone(sec, f, { wave = 'sine', pw = .5, ph = 0, fm = null, vib = null } = {}) {
    const c = this.clip(sec), d = c.d, n = d.length, F = track(f, true), sr = this.sr, K = 16, m = Math.ceil(n / K), inc = new Float64Array(m); let sum = 0;
    for (let j = 0; j < m; j++) { const t = j * K / sr; let x = F(t); if (vib) x *= 2 ** (Math.sin(TAU * vib[0] * t) * vib[1] / 12); inc[j] = Math.min(.48, x / sr); sum += inc[j] * Math.min(K, n - j * K); }
    if (c.circ) { const w = Math.max(1, Math.round(sum)), k = w / sum; for (let j = 0; j < m; j++) inc[j] *= k; sum = w; }
    const I = fm && track(fm[1]), rt = fm ? (c.circ ? Math.round(sum * fm[0]) / sum : fm[0]) : 0, blep = (p, dt) => p < dt ? (p /= dt, p + p - p * p - 1) : p > 1 - dt ? (p = (p - 1) / dt, p * p + p + p + 1) : 0; let p = ph, q = 0, ix = 0;
    for (let i = 0; i < n; i++) { const dt = inc[(i / K) | 0]; p += dt; if (p >= 1) p -= 1; let y; if (wave === 'sine') { if (I) { if ((i & 15) === 0) ix = I(i / sr); q += dt * rt; if (q >= 1) q -= Math.floor(q); y = Math.sin(TAU * p + ix * Math.sin(TAU * q)); } else y = Math.sin(TAU * p); } else if (wave === 'tri') y = 1 - 4 * Math.abs(p - .5); else if (wave === 'saw') y = 2 * p - 1 - blep(p, dt); else if (wave === 'rect') y = Math.abs(Math.sin(Math.PI * p)) * 2 - 1.27; else { let e = p - pw; if (e < 0) e += 1; y = (p < pw ? 1 : -1) + blep(p, dt) - blep(e, dt); } d[i] = y; }
    return c;
  }
  /** Something struck once: a table of [ratio, gain, t60]. hit = contact time in seconds: long is a mitten, short is a pebble. */
  modes(sec, f, table, { hit = .0008, k = 1, off = .012 } = {}) {
    const c = this.clip(sec), d = c.d, n = d.length;
    for (const [m, g, t60] of table) { const fr = this.near(f * m, off), w = TAU * fr / this.sr; if (w > 2.95) continue; const u = 2 * fr * hit, soft = Math.abs(u - 1) < .02 ? .785 : Math.abs(Math.cos(Math.PI * u / 2) / (1 - u * u)), r = 10 ** (-3 / (t60 * k * this.sr)), c1 = 2 * r * Math.cos(w), c2 = -r * r; let y1 = Math.sin(w) * g * Math.max(soft, .15 / (1 + u * u)) , y2 = 0; for (let i = 1; i < n; i++) { const y = c1 * y1 + c2 * y2; y2 = y1; y1 = y; d[i] += y2; } }
    return c;
  }
  /** Plucked string or tongue. bright 0..1. */
  pluck(sec, f, { t60 = .8, bright = .5 } = {}) { const c = this.clip(sec), L = this.sr / f - .5, N = Math.floor(L), fr = L - N, B = new Float32Array(N + 1), g = 10 ** (-3 / (t60 * f)); let z = 0, w = 0; for (let i = 0; i <= N; i++) { z += ((this.r() * 2 - 1) - z) * (.15 + .85 * bright); B[i] = z; } z = 0; for (let i = 0; i < c.d.length; i++) { const a = B[w], b = B[(w + 1) % (N + 1)], y = a * (1 - fr) + b * fr; c.d[i] = y; const l = (y + z) / 2; z = y; B[w] = l * g; w = (w + 1) % (N + 1); } return c; }
  /**
   * A throat: glottal pulses and breath through moving formants. say = [[t, sound, loudness], ...] with the letters of MOUTH ('_' = shut).
   * f0: Hz, points or function. small > 1 shortens the throat. air 0..1 adds breath. soft = where the buzz starts to fall off, low is warm. lazy = seconds the mouth needs to move.
   */
  voice(sec, { say, f0 = 200, small = 1.15, air = .06, soft = 1600, lazy = .028, jitter = .012, vib = null }) {
    const c = this.clip(sec), d = c.d, n = d.length, sr = this.sr, F0 = track(f0, true), T = STEP / sr, kf = 1 - Math.exp(-T / lazy), ka = 1 - Math.exp(-T / .009), ks = 1 - Math.exp(-TAU * soft / sr);
    const f = [500, 1400, 2500, 3500], B = [70, 100, 150, 220], cur = { v: 0, h: 0, s: 0, n: 0, sf: 4000 }, R = f.map(() => [0, 0, 0, 0, 0]); let j = -1, m = MOUTH._, L = 0, p = 0, dt = 0, lp = 0, lp2 = 0, s1 = 0, s2 = 0, wob = 0, first = true; const oq = .62;
    for (let i = 0; i < n; i++) {
      if (i % STEP === 0) {
        const t = i / sr; while (j + 1 < say.length && say[j + 1][0] <= t) { j++; m = MOUTH[say[j][1]]; L = say[j][2] ?? 1; } wob += ((this.r() * 2 - 1) * jitter - wob) * .3; let hz = F0(t) * (1 + wob); if (vib) hz *= 2 ** (Math.sin(TAU * vib[0] * t) * vib[1] / 12); dt = Math.min(.2, hz / sr);
        for (let q = 0; q < 4; q++) { if (m.f) f[q] = first ? m.f[q] : f[q] + (m.f[q] - f[q]) * kf; const bw = B[q] * (1 + cur.n * 1.6) * small, C = -Math.exp(-TAU * bw / sr), b = 2 * Math.exp(-Math.PI * bw / sr) * Math.cos(TAU * Math.min(sr * .46, f[q] * small) / sr); R[q][0] = 1 - b - C; R[q][1] = b; R[q][2] = C; } if (m.f) first = false;
        for (const q of ['v', 'h', 's']) cur[q] += ((m[q] ?? 0) * L - cur[q]) * ka; cur.n += ((m.n ?? 0) - cur.n) * kf; if (m.sf) cur.sf = m.sf;
      }
      p += dt; if (p >= 1) p -= 1; const u = p / oq, open = u < 1 ? 6.75 * u * u * (1 - u) : 0; let g = u < 1 ? 6.75 * (2 * u - 3 * u * u) : 0; let e = p - oq; if (Math.abs(e) < dt) { e /= dt; g += 6.75 * (e < 0 ? .5 * (1 + e) ** 2 : -.5 * (1 - e) ** 2); }
      lp += (g - lp) * ks; lp2 += (lp - lp2) * Math.min(1, ks * 2.2); const w = this.r() * 2 - 1; let x = lp2 * cur.v + w * (cur.h * .5 + air * cur.v * (.3 + open));
      for (const q of R) { const y = q[0] * x + q[1] * q[3] + q[2] * q[4]; q[4] = q[3]; q[3] = y; x = y; }
      if (cur.s > .002) { const k = TAU * Math.min(cur.sf, sr * .4) / sr, y = w * .35 + 1.5 * Math.cos(k) * s1 - .5625 * s2; s2 = s1; s1 = y; x += y * cur.s * .5; } d[i] = x;
    }
    return c;
  }
}

// ------------------------------------------------------------------ finishing
/**
 * PlayStation-style ADPCM there and back: blocks of 28 samples, 4-bit steps, the best of five predictors. What it gets wrong is the crunch.
 * amount 0 leaves the sound alone, 1 is the real thing. Long sounds go piece by piece: from, to in whole blocks, h is what the decoder remembers.
 */
export function adpcm(d, amount = 1, from = 0, to = d.length, h = [0, 0]) {
  const F = [[0, 0], [.9375, 0], [1.796875, -.8125], [1.53125, -.859375], [1.90625, -.9375]], n = Math.min(to, d.length), X = new Float64Array(28), O = new Float64Array(28), T = new Float64Array(28); let [h1, h2] = h;
  for (let b = from; b < n; b += 28) {
    const m = Math.min(28, n - b); let best = Infinity, e1 = 0, e2 = 0; for (let i = 0; i < m; i++) X[i] = d[b + i] * 30000;
    for (const [c1, c2] of F) {
      let a = h1, c = h2, peak = 0; for (let i = 0; i < m; i++) { const e = Math.abs(X[i] - a * c1 - c * c2); if (e > peak) peak = e; c = a; a = X[i]; }
      let step = 1; while (step < 4096 && peak > step * 7.5) step *= 2; a = h1; c = h2; let err = 0; for (let i = 0; i < m; i++) { const pr = a * c1 + c * c2, q = clamp(Math.round((X[i] - pr) / step), -8, 7), y = clamp(Math.round(pr + q * step), -32768, 32767); err += (y - X[i]) ** 2; T[i] = y; c = a; a = y; }
      if (err < best) { best = err; O.set(T); e1 = a; e2 = c; }
    }
    h1 = e1; h2 = e2; for (let i = 0; i < m; i++) d[b + i] += (O[i] / 30000 - d[b + i]) * amount;
  }
  h[0] = h1; h[1] = h2; return d;
}
/**
 * How loud it seems, in dB: weighted for small speakers and ears (nothing below 70 Hz, a lift above 1.5 kHz), then the loudest tenth of a second,
 * or the average for a loop.
 */
export function loudness(d, sr, loop = false) {
  const S = new Synth({ sr, sec: d.length / sr, loop }), x = new Clip(S, Float32Array.from(d)).hp(70, .6).high(1500, 3.5).d, w = loop ? x.length : Math.min(x.length, Math.round(sr * .1)); let s = 0, best = 0; for (let i = 0; i < x.length; i++) { s += x[i] * x[i]; if (i >= w) s -= x[i - w] * x[i - w]; if (s > best) best = s; } return 10 * Math.log10((loop ? s : best) / Math.max(w, sr * (loop ? 0 : .1)) + 1e-12);
}
/** Steps of one render; each yield is a good moment to do something else. Ends with { data, sr, loop }. */
export function* steps(name, i = 0) {
  const D = SOUNDS.get(name), S = new Synth(D, hash(`${name}/${i}`)), r = D.make(S, i); if (r?.next) yield* r; yield;
  const out = S.out; out.hp(28, .6); if (!D.loop) out.fade(.0004, Math.min(.03, D.sec * .15)); out.norm(); yield;
  const d = out.d, h = [0, 0]; if (D.grit && D.loop) adpcm(d.slice(-560), D.grit, 0, 560, h); if (D.grit) for (let k = 0; k < d.length; k += 11200) { adpcm(d, D.grit, k, k + 11200, h); yield; } const q = 2 ** (D.bits - 1); for (let k = 0; k < d.length; k++) d[k] = Math.round(d[k] * q) / q; yield;
  // to the loudness of its group, folding over the few peaks that do not fit
  const g = 10 ** ((LEVELS[D.group] + D.db - loudness(d, D.sr, D.loop)) / 20); let end = d.length; if (!D.loop) while (end > 32 && Math.abs(d[end - 1]) * g < .0004) end--; const data = d.slice(0, end); for (let k = 0; k < end; k++) { const x = data[k] * g, a = Math.abs(x); data[k] = a < .7 ? x : Math.sign(x) * (.7 + .28 * Math.tanh((a - .7) / .28)); }
  return { data, sr: D.sr, loop: D.loop };
}
export function render(name, i = 0) { const g = steps(name, i); for (;;) { const r = g.next(); if (r.done) return r.value; } }
/** 16-bit WAV file as a Uint8Array, for listening to a recipe outside the game. */
export function wav(data, sr) { const b = new DataView(new ArrayBuffer(44 + data.length * 2)), s = (o, t) => { for (let i = 0; i < t.length; i++) b.setUint8(o + i, t.charCodeAt(i)); }; s(0, 'RIFF'); b.setUint32(4, 36 + data.length * 2, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, sr, true); b.setUint32(28, sr * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, data.length * 2, true); for (let i = 0; i < data.length; i++) b.setInt16(44 + i * 2, clamp(data[i], -1, 1) * 32767, true); return new Uint8Array(b.buffer); }
