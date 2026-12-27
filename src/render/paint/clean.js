// The building materials, painted again without pixels: 512 x 512, soft, nearly plain. Each one keeps the average colour of the
// small picture it replaces, so every tint in the levels still means the same thing. Anything not listed here keeps its old picture.
import { painterOf, paint } from '../textures.js';
const N = 512, TAU = Math.PI * 2, ease = (t) => t * t * (3 - 2 * t), clamp = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
const near = (a, w) => clamp(1 - Math.abs(a) / w);
/** Smooth tiling noise, 0..1. kx, ky: lumps across the picture. */
function lumps(r, kx, ky = kx) { const g = Float32Array.from({ length: kx * ky }, () => r()); return (u, v) => { const x = u * kx, y = v * ky, i = Math.floor(x), j = Math.floor(y), a = ease(x - i), b = ease(y - j), q = (p, s) => g[(((s % ky) + ky) % ky) * kx + (((p % kx) + kx) % kx)]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; }
function cloud(r, k, n = 4, ky = k) { const L = Array.from({ length: n }, (_, i) => lumps(r, k << i, ky << i)), s = 2 - 2 ** (1 - n); return (u, v) => L.reduce((a, f, i) => a + f(u, v) * .5 ** i, 0) / s; }
const mean = (d) => { const s = [0, 0, 0]; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; } return s.map((x) => x / Math.max(1, n)); };

// every maker: (r) => (u, v) => brightness round 1, or [brightness, r, g, b] with an own colour (0..255)
const wall = (dirt = .1, crack = .5) => (r) => { const a = cloud(r, 3), b = cloud(r, 24, 3), c = lumps(r, 4), d = cloud(r, 5, 3), run = cloud(r, 40, 2, 2); return (u, v) => { const line = near(c(u + d(u, v) * .16, v) - .5, .004) * (d(v, u) > .56 ? 1 : 0); return 1 + (a(u, v) - .5) * dirt * 2.4 + (b(u, v) - .5) * .07 - Math.max(0, run(u, v) - .62) * dirt * 2.2 - line * .3 * crack; }; };
const slabs = (nx, ny, gap = .004, dirt = .1, tone = .05, groove = .45) => (r) => { const w = wall(dirt, .3)(r), t = Array.from({ length: nx * ny }, () => (r() - .5) * tone * 2); return (u, v) => { const x = u * nx, y = v * ny, fx = x - Math.floor(x), fy = y - Math.floor(y), e = Math.min(Math.min(fx, 1 - fx) / nx, Math.min(fy, 1 - fy) / ny); return w(u, v) + t[(Math.floor(y) % ny) * nx + Math.floor(x) % nx] - clamp(1 - (e - gap * .5) / gap) * groove + near(e - gap * 2.2, gap) * .05; }; };
const sheet = (streak = .05, dirt = .06) => (r) => { const a = cloud(r, 3), s = cloud(r, 2, 2, 90), b = cloud(r, 30, 2); return (u, v) => 1 + (a(u, v) - .5) * dirt * 2 + (s(u, v) - .5) * streak * 2 + (b(u, v) - .5) * .04; };
const chipped = (r) => { const a = cloud(r, 3), c = cloud(r, 9, 4), s = sheet()(r); return (u, v) => { const k = clamp((c(u, v) - .69) * 30), m = s(u, v) + (a(u, v) - .5) * .1; return k > 0 ? [m, 96, 78, 66, k * .7] : m; }; };
const rust = (r) => { const a = cloud(r, 3, 5), b = cloud(r, 14, 3), run = cloud(r, 26, 3, 3); return (u, v) => { const k = clamp((a(u, v) - .42) * 3.4), m = 1 + (b(u, v) - .5) * .22 + (run(u, v) - .5) * .16; return [m, 104 + b(u, v) * 34, 62 + b(u, v) * 18, 42, k * .62]; }; };
const boards = (n, gap = .006, grain = .13, tone = .1) => (r) => { const g = Array.from({ length: n }, () => [cloud(r, 5, 4, 1), cloud(r, 34, 2, 2), (r() - .5) * tone * 2, r()]); return (u, v) => { const x = u * n, i = Math.floor(x) % n, f = x - Math.floor(x), [a, b, t, o] = g[i], e = Math.min(f, 1 - f) / n, q = a(f / n + o, v), ring = Math.sin((q * 9 + f * 2) * TAU) * .5; return 1 + t + ring * grain * .5 + (b(u, v) - .5) * grain - clamp(1 - (e - gap * .4) / gap) * .5; }; };
const bricks = (paintOver = 0) => (r) => { const nx = 4, ny = 12, w = wall(.12, 0)(r), warp = cloud(r, 12, 2), t = Array.from({ length: nx * ny }, () => (r() - .5) * (paintOver ? .07 : .26)); return (u, v) => { const y = v * ny + (warp(u, v) - .5) * .12, j = Math.floor(y), x = u * nx + (j & 1 ? .5 : 0) + (warp(v, u) - .5) * .05, i = Math.floor(x), fx = x - i, fy = y - j, e = Math.min(Math.min(fx, 1 - fx) / nx, Math.min(fy, 1 - fy) / ny), k = clamp(1 - (e - .0045) / .006), lit = near(fy - .84, .12) * .06; return w(u, v) + t[(((j % ny) + ny) % ny) * nx + (((i % nx) + nx) % nx)] + lit - k * (paintOver ? .2 : .32); }; };
const cloth = (deep = .1, k = 64) => (r) => { const a = cloud(r, 4), b = cloud(r, 32, 2); return (u, v) => 1 + (a(u, v) - .5) * .16 + (b(u, v) - .5) * .08 + Math.sin(u * k * TAU) * Math.sin(v * k * TAU) * deep; };
const ground = (k, deep) => (r) => { const a = cloud(r, 3), b = cloud(r, k, 3), c = cloud(r, k * 2, 2); return (u, v) => 1 + (a(u, v) - .5) * .4 + (b(u, v) - .5) * deep + (c(u, v) - .5) * deep; };
const ribs = (n, deep = .2) => (r) => { const s = sheet(.02, .14)(r); return (u, v) => s(u, v) + Math.cos(u * n * TAU) * deep; };
const slats = (n, deep = .3) => (r) => { const s = sheet(.02, .1)(r); return (u, v) => { const f = (v * n) % 1; return s(u, v) + (f - .5) * deep * .5 - near(f, .1) * deep; }; };
const hair = (kx, ky, deep) => (r) => { const w = cloud(r, 5, 3), a = cloud(r, kx, 3, ky), b = cloud(r, 4, 3); return (u, v) => { const x = u + (w(u, v) - .5) * .09; return 1 + (a(x, v) - .5) * deep * 2 + (b(u, v) - .5) * .3; }; };
const box = (r) => { const b = boards(5)(r); return (u, v) => { const e = Math.min(u, 1 - u, v, 1 - v), f = e < .11, d = near(e - .11, .008) * .35; return (f ? b(u < .11 || u > .89 ? u : v, u < .11 || u > .89 ? v : u) + .08 : b(u, v)) - d - near(e, .008) * .3; }; };
const two = (pick, k = 1) => (r) => { const w = wall(.12 * k, .2)(r); return (u, v) => { const [a, b, t] = pick(u, v); return [w(u, v), a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 1]; }; };
const edge = (x, w = .012) => clamp(x / w + .5);

/** These are never purple. */
const MINERAL = /concrete|asphalt|gravel|plaster|stone|metal|ceiling|acoustic|terrazzo|rubber|corrugated|shutter|vent/;
const M = {
  plaster: wall(.07), plaster_dirty: wall(.16, 1), concrete_wall: slabs(2, 1, .004, .1, .02), concrete_painted: wall(.1, .4), concrete: slabs(2, 2, .003, .11, .025, .35), acoustic: slabs(2, 2, .005, .04, .02), ceiling_tile: slabs(2, 2, .006, .04, .02, .35), ceiling_tile_stained: slabs(2, 2, .006, .14, .03, .35),
  brick: bricks(0), brick_painted: bricks(1), stone_wall: slabs(3, 5, .008, .16, .1, .35), tile_wall: slabs(8, 8, .004, .04, .025, .3), tile_wall_dirty: slabs(8, 8, .004, .14, .04, .4), tile_floor: slabs(4, 4, .004, .06, .03, .4), tile_cracked: slabs(4, 4, .004, .18, .06, .45), tile_small: slabs(12, 12, .003, .08, .04, .35),
  lino: wall(.07, 0), lino_worn: wall(.18, .4), terrazzo: ground(60, .2), marble: wall(.14, 1), rubber_mat: ribs(24, .08), carpet: cloth(.07, 80), carpet_office: cloth(.09, 64), asphalt: ground(60, .15), gravel: ground(34, .8), dirt: ground(20, .5), dirt_path: ground(24, .44), grass: hair(60, 12, .5), moss: ground(30, .6),
  planks: boards(6), planks_painted: boards(6, .006, .05, .04), parquet: boards(8, .003), wood: boards(1, 0, .15, 0), wood_dark: boards(1, 0, .15, 0), wood_red: boards(1, 0, .12, 0), plywood: boards(1, 0, .09, 0), wood_panel: boards(5, .008, .1, .05), wood_siding: boards(5, .008, .08, .06), bark: hair(16, 3, .8), crate: box, cardboard: sheet(.03, .05),
  metal: sheet(), metal_dark: sheet(), metal_brushed: sheet(.1), metal_painted: chipped, metal_rust: rust, corrugated: ribs(10), shutter: slats(8), vent_slats: slats(6, .5), plastic: sheet(0, .03), rubber: sheet(0, .06), fabric: cloth(.07), fabric_knit: cloth(.12, 40), leather: wall(.1, .7), paper: sheet(0, .04),
  hazard: two((u, v) => [[196, 150, 40], [30, 28, 28], edge(((u + v) * 2 % 1 < .5 ? 1 : -1) * Math.min((u + v) * 2 % .5, .5 - (u + v) * 2 % .5), .02)]),
  lino_check: two((u, v) => { const f = (x) => { const q = (x * 2) % 1; return Math.min(q, 1 - q); }, s = (Math.floor(u * 2) + Math.floor(v * 2)) & 1 ? 1 : -1; return [[92, 90, 88], [172, 166, 154], edge(s * Math.min(f(u), f(v)), .012)]; }, 1.3),
  eld_fur: hair(190, 16, .3), eld_face: wall(.3, 1), brute_glove: wall(.2, 1), brute_hide: hair(180, 16, .3), paul_skin: wall(.3, 1),
};
paint('glow', 128, (P) => P.scan((d, o, x, y) => { const k = Math.max(0, 1 - Math.hypot(x - 63.5, y - 63.5) / 63), v = 255 * (k * k * k * .75 + k * k * .25); d[o] = d[o + 1] = d[o + 2] = v; d[o + 3] = 255; }));
for (const [name, make] of Object.entries(M)) { const old = painterOf(name); if (!old) continue;
  paint(name, N, (P) => {
    const cv = document.createElement('canvas'); [cv.width, cv.height] = old.size; old.fn(P.sub(cv, name)); const avg = mean(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data), grey = (avg[0] + avg[1] + avg[2]) / 3, [mr, mg, mb] = avg.map((x) => (MINERAL.test(name) ? x * .25 + grey * .75 : x)), r = () => P.r(), f = make(r);
    const D = P.c.createImageData(N, N), d = D.data; for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o += 4) { const q = f((x + .5) / N, (y + .5) / N); if (typeof q === 'number') { d[o] = mr * q; d[o + 1] = mg * q; d[o + 2] = mb * q; } else { const [m, R, G, B, k] = q; d[o] = (mr + (R - mr) * k) * m; d[o + 1] = (mg + (G - mg) * k) * m; d[o + 2] = (mb + (B - mb) * k) * m; } d[o + 3] = 255; }
    P.c.putImageData(D, 0, 0);
  });
}
