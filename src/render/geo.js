// Low-poly modelling kit. Used by levels, items, creatures and the player alike.
//   const g = new Geo();
//   g.box({ size: [1, .5, .3], at: [0, 1, 0], rot: [0, .2, 0], tex: 'wood', color: 0xffddaa });
//   const object3D = g.build();              // Group, one mesh per texture/material
import * as THREE from 'three';
import { mat, rgb } from './psx.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Geo {
  constructor() { this.b = new Map(); this.stack = [new THREE.Matrix4()]; this.uvScale = 1; }
  get m() { return this.stack[this.stack.length - 1]; }
  /** push a transform for everything drawn inside fn */
  at(pos = [0, 0, 0], rot = [0, 0, 0], fn, scale = [1, 1, 1]) { const s = typeof scale === 'number' ? [scale, scale, scale] : scale; this.stack.push(this.m.clone().multiply(new THREE.Matrix4().compose(V(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ')), V(...s)))); fn(this); this.stack.pop(); return this; }
  bucket(tex, mo) { const k = tex + '|' + (mo ? JSON.stringify(mo) : ''); if (!this.b.has(k)) this.b.set(k, { tex, mo, p: [], n: [], u: [], c: [], i: [] }); return this.b.get(k); }
  /**
   * One quad, corners a,b,c,d counter-clockwise seen from the front. Subdivided to at most `tess` metres per edge
   * (affine warping and vertex light need the extra corners).
   */
  quad(a, b, c, d, o = {}) {
    const { tex = 'white', color = 0xffffff, uv = null, uvm = 1, tess = 0, mat: mo, colors = null, normal = null } = o;
    const [A, B, C, D] = [a, b, c, d].map((p) => (p.isVector3 ? p.clone() : V(...p)).applyMatrix4(this.m));
    const lu = Math.max(A.distanceTo(B), D.distanceTo(C)), lv = Math.max(A.distanceTo(D), B.distanceTo(C));
    const nu = tess ? Math.min(40, Math.max(1, Math.ceil(lu / tess))) : 1, nv = tess ? Math.min(40, Math.max(1, Math.ceil(lv / tess))) : 1;
    let N = normal ? V(...normal).transformDirection(this.m) : B.clone().sub(A).cross(D.clone().sub(A));
    if (N.lengthSq() < 1e-12) N = C.clone().sub(B).cross(A.clone().sub(B)); N.normalize();
    const uvs = uv ?? [0, 0, lu / uvm, lv / uvm];          // [u0,v0,u1,v1] or metres / uvm
    const K = this.bucket(tex, mo), base = K.p.length / 3, col = rgb(color), P = V(0, 0, 0), Q = V(0, 0, 0);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const s = i / nu, t = j / nv; P.lerpVectors(A, B, s); Q.lerpVectors(D, C, s); P.lerp(Q, t);
      K.p.push(P.x, P.y, P.z); K.n.push(N.x, N.y, N.z); K.u.push(uvs[0] + (uvs[2] - uvs[0]) * s, uvs[1] + (uvs[3] - uvs[1]) * t);
      if (colors) { const cs = colors.map(rgb), f = (k) => (cs[0][k] * (1 - s) + cs[1][k] * s) * (1 - t) + (cs[3][k] * (1 - s) + cs[2][k] * s) * t; K.c.push(f(0), f(1), f(2)); } else K.c.push(...col);
    }
    const flip = this.m.determinant() < 0, w = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = base + j * w + i; flip ? K.i.push(q, q + w + 1, q + 1, q, q + w, q + w + 1) : (i + j) % 2 ? K.i.push(q, q + 1, q + w, q + 1, q + w + 1, q + w) : K.i.push(q, q + 1, q + w + 1, q, q + w + 1, q + w); }
    return this;
  }
  tri(a, b, c, o = {}) {
    const { tex = 'white', color = 0xffffff, uv = [0, 0, 1, 0, .5, 1], mat: mo } = o; const K = this.bucket(tex, mo), base = K.p.length / 3;
    const [A, B, C] = [a, b, c].map((p) => (p.isVector3 ? p.clone() : V(...p)).applyMatrix4(this.m)), N = B.clone().sub(A).cross(C.clone().sub(A)).normalize(), col = rgb(color);
    for (const p of [A, B, C]) { K.p.push(p.x, p.y, p.z); K.n.push(N.x, N.y, N.z); K.c.push(...col); } K.u.push(...uv);
    this.m.determinant() < 0 ? K.i.push(base, base + 2, base + 1) : K.i.push(base, base + 1, base + 2); return this;
  }
  /**
   * Box. size [w,h,d], at = centre (or base:true for bottom centre). taper [x,z] scales the top face.
   * faces: which to draw, any of 'n s e w t b' (n = -z, s = +z). ft: per-face overrides { s: { tex, color, uv } }.
   * uv: 'fit' stretches one texture per face, otherwise metres / uvm.
   */
  box(o) {
    const { size: [w, h, d], at = [0, 0, 0], rot = [0, 0, 0], base = false, taper = [1, 1], faces = 'nsewtb', ft = {}, shear = [0, 0] } = o;
    const x = w / 2, z = d / 2, y0 = base ? 0 : -h / 2, y1 = y0 + h, X = x * taper[0], Z = z * taper[1], [sx, sz] = shear;
    const q = (f, a, b, c, e) => { if (faces.includes(f)) { const k = { ...o, ...(ft[f] ?? {}) }; this.quad(a, b, c, e, { ...k, uv: k.uv === 'fit' ? [0, 0, 1, 1] : Array.isArray(k.uv) ? k.uv : null }); } };
    return this.at(at, rot, () => {
      q('s', [-x, y0, z], [x, y0, z], [X + sx, y1, Z + sz], [-X + sx, y1, Z + sz]); q('n', [x, y0, -z], [-x, y0, -z], [-X + sx, y1, -Z + sz], [X + sx, y1, -Z + sz]);
      q('e', [x, y0, z], [x, y0, -z], [X + sx, y1, -Z + sz], [X + sx, y1, Z + sz]); q('w', [-x, y0, -z], [-x, y0, z], [-X + sx, y1, Z + sz], [-X + sx, y1, -Z + sz]);
      q('t', [-X + sx, y1, Z + sz], [X + sx, y1, Z + sz], [X + sx, y1, -Z + sz], [-X + sx, y1, -Z + sz]); q('b', [-x, y0, -z], [x, y0, -z], [x, y0, z], [-x, y0, z]);
    });
  }
  /** Runs fn, then lets the faces it made share their normals where they meet at less than about 50 degrees. */
  round(on, fn, edge = .62) {
    if (!on) return fn(); const from = new Map([...this.b].map(([k, b]) => [k, b.p.length])), out = fn();
    for (const [k, b] of this.b) { const at = new Map(), N = b.n, a = from.get(k) ?? 0, was = N.slice(a); for (let i = a; i < b.p.length; i += 3) { const q = `${Math.round(b.p[i] * 2e3)},${Math.round(b.p[i + 1] * 2e3)},${Math.round(b.p[i + 2] * 2e3)}`; at.has(q) ? at.get(q).push(i) : at.set(q, [i]); }
      for (const l of at.values()) if (l.length > 1) for (const i of l) { const x = was[i - a], y = was[i - a + 1], z = was[i - a + 2]; let X = 0, Y = 0, Z = 0; for (const j of l) { const u = was[j - a], v = was[j - a + 1], w = was[j - a + 2]; if (u * x + v * y + w * z > edge) { X += u; Y += v; Z += w; } } const n = Math.hypot(X, Y, Z) || 1; N[i] = X / n; N[i + 1] = Y / n; N[i + 2] = Z / n; } }
    return out;
  }
  /** Surface of revolution round Y. profile [[radius, y], ...] bottom to top. seg 5-10. squash scales z. */
  lathe(o) {
    const { profile, at = [0, 0, 0], rot = [0, 0, 0], squash = 1, caps = true, wrap = 1, phase = 0, smooth = true } = o, fat = profile.reduce((m, p) => Math.max(m, p[0]), 0) * (this.zoom ?? 1), given = o.seg ?? 6, seg = given < 6 ? given : fat > .6 ? Math.max(given, 24) : fat > .16 ? Math.max(given, 16) : fat > .05 ? Math.max(given, 10) : given;
    return this.at(at, rot, () => this.round(smooth, () => {
      const P = (r, y, i) => { const a = (i + phase) / seg * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r * squash]; };
      const y0 = profile[0][1], H = (profile[profile.length - 1][1] - y0) || 1;
      for (let j = 0; j < profile.length - 1; j++) for (let i = 0; i < seg; i++) {
        const [r0, a] = profile[j], [r1, b] = profile[j + 1], uv = o.uv && Array.isArray(o.uv) ? o.uv : [0, 0, wrap, 1];
        const u0 = uv[0] + (uv[2] - uv[0]) * i / seg, u1 = uv[0] + (uv[2] - uv[0]) * (i + 1) / seg, v0 = uv[1] + (uv[3] - uv[1]) * (a - y0) / H, v1 = uv[1] + (uv[3] - uv[1]) * (b - y0) / H;
        if (r0 < 1e-4 && r1 < 1e-4) continue;
        if (r0 < 1e-4) this.tri(P(0, a, i), P(r1, b, i + 1), P(r1, b, i), { ...o, uv: [u0, v0, u1, v1, u0, v1] });
        else if (r1 < 1e-4) this.tri(P(r0, a, i), P(r0, a, i + 1), P(0, b, i), { ...o, uv: [u0, v0, u1, v0, u0, v1] });
        else this.quad(P(r0, a, i), P(r0, a, i + 1), P(r1, b, i + 1), P(r1, b, i), { ...o, uv: [u0, v0, u1, v1] });
      }
      if (caps) for (const [k, up] of [[0, false], [profile.length - 1, true]]) { const [r, y] = profile[k]; if (r > 1e-3) for (let i = 0; i < seg; i++) { const a = P(r, y, i), b = P(r, y, i + 1), uvp = (p) => [p[0] / r / 2 + .5, p[2] / r / 2 + .5]; const co = { ...o, ...(o.cap ?? {}) }; up ? this.tri([0, y, 0], a, b, { ...co, uv: [.5, .5, ...uvp(a), ...uvp(b)] }) : this.tri([0, y, 0], b, a, { ...co, uv: [.5, .5, ...uvp(b), ...uvp(a)] }); } }
    }, o.crease));
  }
  cyl(o) { const { r = .5, r2 = r, h = 1, base = false } = o, y = base ? 0 : -h / 2; return this.lathe({ ...o, profile: [[r, y], [r2, y + h]] }); }
  ball(o) { const { r = .5, sy = 1 } = o, rings = r > .16 ? Math.max(o.rings ?? 4, 9) : o.rings ?? 4, p = []; for (let i = 0; i <= rings; i++) { const a = -Math.PI / 2 + Math.PI * i / rings; p.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r * sy]); } p[0][0] = p[rings][0] = 0; return this.lathe({ seg: 6, ...o, profile: p }); }
  /** Tube along points. r number or fn(t). */
  tube(o) {
    const { path, r = .05, seg = 5 } = o, pts = path.map((p) => V(...p)), R = (t) => typeof r === 'function' ? r(t) : r; const rings = [];
    let up = V(0, 1, 0);
    pts.forEach((p, i) => { const d = (pts[i + 1] ?? p).clone().sub(pts[i - 1] ?? p).normalize(); if (Math.abs(d.dot(up)) > .95) up = V(1, 0, 0); const s = d.clone().cross(up).normalize(), t = s.clone().cross(d).normalize(); up = t; const rr = R(i / (pts.length - 1)); rings.push(Array.from({ length: seg }, (_, k) => { const a = k / seg * Math.PI * 2; return p.clone().addScaledVector(s, Math.cos(a) * rr).addScaledVector(t, Math.sin(a) * rr); })); });
    let len = 0;
    this.round(o.smooth ?? true, () => { for (let i = 0; i < rings.length - 1; i++) { const l = pts[i].distanceTo(pts[i + 1]); for (let k = 0; k < seg; k++) { const n = (k + 1) % seg; this.quad(rings[i][n], rings[i][k], rings[i + 1][k], rings[i + 1][n], { ...o, uv: [(k + 1) / seg, len, k / seg, len + l] }); } len += l; } });
    return this;
  }
  /** add an existing BufferGeometry-like bucket set, baking nothing */
  tris() { let n = 0; for (const k of this.b.values()) n += k.i.length / 3; return n; }
  build(matOpts = {}) {
    const g = new THREE.Group();
    for (const K of this.b.values()) { const m = new THREE.Mesh(Geo.toBuffer(K), mat(K.tex, { ...matOpts, ...(K.mo ?? {}) })); g.add(m); }
    return g;
  }
  static toBuffer(K) {
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(K.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(K.n, 3));
    b.setAttribute('uv', new THREE.Float32BufferAttribute(K.u, 2)); b.setAttribute('color', new THREE.Float32BufferAttribute(K.c, 3)); b.setIndex(K.i); b.computeBoundingSphere(); return b;
  }
}
