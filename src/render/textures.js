// Texture registry. Painters live in render/paint/*.js and register with paint(name, size, fn).
import * as THREE from 'three';
import { rng, hash } from '../core/events.js';
import { G } from '../core/g.js';
const painters = new Map(), made = new Map(), live = new Set();
// two looks: soft (the default) and hard pixels. Hard pixels have no mipmaps on a monitor; in a headset the crawl would hurt, so there they come back
let soft = true;
const filter = (t) => { const s = soft || t.userData.smooth; t.magFilter = s ? THREE.LinearFilter : THREE.NearestFilter; t.minFilter = s ? THREE.LinearMipmapLinearFilter : G.xr ? THREE.NearestMipmapLinearFilter : THREE.NearestFilter; t.anisotropy = s ? 8 : 1; };
const again = () => { for (const r of live) { const t = r.deref(); if (!t) { live.delete(r); continue; } filter(t); t.needsUpdate = true; } };
G.events.on('xr', again);
/** true: soft textures. false: hard pixels. */
export function setSoft(on) { if (on !== soft) { soft = on; again(); repaint(/./); } }
/** paint('brick', 64, (P) => {...}) or paint('sign', [128, 64], fn). P is a Painter. */
export function paint(name, size, fn) { painters.set(name, { size: Array.isArray(size) ? size : [size, size], fn }); }
export const painterOf = (name) => painters.get(name);
export function texNames() { return [...painters.keys()]; }
export function canvasTexture(cv, smooth = false) {
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.userData.smooth = smooth; t.generateMipmaps = true; filter(t); live.add(new WeakRef(t)); return t;
}
export function tex(name) {
  if (made.has(name)) return made.get(name);
  const p = painters.get(name) ?? painters.get('missing'); if (!painters.has(name)) console.warn('missing texture', name);
  const cv = document.createElement('canvas'); [cv.width, cv.height] = p.size;
  p.fn(new Painter(cv, name)); const t = canvasTexture(cv); t.name = name; made.set(name, t); return t;
}
/** Paint again, in place, every finished texture whose name matches: whoever holds it sees the change. */
export function repaint(re) { for (const [name, t] of made) { if (!re.test(name)) continue; const cv = t.image; cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); painters.get(name).fn(new Painter(cv, name)); t.needsUpdate = true; } }
const hex = (c) => typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c;
const B2 = [-.375, .125, .375, -.125], B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16 - .5), bayer = (x, y, fine) => fine ? B4[(y & 3) * 4 + (x & 3)] : B2[(y & 1) * 2 + (x & 1)];
/** Small pixel painting kit. All drawing is integer pixels; colours are 0xrrggbb. */
export class Painter {
  constructor(cv, name) { this.cv = cv; this.w = cv.width; this.h = cv.height; this.c = cv.getContext('2d', { willReadFrequently: true }); this.c.imageSmoothingEnabled = false; this.r = rng(hash(name)); }
  /** A painter of the same school on another canvas, for sheets put together from parts. */
  sub(cv, name) { return new Painter(cv, name); }
  fill(c) { return this.rect(0, 0, this.w, this.h, c); }
  rect(x, y, w, h, c) { this.c.fillStyle = hex(c); this.c.fillRect(x | 0, y | 0, Math.max(1, w | 0), Math.max(1, h | 0)); return this; }
  px(x, y, c) { return this.rect(((x % this.w) + this.w) % this.w, ((y % this.h) + this.h) % this.h, 1, 1, c); }
  line(x0, y0, x1, y1, c) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) this.px(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c); return this; }
  disc(cx, cy, r, c) { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + .5) this.px(cx + x, cy + y, c); return this; }
  /** Adds +-amt brightness per pixel. */
  noise(amt = 12, x = 0, y = 0, w = this.w, h = this.h) { return this.each((p) => { const n = (this.r() - .5) * 2 * amt; p[0] += n; p[1] += n; p[2] += n; }, x, y, w, h); }
  /** Tiling blotches, scale in pixels. */
  mottle(amt = 14, scale = 12) {
    const gx = Math.max(1, Math.round(this.w / scale)), gy = Math.max(1, Math.round(this.h / scale)), g = Array.from({ length: gx * gy }, () => this.r() * 2 - 1);
    const s = (x, y) => g[(((y % gy) + gy) % gy) * gx + (((x % gx) + gx) % gx)];
    return this.each((p, x, y) => { const u = x / this.w * gx, v = y / this.h * gy, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; const n = ((s(i, j) * (1 - a) + s(i + 1, j) * a) * (1 - b) + (s(i, j + 1) * (1 - a) + s(i + 1, j + 1) * a) * b) * amt; p[0] += n; p[1] += n; p[2] += n; });
  }
  each(f, x = 0, y = 0, w = this.w, h = this.h) { const d = this.c.getImageData(x, y, w, h), a = d.data; for (let i = 0; i < a.length; i += 4) { const p = [a[i], a[i + 1], a[i + 2], a[i + 3]]; f(p, x + (i / 4) % w, y + Math.floor(i / 4 / w)); a[i] = p[0]; a[i + 1] = p[1]; a[i + 2] = p[2]; a[i + 3] = p[3]; } this.c.putImageData(d, x, y); return this; }
  /** Snap every pixel to a palette (nearest), for a 4-bit look. */
  palette(cols) { const P = cols.map((c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255]); return this.each((p) => { let b = P[0], bd = 1e9; for (const q of P) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (d < bd) { bd = d; b = q; } } p[0] = b[0]; p[1] = b[1]; p[2] = b[2]; }); }
  clear() { this.c.clearRect(0, 0, this.w, this.h); return this; }
  text(s, x, y, c, px = 10, font = 'monospace', align = 'left', bold = true) { this.c.fillStyle = hex(c); this.c.font = `${bold ? 'bold ' : ''}${px}px ${font}`; this.c.textAlign = align; this.c.textBaseline = 'middle'; this.c.fillText(s, x, y); return this; }

  // ---- Hand-made looks: numbers in, few colours out, dithered like a 4-bit console texture. All of it wraps round the edges.
  /** Raw loop over the pixels: f(data, offset, x, y). */
  scan(f, x = 0, y = 0, w = this.w, h = this.h) { const d = this.c.getImageData(x, y, w, h), a = d.data; for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o += 4) f(a, o, x + i, y + j); this.c.putImageData(d, x, y); return this; }
  /**
   * Paint from light. f(x, y) 0..1 picks one of cols (dark first); neighbours mix in an ordered dither: 0 = hard steps, 1 = dots everywhere.
   * f may return null to leave a pixel alone. fine = 4x4 pattern instead of 2x2.
   */
  ramp(cols, f, { dither = .6, fine = false, x = 0, y = 0, w = this.w, h = this.h } = {}) {
    const n = cols.length - 1; return this.scan((a, o, i, j) => { const v = f(i, j); if (v === null || v === undefined) return; const t = Math.min(n, Math.max(0, v * n)), k = Math.floor(t); if (soft) { const p = cols[k], q = cols[Math.min(n, k + 1)], f = t - k; a[o] = (p >> 16) * (1 - f) + (q >> 16) * f; a[o + 1] = (p >> 8 & 255) * (1 - f) + (q >> 8 & 255) * f; a[o + 2] = (p & 255) * (1 - f) + (q & 255) * f; a[o + 3] = 255; return; } const c = cols[t - k - .5 > bayer(i, j, fine) * dither ? k + 1 : k]; a[o] = c >> 16; a[o + 1] = c >> 8 & 255; a[o + 2] = c & 255; a[o + 3] = 255; }, x, y, w, h);
  }
  /** Stain, shade or light over what is there: colour c by f(x, y) 0..1 in a few dithered steps. Multiplies like dirt; cover: true lies on top like dust. */
  glaze(c, f, { steps = 3, dither = .8, fine = false, cover = false, x = 0, y = 0, w = this.w, h = this.h } = {}) {
    const C = [c >> 16, c >> 8 & 255, c & 255]; return this.scan((a, o, i, j) => { const v = Math.min(1, f(i, j)); if (!(v > 0) || !a[o + 3]) return; const t = v * steps, k = Math.floor(t), s = soft ? v : (t - k - .5 > bayer(i, j, fine) * dither ? k + 1 : k) / steps; if (s) for (let q = 0; q < 3; q++) a[o + q] = cover ? a[o + q] + (C[q] - a[o + q]) * s : a[o + q] * (1 + (C[q] / 255 - 1) * s); }, x, y, w, h);
  }
  /** Seamless smooth noise as a function (x, y) => -1..1. sx, sy = blob size in pixels, oct = layers of finer detail. */
  cloud(sx = 16, sy = sx, oct = 1) {
    const { w, h } = this, S = Array.from({ length: oct }, (_, o) => { const gx = Math.max(1, Math.round(w / sx * 2 ** o)), gy = Math.max(1, Math.round(h / sy * 2 ** o)); return { gx, gy, a: .5 ** o, g: Float32Array.from({ length: gx * gy }, () => this.r() * 2 - 1) }; }), T = S.reduce((s, l) => s + l.a, 0) * .8, e = (t) => t * t * (3 - 2 * t), m = (a, n) => ((a % n) + n) % n;
    return (x, y) => { let n = 0; for (const { gx, gy, a, g } of S) { const u = x / w * gx, v = y / h * gy, i = Math.floor(u), j = Math.floor(v), p = e(u - i), q = e(v - j), i0 = m(i, gx), i1 = m(i + 1, gx), j0 = m(j, gy) * gx, j1 = m(j + 1, gy) * gx; n += a * ((g[j0 + i0] * (1 - p) + g[j0 + i1] * p) * (1 - q) + (g[j1 + i0] * (1 - p) + g[j1 + i1] * p) * q); } return Math.max(-1, Math.min(1, n / T)); };
  }
  /** Seamless crooked cells (stones, chips, scales) as a function (x, y) => { i: cell number, d: distance to its heart, e: distance to its border, x, y: offset from the heart }. */
  cells(sx = 16, sy = sx, jitter = .9) {
    const gx = Math.max(2, Math.round(this.w / sx)), gy = Math.max(2, Math.round(this.h / sy)), kx = this.w / gx, ky = this.h / gy, P = Array.from({ length: gx * gy }, () => [.5 + (this.r() - .5) * jitter, .5 + (this.r() - .5) * jitter]), m = (a, n) => ((a % n) + n) % n;
    const f = (x, y) => {
      const ci = Math.floor(x / kx), cj = Math.floor(y / ky), near = []; let A = null;
      for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) { const k = m(j, gy) * gx + m(i, gx), q = { i: k, x: x - (i + P[k][0]) * kx, y: y - (j + P[k][1]) * ky }; q.d = Math.hypot(q.x, q.y); near.push(q); if (!A || q.d < A.d) A = q; }
      let e = 1e9; for (const q of near) if (q !== A) { const dx = A.x - q.x, dy = A.y - q.y, l = Math.hypot(dx, dy); if (l > .01) e = Math.min(e, (q.d * q.d - A.d * A.d) / (2 * l)); } A.e = e; return A;
    }; f.count = gx * gy; return f;
  }
  /** Sheet of numbers to build dirt, wear or height on. m(x, y) reads; m.dot(x, y, r, v, squash), m.run(x, y, length, v), m.put(x, y, v) add (the larger value wins). Feed it to ramp or glaze. */
  mask() {
    const { w, h } = this, a = new Float32Array(w * h), at = (x, y) => ((Math.floor(y) % h + h) % h) * w + (Math.floor(x) % w + w) % w, m = (x, y) => a[at(x, y)];
    m.put = (x, y, v = 1) => { const i = at(x, y); if (v > a[i]) a[i] = v; return m; };
    m.dot = (cx, cy, r, v = 1, sy = 1) => { for (let y = -Math.ceil(r * sy); y <= r * sy; y++) for (let x = -Math.ceil(r); x <= r; x++) { const d = Math.hypot(x, y / sy) / r; if (d < 1) m.put(cx + x, cy + y, v * Math.min(1, (1 - d) * 1.6)); } return m; };
    m.run = (x, y, len, v = 1) => { for (let i = 0; i < len; i++) m.put(x, y + i, v * (1 - i / len)); return m; };
    return m;
  }
  /** Lit and shaded rim of a raised box; swap hi and lo for a sunken one. */
  bevel(x, y, w, h, hi, lo) { return this.rect(x, y, w, 1, hi).rect(x, y, 1, h, hi).rect(x, y + h - 1, w, 1, lo).rect(x + w - 1, y, 1, h, lo); }
  /** Pixel picture typed as text: sprite('.o. ooo .o.', { o: 0xff0000 }, x, y). Rows are split by spaces, characters without a colour are see-through. */
  sprite(rows, cols, x = 0, y = 0, flip = false) { rows.trim().split(/\s+/).forEach((r, j) => [...r].forEach((k, i) => { if (cols[k] !== undefined) this.px(x + (flip ? r.length - 1 - i : i), y + j, cols[k]); })); return this; }
  /** Slotted screw or nail head, 4 px across, with its little shadow. */
  screw(x, y, hi = 0xfaf4e6, mid = 0xb9b2bc, lo = 0x5a5068) { return this.sprite(this.r.chance(.5) ? '.hh.. hmlm. hlmms .mmss ..ss.' : '.hh.. hlmm. hmlms .mmss ..ss.', { h: hi, m: mid, l: lo, s: lo }, x, y); }
  /** Crack: len pixels towards angle a, lit on its lower lip. fork = chance per pixel to branch, wild = how much it wanders (.3 glass and tile, 1 plaster). */
  crack(x, y, len, a, dark, light = null, fork = .07, wild = 1) {
    const p = []; let b = 0; for (let i = 0; i < len; i++) { p.push([Math.floor(x), Math.floor(y)]); b = b * .8 + (this.r() - .5) * 1.5 * wild; x += Math.cos(a + b); y += Math.sin(a + b); if (len - i > 6 && this.r.chance(fork)) this.crack(x, y, (len - i) * .55, a + this.r.pick([-.8, .8]), dark, light, fork * .5, wild); }
    if (light !== null) for (const [i, j] of p) this.px(i, j + 1, light); for (const [i, j] of p) this.px(i, j, dark); return this;
  }
  /**
   * Wood grain as light: (x, y) => 0..1, running along x (up: true = along y). Seamless, flows round its knots. pitch = pixels between rings, wave = how much they wander.
   * Shift x and y per plank to get boards that all differ.
   */
  grain({ pitch = 6, wave = 5, knots = 2, up = false, size = 2.6 } = {}) {
    const W = up ? this.h : this.w, H = up ? this.w : this.h, n = Math.max(1, Math.round(H / pitch)), wr = (a, m) => ((a % m) + m * 1.5) % m - m / 2, [bend, fibre, fade] = up ? [this.cloud(22, 44), this.cloud(1.6, 14), this.cloud(26, 40)] : [this.cloud(44, 22), this.cloud(14, 1.6), this.cloud(40, 26)];
    const K = Array.from({ length: knots }, () => ({ u: this.r() * W, v: this.r() * H, r: size * this.r.range(.75, 1.3) })), amp = Array.from({ length: n }, () => this.r.range(.45, 1));
    return (x, y) => {
      const u = up ? y : x, v = up ? x : y; let t = v + bend(x, y) * wave;
      for (const k of K) { const a = wr(u - k.u, W), b = wr(v - k.v, H), q = Math.hypot(a / 1.7, b); if (q < k.r) return q < k.r * .45 ? .05 : q < k.r * .75 ? .42 : .16; t += (b < 0 ? 1 : -1) * k.r * 1.5 * Math.exp(-((a / k.r / 4) ** 2) - (b / k.r / 2.2) ** 2); }
      const p = t / H * n, i = Math.floor(p), f = p - i, s = amp[((i % n) + n) % n]; return .82 - s * (.62 * f ** 2.6) - .1 * s * Math.max(0, fade(x, y)) + fibre(x, y) * .12;
    };
  }
  /** Exact colour per pixel: f(x, y) returns 0xrrggbb, or null to leave the pixel alone. */
  plot(f, x = 0, y = 0, w = this.w, h = this.h) { return this.scan((a, o, i, j) => { const c = f(i, j); if (c === null || c === undefined) return; a[o] = c >> 16; a[o + 1] = c >> 8 & 255; a[o + 2] = c & 255; a[o + 3] = 255; }, x, y, w, h); }
  /** Light on a height map h(x, y), lamp top left: 0 = flat, up to +-1 on steep sides. Add it to a ramp value. */
  relief(h, k = 1) { return (x, y) => Math.max(-1, Math.min(1, (h(x + 1, y + 1) - h(x - 1, y - 1)) * k)); }
  /** See-through pixels remember colour c, so distant mip levels do not get black rims. Call last on cut-out textures. */
  bleed(c) { return this.scan((a, o) => { if (a[o + 3] < 5) { a[o] = c >> 16; a[o + 1] = c >> 8 & 255; a[o + 2] = c & 255; a[o + 3] = 4; } }); }
}
paint('white', 8, (P) => P.fill(0xffffff));
paint('missing', 16, (P) => { P.fill(0xff00ff); P.rect(0, 0, 8, 8, 0x000000); P.rect(8, 8, 8, 8, 0x000000); });
