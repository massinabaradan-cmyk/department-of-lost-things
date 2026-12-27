// Clay for the clerks: smooth closed shapes made of rings, and the head, which is modelled as a solid (ellipsoids melted together, eye sockets
// pressed in with two thumbs) and then covered with rings that start at the lips, the way faces are built. Everything is worked out once.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
export const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Triangles and seams of a tube of R rings with S sides; each ring has S + 1 points, the last one on top of the first. */
export function tubeMesh(R, S, flip = false) {
  const idx = [], weld = [], w = S + 1; for (let j = 0; j < R; j++) { weld.push([j * w, j * w + S]); if (j < R - 1) for (let i = 0; i < S; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); } } return { idx, weld };
}
/** Rounded solid straight into a Geo: P(j, i) gives point i of ring j. uv = rectangle of the sheet, or a function (j, i) => [u, v]. Turns itself the right way out. */
export function solid(g, R, S, P, { tex = 'white', uv = [0, 0, 1, 1], shade = null, color = 0xffffff }) {
  const pts = [], n = new Float32Array(R * (S + 1) * 3), w = S + 1, c = [0, 0, 0]; for (let j = 0; j < R; j++) for (let i = 0; i <= S; i++) { const p = P(j, i % S); pts.push(p); for (let k = 0; k < 3; k++) c[k] += p[k] / (R * w); }
  let { idx, weld } = tubeMesh(R, S), vol = 0; const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  for (let q = 0; q < idx.length; q += 3) { const [a, b, d] = [pts[idx[q]], pts[idx[q + 1]], pts[idx[q + 2]]], m = cross(sub(b, a), sub(d, a)), e = sub(a, c); vol += m[0] * e[0] + m[1] * e[1] + m[2] * e[2]; for (const t of [0, 1, 2]) for (let k = 0; k < 3; k++) n[idx[q + t] * 3 + k] += m[k]; }
  if (vol < 0) { idx = tubeMesh(R, S, true).idx; for (let k = 0; k < n.length; k++) n[k] = -n[k]; } for (const [a, b] of weld) for (let k = 0; k < 3; k++) n[a * 3 + k] = n[b * 3 + k] = n[a * 3 + k] + n[b * 3 + k];
  // ends that close in one point share one direction
  for (const j of [0, R - 1]) { const a = pts[j * w], b = pts[j * w + (S >> 1)]; if (Math.hypot(...sub(a, b)) < 1e-5) { const m = [0, 0, 0]; for (let i = 0; i < S; i++) for (let k = 0; k < 3; k++) m[k] += n[(j * w + i) * 3 + k]; for (let i = 0; i <= S; i++) for (let k = 0; k < 3; k++) n[(j * w + i) * 3 + k] = m[k]; } }
  const e = g.m?.elements; if (e) { for (const p of pts) { const [x, y, z] = p; for (let k = 0; k < 3; k++) p[k] = e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k]; } for (let q = 0; q < n.length; q += 3) { const x = n[q], y = n[q + 1], z = n[q + 2]; for (let k = 0; k < 3; k++) n[q + k] = e[k] * x + e[4 + k] * y + e[8 + k] * z; } }   // where g.at() has put us
  const K = g.bucket(tex), b = K.p.length / 3; for (let j = 0; j < R; j++) for (let i = 0; i <= S; i++) { const q = j * w + i, l = Math.hypot(n[q * 3], n[q * 3 + 1], n[q * 3 + 2]) || 1, s = shade ? shade(j, i) : 1; K.p.push(...pts[q]); K.n.push(n[q * 3] / l, n[q * 3 + 1] / l, n[q * 3 + 2] / l); K.c.push(s * (color >> 16) / 255, s * (color >> 8 & 255) / 255, s * (color & 255) / 255); K.u.push(...(typeof uv === 'function' ? uv(j, i) : [lerp(uv[0], uv[2], i / S), lerp(uv[1], uv[3], j / (R - 1))])); }
  for (const i of idx) K.i.push(b + i); return g;
}
/** Pebble: half sizes a, b, c round `at`; e < 1 makes it squarer. Rings run along z from the front (-Z). */
export const pebble = (g, [a, b, c], at, o, { R = 6, S = 8, e = 1, bend = null } = {}) => solid(g, R, S, (j, i) => { const t = j / (R - 1) * Math.PI, f = (i + .5) / S * TAU, sq = (x) => Math.sign(x) * Math.abs(x) ** e, r = Math.max(0, Math.sin(t)) ** e, p = [sq(Math.cos(f)) * r * a, sq(Math.sin(f)) * r * b, -sq(Math.cos(t)) * c]; if (bend) bend(p); return [p[0] + at[0], p[1] + at[1], p[2] + at[2]]; }, o);
/** Sausage along -Z from z = 0: rings [distance, radius]. */
export const sausage = (g, rings, o, S = 6, flat = 1) => solid(g, rings.length, S, (j, i) => { const f = (i + .5) / S * TAU, [z, r] = rings[j]; return [Math.cos(f) * r, Math.sin(f) * r * flat, -z]; }, o);
/** Lock of hair: leaves the head straight and bends over to its tip. */
export function lock(g, at, tip, w, o, S = 6) {
  const d = [0, 1, 2].map((k) => tip[k] - at[k]), up = Math.hypot(...d), mid = [at[0] + d[0] * .25, at[1] + Math.max(d[1], up * .55) * .7, at[2] + d[2] * .25], R = 6, Q = (t) => [0, 1, 2].map((k) => at[k] * (1 - t) ** 2 + mid[k] * 2 * t * (1 - t) + tip[k] * t * t);
  solid(g, R, S, (j, i) => { const t = j / (R - 1), p = Q(t), q = Q(Math.min(1, t + .05)), b = Q(Math.max(0, t - .05)), D = q.map((x, k) => x - b[k]), l = Math.hypot(...D), [x, y, z] = D.map((v) => v / l), s = Math.abs(x) < .9 ? [0, z, -y] : [-z, 0, x], m = Math.hypot(...s), a = s.map((v) => v / m), c = [y * a[2] - z * a[1], z * a[0] - x * a[2], x * a[1] - y * a[0]], f = i / S * TAU, r = w * (1 - t) ** .75 * (1 + t * .5); return p.map((v, k) => v + (a[k] * Math.cos(f) + c[k] * Math.sin(f)) * r); }, o);
}

// ------------------------------------------------------------ the head, front = -Z, metres from its middle
export const EYE = { x: .07, y: .022, z: -.112, r: .052 };
const ell = (x, y, z, cx, cy, cz, a, b, c) => { const X = (x - cx) / a, Y = (y - cy) / b, Z = (z - cz) / c, k = Math.hypot(X, Y, Z), m = Math.hypot(X / a, Y / b, Z / c); return m < 1e-6 ? -Math.min(a, b, c) : k * (k - 1) / m; };
const join = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k / 4; }, press = (a, b, k) => -join(-a, b, k);
/** How far a point is from the surface of the head: below 0 is inside. */
export function headField(x, y, z) {
  x = Math.abs(x); let d = ell(x, y, z, 0, .028, .012, .17, .128, .158); d = join(d, ell(x, y, z, 0, -.05, -.012, .138, .098, .132), .06); d = join(d, ell(x, y, z, .125, -.07, -.005, .05, .062, .062), .05);
  d = join(d, ell(x, y, z, .066, .092, -.112, .078, .024, .036), .035); d = press(d, ell(x, y, z, EYE.x, EYE.y - .002, EYE.z - .046, .06, .054, .05), .034);
  d = join(d, ell(x, y, z, 0, -.082, -.118, .098, .06, .098), .045); d = join(d, ell(x, y, z, 0, -.038, -.188, .034, .02, .026), .03); return press(d, ell(x, y, z, .015, -.041, -.222, .009, .007, .012), .012);
}
const O = [0, -.035, -.02], POLE = (() => { const d = [0, -.088 - O[1], -.215 - O[2]], l = Math.hypot(...d); return d.map((v) => v / l); })();
/** Angles from the mouth (a to the wearer's right, b up) to a point of the skin. */
export function onHead(a, b) {
  const r = Math.hypot(a, b), s = r < 1e-6 ? 0 : Math.sin(r) / r, c = Math.cos(r), up = [0, -POLE[2], POLE[1]], d = [a * s, POLE[1] * c + up[1] * b * s, POLE[2] * c + up[2] * b * s]; let lo = 0, hi = .02; const f = (t) => headField(O[0] + d[0] * t, O[1] + d[1] * t, O[2] + d[2] * t);
  while (f(hi) < 0 && hi < .5) { lo = hi; hi += .012; } for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; } return [O[0] + d[0] * lo, O[1] + d[1] * lo, O[2] + d[2] * lo];
}
/** 0 in a crease, 1 in the open: how much sky the skin sees. */
export function sky(p) { const e = .004, [x, y, z] = p, n = [headField(x + e, y, z) - headField(x - e, y, z), headField(x, y + e, z) - headField(x, y - e, z), headField(x, y, z + e) - headField(x, y, z - e)], l = Math.hypot(...n) || 1; let k = 0; for (const s of [.015, .035, .07]) k += clamp(headField(x + n[0] / l * s, y + n[1] / l * s, z + n[2] / l * s) / s, 0, 1) / 3; return k; }
/** Rings round the mouth: [half width, half height] in radians; the first is the line between the lips. */
export const MOUTH = { w: .4, S: 28 };
const RINGS = [[.4, .012], [.44, .06], [.5, .15], [.57, .27], [.66, .41], [.78, .56], [.91, .72], [1.05, .88], [1.19, 1.05], [1.34, 1.23], [1.52, 1.43], [1.76, 1.7], [2.05, 2.02], [2.4, 2.38], [2.78, 2.77], [3.1415, 3.1415]];
export const HEAD = (() => {
  const S = MOUTH.S, R = RINGS.length, w = S + 1, P = new Float32Array(R * w * 3), A = new Float32Array(R * w * 2), cols = new Float32Array(R * w * 3), jaw = new Float32Array(R * w), lip = new Float32Array(R * w);
  for (let j = 0; j < R; j++) for (let i = 0; i <= S; i++) {
    const f = (i % S) / S * TAU, [a, b] = RINGS[j], x = Math.cos(f) * a, y = Math.sin(f) * b, q = j * w + i, p = onHead(x, y); if (!j) for (let k = 0; k < 3; k++) p[k] += (O[k] - p[k]) * .05;
    P.set(p, q * 3); A[q * 2] = x; A[q * 2 + 1] = y; const l = .5 + .5 * sky(p); cols[q * 3] = l * l; cols[q * 3 + 1] = cols[q * 3 + 2] = Math.pow(l, 2.2); const s = .2 + a * .5, r = Math.hypot(x, y); jaw[q] = ease(-s, s, -Math.sin(f)) * (1 - ease(.75, 1.5, r)); lip[q] = 1 - ease(.0, .6, Math.max(0, r - Math.hypot(Math.cos(f) * MOUTH.w, 0)));
  }
  return { S, R, w, P, A, cols, jaw, lip, ...tubeMesh(R, S) };
})();
/** Where the skin over the eyes is at height y: brows sit on it. */
const FRONT = Array.from({ length: 31 }, (_, i) => { const y = -.15 + i * .01; let z = -.3; while (z < 0 && headField(.078, y, z) > 0) z += .002; return z; });
export const front = (y) => { const t = clamp((y + .15) / .01, 0, 29.99), i = Math.floor(t); return lerp(FRONT[i], FRONT[i + 1], t - i); };
