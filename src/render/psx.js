// The look. One shader family, all lighting in gamma space. Two ways to wear it (setting `look`):
//   real    soft textures with plaster grain and stains laid over them in metres, muted colours, lamps that shine on the floor
//   pixels  the old console: vertices snap to a coarse grid, textures swim (affine), colour is cut to 23 levels
// Light is per vertex in both. No post-processing, so it is cheap in a headset.
import * as THREE from 'three';
import { CFG } from '../core/config.js';
import { tex } from './textures.js';

const NL = CFG.render.maxLights, NS = CFG.render.maxSpots;
const vec4s = (n) => Array.from({ length: n }, () => new THREE.Vector4());
const vec3s = (n) => Array.from({ length: n }, () => new THREE.Vector3());

export const U = {
  uTime: { value: 0 },
  uSnap: { value: new THREE.Vector2(256, 192) },
  uAffine: { value: CFG.render.affine },
  uFogCol: { value: new THREE.Vector3(0.5, 0.5, 0.5) },
  uFog: { value: new THREE.Vector2(6, 40) },
  uAmbient: { value: new THREE.Vector3(0.5, 0.5, 0.5) },
  uSunDir: { value: new THREE.Vector3(0.3, 1, 0.2).normalize() },
  uSunCol: { value: new THREE.Vector3(0, 0, 0) },
  uLP: { value: vec4s(NL) }, uLC: { value: vec3s(NL) },   // lights near the camera, for moving things
  uDP: { value: vec4s(NL) }, uDC: { value: vec3s(NL) },   // only lights that change, for baked geometry
  uSP: { value: vec4s(NS) }, uSD: { value: vec4s(NS) }, uSC: { value: vec3s(NS) },
  uDither: { value: 1 }, uSteps: { value: 60 }, uReal: { value: 1 }, uGrain: { value: null },
};

/** Dirt for everything that is built: fine grain, scratches and trowel marks, big damp stains, in one tiling picture. */
function grain() {
  const n = 256, d = new Uint8Array(n * n * 4), oct = (k) => { const g = Float32Array.from({ length: k * k }, () => Math.random()), e = (t) => t * t * (3 - 2 * t); return (x, y) => { const u = x / n * k, v = y / n * k, i = Math.floor(u), j = Math.floor(v), a = e(u - i), b = e(v - j), q = (p, r) => g[(r % k) * k + (p % k)]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
  const F = [oct(128), oct(64), oct(32)], M = [oct(6), oct(13), oct(29), oct(61)], B = [oct(3), oct(7), oct(15), oct(37)];
  for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) {
    const f = Math.random() * .4 + F[0](x, y) * .3 + F[1](x, y) * .2 + F[2](x, y) * .1, w = Math.abs(M[1](x, y) - .5) * 2, crack = Math.abs(M[0](x, y) + M[2](x, y) * .3 - .65) < .008 ? .35 : 0, pit = M[3](x, y) > .93 ? .3 : 0, m = M[0](x, y) * .3 + w * .3 + M[2](x, y) * .25 + M[3](x, y) * .15 - crack - pit, b = B[0](x, y) * .5 + B[1](x, y) * .28 + B[2](x, y) * .14 + B[3](x, y) * .08;
    d[o] = 255 * f; d[o + 1] = 255 * Math.min(1, Math.max(0, .5 + (m - .47) * 1.5)); d[o + 2] = 255 * Math.min(1, Math.max(0, .5 + (b - .5) * 2)); d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
U.uGrain.value = grain();

const VERT = /* glsl */`
  attribute vec3 color;
  #ifdef BAKED
  attribute vec3 tint;
  #endif
  uniform float uTime, uAffine, uSway, uSkin; uniform vec2 uSnap, uFog, uScroll;
  uniform vec3 uAmbient, uSunDir, uSunCol;
  uniform vec4 uP[${NL}]; uniform vec3 uC[${NL}];
  varying vec3 vCol; varying vec3 vUVW; varying vec2 vUV; varying float vFog; varying vec3 vW; varying vec3 vN; varying vec3 vTint;
  void main() {
    vec3 p = position;
    #ifdef USE_INSTANCING
      vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
      vec3 n = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    #else
      vec4 w = modelMatrix * vec4(p, 1.0);
      vec3 n = normalize(mat3(modelMatrix) * normal);
    #endif
    if (uSway > 0.0) { float k = uSway * uv.y; w.x += sin(uTime * 1.3 + w.x * .7 + w.z) * k; w.z += cos(uTime * 1.1 + w.z * .6) * k * .7; }
    vec4 v = viewMatrix * w;
    vec4 c = projectionMatrix * v;
    if (uSnap.x > 0.5 && c.w > 0.05) { vec2 g = uSnap; c.xy = floor(c.xy / c.w * g + 0.5) / g * c.w; }
    gl_Position = c;
    vec3 L = vec3(0.0);
    #ifdef LIT_FULL
    #endif
    #ifdef BAKED
    for (int i = 0; i < ${NL}; i++) {
      float r = uP[i].w; if (r <= 0.0) continue;
      vec3 d = uP[i].xyz - w.xyz; float l = length(d); if (l > r) continue;
      float a = 1.0 - l / r; L += uC[i] * a * a * (0.35 + 0.65 * max(dot(n, d / max(l, .001)), 0.0));
    }
    #endif
    #ifdef LIT_FULL
      vTint = color; vCol = color;
    #elif defined(BAKED)
      vTint = tint; vCol = color + tint * L;
    #else
      vTint = color; vCol = color;
    #endif
    vec2 t = uv + uScroll * uTime;
    vUV = t; float aw = max(c.w, 0.05); vUVW = vec3(t * aw, aw);
    vFog = smoothstep(uFog.x, uFog.y, length(v.xyz));
    vW = w.xyz; vN = n;
  }`;
const FRAG = /* glsl */`
  precision highp float;
  uniform sampler2D map; uniform float uAffine, uAlpha, uCut, uDither, uGlow, uFogAmt; uniform vec3 uFogCol, uTint;
  uniform float uSteps, uReal, uSat, uCutS; uniform sampler2D uGrain;
  uniform vec4 uSP[${NS}], uSD[${NS}]; uniform vec3 uSC[${NS}];
  #ifdef BAKED
  uniform vec4 uLP[${NL}]; uniform vec3 uLC[${NL}];
  #endif
  #ifdef LIT_FULL
  uniform vec4 uP[${NL}]; uniform vec3 uC[${NL}], uAmbient, uSunDir, uSunCol; uniform float uGloss;
  #endif
  varying vec3 vCol; varying vec3 vUVW; varying vec2 vUV; varying float vFog; varying vec3 vW; varying vec3 vN; varying vec3 vTint;
  float bayer(vec2 p) { ivec2 i = ivec2(mod(p, 4.0)); int x = i.x ^ i.y; return float(((x & 1) << 3) | ((i.y & 1) << 2) | ((x & 2)) | ((i.y & 2) >> 1)) / 16.0 - 0.47; }
  void main() {
    vec2 t = mix(vUV, vUVW.xy / vUVW.z, uAffine);
    vec4 T = texture2D(map, t);
    if (T.a < (uReal > .5 ? uCutS : uCut)) discard;
    vec3 L = vCol;
    #ifdef LIT_FULL
    // things that move are lit per pixel: wrapped lamps, light from above, a little edge light and a soft shine, so round things look round
    vec3 N = normalize(vN), E = normalize(cameraPosition - vW), sh = vec3(0.0); if (dot(N, E) < 0.0) N = -N;
    float rim = pow(1.0 - max(dot(N, E), 0.0), 3.0);
    vec3 Lg = uAmbient * (0.8 + 0.28 * N.y) + uSunCol * max(dot(N, uSunDir), 0.0);
    for (int i = 0; i < ${NL}; i++) {
      float r = uP[i].w; if (r <= 0.0) continue;
      vec3 d = uP[i].xyz - vW; float l = length(d); if (l > r) continue; d /= max(l, .001);
      float a = 1.0 - l / r; a *= a; float k = dot(N, d);
      Lg += uC[i] * a * (0.22 + 0.78 * smoothstep(-.35, 1.0, k));
      sh += uC[i] * a * (pow(max(dot(N, normalize(d + E)), 0.0), 26.0) * uGloss + rim * .22 * smoothstep(-.4, .6, k));
    }
    L = vTint * Lg;
    #endif
    #ifndef UNLIT
    for (int i = 0; i < ${NS}; i++) {
      if (uSP[i].w <= 0.0) continue;
      vec3 d = vW - uSP[i].xyz; float l = length(d); if (l > uSP[i].w) continue; d /= max(l, .001);
      float cone = smoothstep(uSD[i].w, uSD[i].w + .09, dot(d, uSD[i].xyz));
      // stepped rings instead of a clean falloff, like a cheap torch
      if (uReal < .5) cone = floor(cone * 4.0 + .5) / 4.0; else cone *= .75 + .25 * smoothstep(uSD[i].w, 1.0, dot(d, uSD[i].xyz));
      float a = 1.0 - l / uSP[i].w; L += vTint * uSC[i] * cone * a * (0.3 + 0.7 * max(dot(vN, -d), 0.0));
    }
    #endif
    vec3 c = T.rgb * uTint * mix(L, vTint, uGlow);
    #ifdef LIT_FULL
    c += sh * (1.0 - uGlow) * (.35 + .65 * T.rgb);
    #endif
    if (uReal > .5) {
      #ifdef BAKED
      vec3 an = abs(vN); vec2 q = an.y > .6 ? vW.xz : an.x > an.z ? vW.zy : vW.xy;
      float big = texture2D(uGrain, q * .13).b - .5, mid = texture2D(uGrain, q * .55 + .3).g - .5, fine = texture2D(uGrain, q * 1.9).r - .5;
      c *= mix(1.0 + big * .2 + mid * .1 + fine * .05, 1.0, uGlow);
      if (vN.y > .9 && uGlow < .5) {   // lamps lie on the floor as a soft shine, broken up by the dirt
        vec3 e = normalize(cameraPosition - vW), S = vec3(0.0);
        for (int i = 0; i < ${NL}; i++) { float r = uLP[i].w; if (r <= 0.0) continue; vec3 d = uLP[i].xyz - vW; float l = length(d); if (l > r) continue; float a = 1.0 - l / r; S += uLC[i] * a * pow(max(dot(vN, normalize(d / l + e)), 0.0), 34.0); }
        c += S * (.5 + mid + big) * .3 * min(1.0, dot(vCol, vec3(.8)));
      }
      #endif
      c = mix(c, .55 + .42 * (1.0 - exp(-(c - .55) / .42)), step(.55, c) * (1.0 - uGlow));   // bright things roll off instead of burning out
      float g = dot(c, vec3(.3, .59, .11)); c = mix(vec3(g), c, uSat); c = mix(c, c * c * (3.0 - 2.0 * c), .16);
    }
    c = mix(c, uFogCol, vFog * uFogAmt);
    c = floor(clamp(c, 0.0, 1.0) * uSteps + 0.5 + bayer(gl_FragCoord.xy) * uDither) / uSteps;
    gl_FragColor = vec4(c, T.a * uAlpha);
  }`;

const cache = new Map();
/**
 * mat(textureName | THREE.Texture, opts) -> shared material.
 * opts: baked (level geometry), unlit, glow 0..1 (ignores light, still fogged), cut (alpha test), alpha (<1 = blended),
 *       add (additive), double (both sides), sway (metres, foliage and cloth, scaled by uv.y), scroll [u,v], tint 0xrrggbb, fog 0..1, unique
 */
export function mat(t = 'white', o = {}) {
  const key = typeof t === 'string' && !o.unique ? t + JSON.stringify(o) : null;
  if (key && cache.has(key)) return cache.get(key);
  const c = new THREE.Color(o.tint ?? 0xffffff); const s = c.clone().convertLinearToSRGB();
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    defines: o.unlit ? { UNLIT: 1 } : o.baked ? { BAKED: 1 } : { LIT_FULL: 1 },
    uniforms: {
      ...U, uP: o.baked ? U.uDP : U.uLP, uC: o.baked ? U.uDC : U.uLC,
      map: { value: typeof t === 'string' ? tex(t) : t },
      uAlpha: { value: o.alpha ?? 1 }, uCut: { value: o.cut ?? 0.02 }, uCutS: { value: (o.alpha ?? 1) < 1 || o.add || o.blend ? o.cut ?? .02 : Math.max(o.cut ?? 0, .7) }, uSat: { value: o.sat ?? (o.baked ? .62 : .9) }, uGloss: { value: o.gloss ?? .3 }, uGlow: { value: o.glow ?? 0 }, uSway: { value: o.sway ?? 0 }, uSkin: { value: 0 },
      uScroll: { value: new THREE.Vector2(...(o.scroll ?? [0, 0])) }, uTint: { value: new THREE.Vector3(s.r, s.g, s.b) }, uFogAmt: { value: o.fog ?? 1 },
    },
    side: o.double ? THREE.DoubleSide : THREE.FrontSide,
    transparent: (o.alpha ?? 1) < 1 || !!o.add || !!o.blend, depthWrite: !((o.alpha ?? 1) < 1 || o.add || o.blend),
    blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  if (o.decal) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -6; }   // marks on a floor win against the floor
  m.uniformsNeedUpdate = true;
  if (key) cache.set(key, m);
  return m;
}
export const rgb = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

/** Lights. kind 'static' is baked into level geometry but still lights moving things; 'dynamic' lights everything. */
export class Lights {
  constructor() { this.list = []; this.spots = []; }
  add({ pos, color = 0xffffff, range = 6, intensity = 1, dynamic = false, flicker = null }) {
    const l = { pos: new THREE.Vector3(...(Array.isArray(pos) ? pos : [pos.x, pos.y, pos.z])), color: rgb(color), range, intensity, dynamic: dynamic || !!flicker, flicker, on: true, level: 1, seed: Math.random() * 99 };
    this.list.push(l); return l;
  }
  addSpot({ range = 13, color = 0xffeebb, intensity = 1.2, angle = 0.42 } = {}) {
    const s = { pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), range, color: rgb(color), intensity, cos: Math.cos(angle), on: true }; this.spots.push(s); return s;
  }
  remove(l) { this.list = this.list.filter((x) => x !== l); this.spots = this.spots.filter((x) => x !== l); }
  clear() { this.list = []; this.spots = this.spots.filter((s) => s.keep); }
  update(cam, time) {
    for (const l of this.list) if (l.flicker) {
      const t = time + l.seed;
      l.level = l.flicker === 'tube' ? (Math.sin(t * 2.1) + Math.sin(t * 5.3) > 1.35 ? (Math.sin(t * 61) > 0 ? 1 : 0.12) : 1)
        : l.flicker === 'dying' ? (Math.sin(t * .9) > .2 ? (Math.sin(t * 47) * Math.sin(t * 13) > .1 ? .9 : .06) : .06)
          : l.flicker === 'fire' ? .75 + .15 * Math.sin(t * 9) + .1 * Math.sin(t * 23)
            : l.flicker === 'pulse' ? .55 + .45 * Math.sin(t * 2) : typeof l.flicker === 'function' ? l.flicker(t) : 1;
    }
    const pick = (arr, P, C) => {
      const near = arr.map((l) => [l, l.pos.distanceTo(cam) - l.range]).filter((a) => a[0].on && a[1] < 30).sort((a, b) => a[1] - b[1]);
      for (let i = 0; i < NL; i++) {
        const l = near[i]?.[0]; if (!l) { P[i].w = 0; continue; }
        // fade the furthest slot so lights never pop as the camera moves
        const edge = near.length > NL ? Math.min(1, Math.max(0, (near[NL][1] - near[i][1]) / 2)) : 1, k = l.intensity * l.level * edge;
        P[i].set(l.pos.x, l.pos.y, l.pos.z, l.range); C[i].set(l.color[0] * k, l.color[1] * k, l.color[2] * k);
      }
    };
    pick(this.list, U.uLP.value, U.uLC.value); pick(this.list.filter((l) => l.dynamic), U.uDP.value, U.uDC.value);
    const sp = this.spots.filter((s) => s.on).sort((a, b) => a.pos.distanceToSquared(cam) - b.pos.distanceToSquared(cam));
    for (let i = 0; i < NS; i++) {
      const s = sp[i]; if (!s) { U.uSP.value[i].w = 0; continue; }
      U.uSP.value[i].set(s.pos.x, s.pos.y, s.pos.z, s.range); U.uSD.value[i].set(s.dir.x, s.dir.y, s.dir.z, s.cos);
      U.uSC.value[i].set(s.color[0] * s.intensity, s.color[1] * s.intensity, s.color[2] * s.intensity);
    }
  }
}
