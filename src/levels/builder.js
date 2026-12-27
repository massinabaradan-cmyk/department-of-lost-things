// LevelBuilder: draw a place and get geometry, colliders, baked light, doors, spawns and AI paths in one go.
// Levels are plain functions that call it: export default { id, name, env, build(L) { ... } }.
// Units are metres, Y is up, -Z is north. Angles in radians, yaw 0 faces -Z... see docs/ARCHITECTURE.md.
import { paintSign } from '../render/signs.js';
import { dust, halos, mist } from '../render/air.js';
import * as THREE from 'three';
import { G } from '../core/g.js';
import { CFG } from '../core/config.js';
import { rng, hash } from '../core/events.js';
import { Geo } from '../render/geo.js';
import { mat, rgb, U } from '../render/psx.js';
import { canvasTexture } from '../render/textures.js';
import { Door, Slide, Lever, Button, Valve } from '../interact/mechs.js';
const v3 = (a) => (a.isVector3 ? a : new THREE.Vector3(...a)), eul = (r) => new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], 'YXZ'));
const dim = (c, k) => [16, 8, 0].reduce((o, s) => o | (Math.round(((c >> s) & 255) * k) << s), 0);
/** Halfway to grey: rooms are plain, the things in them have the colour. */
const calm = (c) => { const p = [16, 8, 0].map((s) => (c >> s) & 255), g = (p[0] + p[1] + p[2]) / 3; return p.reduce((o, x, i) => o | (Math.round(x * .45 + g * .55) << (16 - i * 8)), 0); };
const soften = (c) => [16, 8, 0].reduce((o, s) => o | (((((c >> s) & 255) >> 4) * 10) << s), 0);
export const WALL = 0.3;      // gap to leave between two neighbouring rooms (each owns half)
const FINE = .6;              // walls, floors and ceilings of rooms: pools of light and soft shadows live on them
const TESS = 1.5;             // default subdivision: vertex light and affine warp need corners
export class LevelBuilder {
  constructor(def, seed = 1) {
    this.def = def; this.id = def.id; this.name = def.name; this.seed = seed; this.r = rng(hash(def.id) ^ seed); this.group = new THREE.Group(); this.geo = new Geo(); this.killY = def.killY ?? -30;
    this.spawns = []; this.zones = []; this.spots = []; this.nav = []; this.links = []; this.ticks = []; this.lights = []; this.moods = []; this.halos = []; this.mechs = []; this.creatures = []; this.sounds = []; this.items = []; this.marks = {}; this.lost = []; this.secrets = []; this.T = [new THREE.Matrix4()]; this.names = {}; this.env = { fog: [6, 34], fogColor: 0xb8a5c8, ambient: 0x8a86a0, sky: null, sun: null, ao: .55, ...def.env }; this.shade(this.env); if (this.env.sky) this.env.sky = { ...this.env.sky, top: dim(this.env.sky.top, .55), mid: dim(this.env.sky.mid, .55), bottom: dim(this.env.sky.bottom ?? this.env.sky.mid, .5) };
  }
  /** One place decides how dark the whole game is: CFG.render.dark and fogDark. A level can opt out with env.dark = 1. */
  shade(e) { const k = this.def.env?.dark; e.ambient = dim(e.ambient, k ?? CFG.render.dark); e.fogColor = dim(e.fogColor, k ?? CFG.render.fogDark); }
  get M() { return this.T[this.T.length - 1]; }
  /** Draw a group of things in a moved/turned local space. Everything (colliders, lights, doors, spots) follows. */
  at(pos, yaw, fn) { const m = this.M.clone().multiply(new THREE.Matrix4().compose(v3(pos), eul([0, yaw, 0]), new THREE.Vector3(1, 1, 1))); this.T.push(m); this.geo.stack.push(m); fn(this); this.T.pop(); this.geo.stack.pop(); return this; }
  w(p) { return v3(p).clone().applyMatrix4(this.M); }                    // local point -> world
  wYaw(y = 0) { return y + new THREE.Euler().setFromRotationMatrix(this.M, 'YXZ').y; }
  wQuat(rot = [0, 0, 0]) { return new THREE.Quaternion().setFromRotationMatrix(this.M).multiply(eul(rot)); }
  col(shape, pos, rot, o = {}) { const p = this.w(pos); return G.physics.collider(shape, [p.x, p.y, p.z], this.wQuat(rot), { friction: o.friction, meta: { surface: o.surface ?? surfaceOf(o.tex), climb: !!o.climb, slip: o.slip, bounce: o.bounce, ...(o.meta ?? {}) } }); }

  // ------------------------------------------------------------ solids (all of Geo's options work too)
  /** Solid box. Options: size, at (centre; or bottom centre with base:true), rot, tex, color, uvm, faces, taper, solid=true, climb, surface, slip, bounce */
  box(o) {
    this.geo.box({ tess: TESS, ...o }); if (o.solid === false) return this; const [w, h, d] = o.size, at = o.at ?? [0, 0, 0], rot = o.rot ?? [0, 0, 0], off = o.base ? h / 2 : 0;
    if (o.taper || o.shear) { const [tx, tz] = o.taper ?? [1, 1], [sx, sz] = o.shear ?? [0, 0], p = []; for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) p.push(x, off - h / 2, z, x * tx + sx, off + h / 2, z * tz + sz); this.col({ hull: p }, at, rot, o); } else { const c = new THREE.Vector3(0, off, 0).applyQuaternion(eul(rot)); this.col({ box: [w, h, d] }, [at[0] + c.x, at[1] + c.y, at[2] + c.z], rot, o); } return this;
  }
  cyl(o) { this.geo.cyl({ tess: TESS, seg: 8, ...o }); if (o.solid === false) return this; const { r = .5, r2 = r, h = 1 } = o, at = o.at ?? [0, 0, 0], rot = o.rot ?? [0, 0, 0], off = o.base ? h / 2 : 0, c = new THREE.Vector3(0, off, 0).applyQuaternion(eul(rot)); if (r === r2) this.col({ cyl: [r, h] }, [at[0] + c.x, at[1] + c.y, at[2] + c.z], rot, o); else { const p = []; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; p.push(Math.sin(a) * r, off - h / 2, Math.cos(a) * r, Math.sin(a) * r2, off + h / 2, Math.cos(a) * r2); } this.col({ hull: p }, at, rot, o); } return this; }
  /** Draw anything with the Geo kit and make exactly those triangles solid. solid(g => g.lathe(...), { surface, climb }) */
  solid(fn, o = {}) { const mark = new Map([...this.geo.b].map(([k, b]) => [k, b.i.length])); fn(this.geo); const p = [], idx = []; for (const [k, b] of this.geo.b) { const from = mark.get(k) ?? 0, map = new Map(); for (let i = from; i < b.i.length; i++) { const j = b.i[i]; if (!map.has(j)) { map.set(j, p.length / 3); p.push(b.p[j * 3], b.p[j * 3 + 1], b.p[j * 3 + 2]); } idx.push(map.get(j)); } } if (idx.length) G.physics.collider({ tri: { p, i: idx } }, [0, 0, 0], undefined, { meta: { surface: o.surface ?? 'default', climb: !!o.climb, slip: o.slip, bounce: o.bounce } }); return this; }
  /** Decoration only, no collision. deco(g => ...) */
  deco(fn) { fn(this.geo); return this; }
  /** Invisible collider. */
  block(o) { this.col({ box: o.size }, o.at ?? [0, 0, 0], o.rot ?? [0, 0, 0], o); return this; }
  /** Ramp rising along -Z. at = bottom centre of the low edge. */
  ramp({ at = [0, 0, 0], yaw = 0, w = 2, run = 4, rise = 2, thick = .2, ...o }) { const l = Math.hypot(run, rise), a = Math.atan2(rise, run); return this.at(at, yaw, () => { const c = [0, rise / 2 - Math.cos(a) * thick / 2, -run / 2 - Math.sin(a) * thick / 2]; this.box({ size: [w, thick, l], at: c, rot: [a, 0, 0], ...o }); }); }
  /** Stairs rising along -Z: stepped to look at, smooth ramp plus real steps for hands to grab. */
  stairs({ at = [0, 0, 0], yaw = 0, w = 2, run = 4, rise = 2, steps = Math.round(rise / .22), closed = true, ...o }) { return this.at(at, yaw, () => { const sr = run / steps, sh = rise / steps; for (let i = 0; i < steps; i++) this.box({ size: [w, closed ? sh * (i + 1) : .08, sr + .02], at: [0, closed ? 0 : sh * (i + 1) - .08, -sr * (i + .5)], base: true, ...o });
    if (o.solid !== false) { const t = Math.atan2(rise, run); this.col({ box: [w, .06, Math.hypot(run, rise)] }, [0, rise / 2 - .03 * Math.cos(t), sr - run / 2 - .03 * Math.sin(t)], [t, 0, 0], o); } }); }
  /**
   * A room. at = centre of its floor, size = [width x, height y, depth z] (inside).
   * floor/wall/ceil = texture names (null leaves it out); floorColor/wallColor/ceilColor tint; uvm = metres per texture repeat {floor,wall,ceil}.
   * doors: [{ side:'n'|'s'|'e'|'w', at: offset along the wall from its centre (+x for n/s, +z for e/w), w, h, y: sill height }] openings, in any number.
   * trim: { tex, h, color } skirting; rail: { tex, y, h, color }. Leave WALL (0.3 m) between neighbouring rooms.
   * hole: { x, z, r } leaves a square of 2r out of the floor (from the room's middle), for F.brokenFloor to fill.
   */
  room(o) {
    o = { ...o }; for (const k of ['floorColor', 'wallColor', 'ceilColor']) if (o[k] !== undefined) o[k] = calm(o[k]);
    const { at = [0, 0, 0], size: [w, h, d], floor = 'lino', wall = 'plaster', ceil = 'ceiling_tile', doors = [], floorColor = 0xffffff, wallColor = 0xffffff, ceilColor = 0xffffff, tess = FINE, trim, rail, solid = true } = o, T = WALL / 2, uvm = { floor: 2, wall: 2, ceil: 2, ...(o.uvm ?? {}) }; const g = this.geo;
    return this.at(at, 0, () => {
      if (floor && o.hole) { const { x, z, r } = o.hole, u = uvm.floor; for (const [x0, x1, z0, z1] of [[-w / 2, x - r, -d / 2, d / 2], [x + r, w / 2, -d / 2, d / 2], [x - r, x + r, -d / 2, z - r], [x - r, x + r, z + r, d / 2]]) { g.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], { tex: floor, color: floorColor, tess, uv: [x0 / u, -z1 / u, x1 / u, -z0 / u] }); this.col({ box: [x1 - x0, .4, z1 - z0] }, [(x0 + x1) / 2, -.2, (z0 + z1) / 2], [0, 0, 0], { tex: floor }); } }
      else if (floor) { g.quad([-w / 2, 0, d / 2], [w / 2, 0, d / 2], [w / 2, 0, -d / 2], [-w / 2, 0, -d / 2], { tex: floor, color: floorColor, uvm: uvm.floor, tess }); if (solid) this.col({ box: [w + WALL, .4, d + WALL] }, [0, -.2, 0], [0, 0, 0], { tex: floor, surface: o.floorSurface }); }
      if (ceil) { g.quad([-w / 2, h, -d / 2], [w / 2, h, -d / 2], [w / 2, h, d / 2], [-w / 2, h, d / 2], { tex: ceil, color: ceilColor, uvm: uvm.ceil, tess }); if (solid) this.col({ box: [w + WALL, .4, d + WALL] }, [0, h + .2, 0], [0, 0, 0], { tex: ceil }); }
      if (!wall) return;
      // each wall in its own frame: x runs along the wall, z = 0 is the inner face, room is on +z
      for (const [side, len, pos, yaw, flip] of [['n', w, [0, 0, -d / 2], 0, 1], ['s', w, [0, 0, d / 2], Math.PI, -1], ['e', d, [w / 2, 0, 0], -Math.PI / 2, 1], ['w', d, [-w / 2, 0, 0], Math.PI / 2, -1]]) {
        if (o.skip?.includes(side)) continue;
        const ds = doors.filter((q) => q.side === side).map((q) => ({ x: (q.at ?? 0) * flip, w: q.w ?? 1.2, h: q.h ?? 2.2, y: q.y ?? 0 })).sort((a, b) => a.x - b.x), L = len / 2;
        this.at(pos, yaw, () => {
          const face = (x0, x1, y0, y1) => { if (x1 - x0 < .01 || y1 - y0 < .01) return; g.quad([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0], { tex: wall, color: wallColor, tess, uv: [(x0 + L) / uvm.wall, y0 / uvm.wall, (x1 + L) / uvm.wall, y1 / uvm.wall] }); if (solid) { const e0 = x0 <= -L + .001 ? T : 0, e1 = x1 >= L - .001 ? T : 0; this.col({ box: [x1 - x0 + e0 + e1, y1 - y0, T] }, [(x0 + x1 - e0 + e1) / 2, (y0 + y1) / 2, -T / 2], [0, 0, 0], { tex: wall, climb: o.climbWalls }); } if (trim && y0 < .01) g.box({ size: [x1 - x0, trim.h ?? .14, .03], at: [(x0 + x1) / 2, (trim.h ?? .14) / 2, .015], tex: trim.tex ?? 'white', color: trim.color ?? 0xffffff, faces: 'st', tess }); if (rail && y0 < rail.y && y1 > rail.y) g.box({ size: [x1 - x0, rail.h ?? .08, .04], at: [(x0 + x1) / 2, rail.y, .02], tex: rail.tex ?? 'white', color: rail.color ?? 0xffffff, faces: 'stb', tess }); };
          let x = -L; for (const q of ds) { const a = q.x - q.w / 2, b = q.x + q.w / 2; face(x, a, 0, h); face(a, b, q.y + q.h, h); face(a, b, 0, q.y); const rv = { tex: o.reveal ?? wall, color: o.revealColor ?? wallColor, uvm: uvm.wall }, y0 = q.y, y1 = q.y + q.h; g.quad([a, y0, 0], [a, y0, -T], [a, y1, -T], [a, y1, 0], rv); g.quad([b, y0, -T], [b, y0, 0], [b, y1, 0], [b, y1, -T], rv); g.quad([a, y1, 0], [a, y1, -T], [b, y1, -T], [b, y1, 0], rv); if (q.y > 0) g.quad([a, y0, -T], [a, y0, 0], [b, y0, 0], [b, y0, -T], rv); else if (floor) { g.quad([a, 0, 0], [b, 0, 0], [b, 0, -T], [a, 0, -T], { tex: floor, color: floorColor, uvm: uvm.floor }); if (solid) this.col({ box: [q.w, .4, WALL] }, [q.x, -.2, 0], [0, 0, 0], { tex: floor }); } x = b; } face(x, L, 0, h);
        });
      }
    });
  }

  // ------------------------------------------------------------ light and mood
  /** Lamp. Static lamps are baked with real shadows. flicker: 'tube' | 'dying' | 'pulse' | 'fire' | fn(t) makes it live (no shadow). */
  light(o) { const p = this.w(o.at ?? o.pos); const l = G.lights.add({ ...o, pos: p }); this.lights.push(l); if (o.halo !== 0) this.halos.push({ pos: o.haloAt ? this.w(o.haloAt) : p, color: soften(o.color ?? 0xffffff), size: o.halo ?? Math.min(3.2, .5 + (o.intensity ?? 1) * .5), lamp: l }); return l; }
  /** Atmosphere inside a box: fog [near, far], fogColor, ambient. Blends as players walk through; also used when baking. */
  mood(o) { o = { ...o }; const own = {}; if (o.ambient !== undefined) own.ambient = o.ambient; if (o.fogColor !== undefined) own.fogColor = o.fogColor; const k = this.def.env?.dark; if (own.ambient !== undefined) o.ambient = dim(own.ambient, k ?? CFG.render.dark); if (own.fogColor !== undefined) o.fogColor = dim(own.fogColor, k ?? CFG.render.fogDark); const c = this.w(o.at), s = o.size; this.moods.push({ fog: this.env.fog, fogColor: this.env.fogColor, ambient: this.env.ambient, ...o, box: new THREE.Box3(c.clone().sub(new THREE.Vector3(s[0] / 2, s[1] / 2, s[2] / 2)), c.clone().add(new THREE.Vector3(s[0] / 2, s[1] / 2, s[2] / 2))) }); return this; }
  moodAt(p) { let m = null; for (const q of this.moods) if (q.box.containsPoint(p) && (!m || (q.priority ?? 0) >= (m.priority ?? 0))) m = q; return m ?? this.env; }
  sound(name, o = {}) { const s = { name, vol: .5, range: 9, ...o, pos: o.at ? this.w(o.at) : null }; this.sounds.push(s); return s; }

  // ------------------------------------------------------------ gameplay
  spawn(at, yaw = 0) { this.spawns.push({ pos: this.w(at), yaw: this.wYaw(yaw) }); return this; }
  /** Trigger volume. onEnter/onLeave get called for the local player only. */
  zone(o) { const z = { ...o, inv: new THREE.Matrix4().compose(this.w(o.at), this.wQuat([0, o.yaw ?? 0, 0]), new THREE.Vector3(1, 1, 1)).invert(), half: v3(o.size).clone().multiplyScalar(.5), inside: false }; z.has = (p) => { const q = p.clone().applyMatrix4(z.inv); return Math.abs(q.x) < z.half.x && Math.abs(q.y) < z.half.y && Math.abs(q.z) < z.half.z; }; this.zones.push(z); return z; }
  /** A place where loot may appear. tags: 'floor' 'shelf' 'table' 'hidden' 'big' ... */
  spot(at, ...tags) { this.spots.push({ pos: this.w(at), yaw: this.wYaw(0), tags }); return this; }
  /** A place where one of the assigned lost objects may be hiding. hint is printed on the assignment form. */
  lostSpot(at, hint, o = {}) { this.lost.push({ pos: this.w(at), yaw: this.wYaw(o.yaw ?? 0), hint, ...o }); return this; }
  /** An optional find, off the beaten track. A golden paperclip appears here once per save. text is what the find says. */
  secret(id, at, text) { this.secrets.push({ id: `${this.id}:${id}`, pos: this.w(at), text }); return this; }
  /** Put a specific item or prop here. */
  item(defId, at, o = {}) { this.items.push({ defId, pos: this.w(at), yaw: this.wYaw(o.yaw ?? 0), ...o }); return this; }
  creature(type, at, o = {}) { this.creatures.push({ type, ...o, pos: this.w(at), yaw: this.wYaw(o.yaw ?? 0) }); return this; }
  mark(name, at, yaw = 0, o = {}) { (this.marks[name] ??= []).push({ pos: this.w(at), yaw: this.wYaw(yaw), ...o }); return this; }
  /** AI walking graph. path([a, b, c]) adds floor points and links neighbours; points closer than 0.6 m are merged. */
  path(pts, o = {}) { let last = null; for (const p of pts) { const q = this.w(p); let i = this.nav.findIndex((n) => n.pos.distanceTo(q) < .6); if (i < 0) { i = this.nav.length; this.nav.push({ i, pos: q, tags: o.tags ?? [], links: [] }); } if (o.tags) this.nav[i].tags = [...new Set([...this.nav[i].tags, ...o.tags])]; if (last !== null && last !== i) { if (!this.nav[last].links.includes(i)) this.nav[last].links.push(i); if (!this.nav[i].links.includes(last)) this.nav[i].links.push(last); } last = i; } return this; }
  tick(fn) { this.ticks.push(fn); return this; }
  /**
   * Moving decoration. dyn({ at, yaw, build: g => ..., tick: (obj, t, dt) => ..., solid: [{box..}] , surface, climb })
   * The Geo it draws is a normal lit object, not baked. Returns the Object3D (group.userData.body when solid).
   */
  dyn(o) { const g = new Geo(); o.build(g); const obj = g.build(o.mat ?? {}); const p = this.w(o.at ?? [0, 0, 0]); obj.position.copy(p); obj.quaternion.copy(this.wQuat(o.rot ?? [0, o.yaw ?? 0, 0])); this.group.add(obj); let body; if (o.solid) { obj.updateMatrixWorld(true); body = G.physics.body('kinematic', p, obj.quaternion); for (const s of o.solid) G.physics.collider(s, s.at ?? [0, 0, 0], s.rot ? eul(s.rot) : undefined, { body, meta: { surface: o.surface ?? 'metal', climb: o.climb, climbObj: o.climb ? obj : null } }); obj.userData.body = body; } if (o.tick) this.ticks.push((t, dt) => { if (o.near !== false && obj.position.distanceToSquared(G.player.head) > (o.range ?? 32) ** 2) return; o.tick(obj, t, dt); if (body) { body.setNextKinematicTranslation(obj.position); body.setNextKinematicRotation(obj.quaternion); } }); return obj; }
  addMech(m, id) { m.id = id ?? m.id ?? `${this.id}:${this.mechs.length}`; this.group.add(m.object); m.start?.(); G.interact.mechs.set(m.id, m); this.mechs.push(m); if (m.name) this.names[m.name] = m; return m; }
  frame(o) { return { ...o, at: this.w(o.at).toArray(), yaw: this.wYaw(o.yaw ?? 0) }; }
  /**
   * Hinged door filling an opening. at = bottom centre of the doorway, yaw 0 for a doorway you walk through along Z.
   * style: { tex, color, frame, frameColor, glass, sign } locked: false | 'any text' (needs a key), latch, both, max, open, closer, build: g => custom leaf
   */
  door(o = {}) { const w = o.w ?? 1.2, h = o.h ?? 2.2, g = new Geo(), tex = o.tex ?? 'door_office', c = o.color ?? 0xffffff; if (o.build) o.build(g, w, h); else { g.box({ size: [w - .03, h - .02, .06], at: [0, h / 2, 0], tex, color: c, uv: 'fit' }); for (const s of [1, -1]) { g.box({ size: [.05, .13, .03], at: [w / 2 - .14, 1, s * .045], tex: 'metal', color: 0xd8c27a }); g.box({ size: [.15, .035, .035], at: [w / 2 - .19, 1.03, s * .085], tex: 'metal', color: 0xe8d28a }); } } const leaf = g.build();
    if (o.frame !== false) this.at(o.at, o.yaw ?? 0, () => { const fc = o.frameColor ?? 0x9fd3b8, ft = o.frame ?? 'white'; for (const s of [-1, 1]) this.geo.box({ size: [.08, h + .08, WALL + .06], at: [s * (w / 2 + .03), (h + .08) / 2, 0], tex: ft, color: fc, tess: 1 }); this.geo.box({ size: [w + .14, .08, WALL + .06], at: [0, h + .04, 0], tex: ft, color: fc }); });
    return this.addMech(new Door({ surface: 'wood', ...this.frame(o), w, h, leaf }), o.id); }
  /** Something that slides. build draws it, shapes are its colliders. axis/travel in local metres. */
  slide(o) { const g = new Geo(); o.build(g); return this.addMech(new Slide({ ...this.frame(o), leaf: g.build() }), o.id); }
  lever(o) { const g = new Geo(), len = o.len ?? .42; g.cyl({ r: .022, h: len, base: true, seg: 5, tex: 'metal', color: 0xb8b8c0 }); g.ball({ r: .055, at: [0, len, 0], seg: 6, rings: 3, tex: 'white', color: o.color ?? 0xd1373f }); const arm = g.build(); if (o.plate !== false) this.at(o.at, o.yaw ?? 0, () => { if (o.floor) this.box({ size: [.3, .12, .5], at: [0, -.04, 0], tex: 'metal', color: o.plateColor ?? 0xe8cfa0 }); else this.geo.box({ size: [.2, .3, .08], at: [0, 0, -.05], tex: 'metal', color: o.plateColor ?? 0xe8cfa0 }); }); return this.addMech(new Lever({ ...this.frame(o), len, arm }), o.id); }
  button(o) { const g = new Geo(), w = o.w ?? .16, h = o.h ?? .16; if (o.build) o.build(g); else g.box({ size: [w, h, .05], at: [0, 0, 0], tex: 'white', color: o.color ?? 0xd1373f, taper: [1, 1] }); const cap = g.build(o.glow ? { glow: o.glow } : {}); if (o.plate !== false) { const p = new Geo(); p.box({ size: [w + .08, h + .08, .04], at: [0, 0, -.035], tex: 'metal', color: o.plateColor ?? 0xe8cfa0 }); const b = new Button({ ...this.frame(o), cap, w, h }); b.object.add(p.build()); return this.addMech(b, o.id); } return this.addMech(new Button({ ...this.frame(o), cap, w, h }), o.id); }
  valve(o) { const g = new Geo(), r = o.r ?? .2; if (o.build) o.build(g); else { const p = []; for (let i = 0; i <= 8; i++) p.push([Math.cos(i / 4 * Math.PI) * r, Math.sin(i / 4 * Math.PI) * r, 0]); g.tube({ path: p, r: .024, seg: 4, tex: 'metal', color: o.color ?? 0xd1373f }); for (let i = 0; i < 3; i++) g.box({ size: [r * 2, .03, .02], rot: [0, 0, i * Math.PI / 3], tex: 'metal', color: o.color ?? 0xd1373f }); } return this.addMech(new Valve({ ...this.frame(o), wheel: g.build(), r }), o.id); }
  /** Painted sign. text: string or lines; style: { bg, fg, font, border, size (px of text), w/h pixels per metre 'ppm', glow, wobble } */
  sign(o) { const { w = 1, h = .3, text = '', bg = 0xe8cfa0, fg = 0x1e1b2e, ppm = 128, glow = 0, double = false } = o, cv = document.createElement('canvas'); cv.width = Math.max(32, Math.round(w * ppm)); cv.height = Math.max(16, Math.round(h * ppm)); const lines = Array.isArray(text) ? text : String(text).split('\n'); paintSign(cv, { lines, bg, fg, w, h, glow, size: o.size, align: o.align, font: o.font }); o.draw?.(cv.getContext('2d'), cv); const card = bg !== null && h < .42 && w < 2.2 && glow < .95, m = new THREE.Mesh(planeGeo(w, h), mat(canvasTexture(cv), { glow, double, ...(bg === null || card ? { blend: true } : {}), unique: true, tint: o.tint })); m.position.copy(this.w(o.at)); m.quaternion.copy(this.wQuat(o.rot ?? [0, o.yaw ?? 0, card ? Math.sin(this.group.children.length * 7.3) * .022 : 0])); m.userData.canvas = cv; this.group.add(m); return m; }

  // ------------------------------------------------------------ finishing
  /** Bake light into vertices (sun, lamps with shadows, ambient occlusion), then split into culled chunks. */
  async finish(progress = () => {}) {
    G.physics.refresh(); const P = G.physics, ENV = this.env, statics = this.lights.filter((l) => !l.dynamic), sun = ENV.sun ? { dir: new THREE.Vector3(...ENV.sun.dir).normalize(), col: rgb(ENV.sun.color) } : null, AO = [[0, 1, 0], [.8, .5, 0], [-.8, .5, 0], [0, .5, .8], [0, .5, -.8]].map((a) => new THREE.Vector3(...a).normalize());
    let total = 0, done = 0, t0 = performance.now(); for (const K of this.geo.b.values()) total += K.p.length / 3; const pos = new THREE.Vector3(), N = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(), rot = new THREE.Quaternion(), Yv = new THREE.Vector3(0, 1, 0), aoD = ENV.aoDist ?? 1.1, far = 400; const memo = new Map();
    for (const K of this.geo.b.values()) {
      const n = K.p.length / 3; K.l = new Float32Array(n * 3); const flat = K.mo?.unlit || K.mo?.glow === 1;
      for (let i = 0; i < n; i++) {
        done++; if (flat) { K.l[i * 3] = K.l[i * 3 + 1] = K.l[i * 3 + 2] = 1; continue; } pos.set(K.p[i * 3], K.p[i * 3 + 1], K.p[i * 3 + 2]); N.set(K.n[i * 3], K.n[i * 3 + 1], K.n[i * 3 + 2]); const key = `${Math.round(pos.x * 50)},${Math.round(pos.y * 50)},${Math.round(pos.z * 50)},${Math.round(N.x * 9)},${Math.round(N.y * 9)},${Math.round(N.z * 9)}`; const hit = memo.get(key); if (hit) { K.l.set(hit, i * 3); continue; }
        pos.addScaledVector(N, .04); const mo = this.moodAt(pos), am = rgb(mo.ambient); let ao = 1;
        if (ENV.ao) { rot.setFromUnitVectors(Yv, N); let occ = 0; for (const a of AO) { up.copy(a).applyQuaternion(rot); const h = P.world.castRay(new RAY(pos, up), aoD, true, undefined, CASTW); if (h) occ += 1 - h.timeOfImpact / aoD; } ao = 1 - ENV.ao * occ / AO.length * 1.5; if (ao < .25) ao = .25; }
        const sk = .8 + .2 * N.y; let r = am[0] * sk * ao, g = am[1] * sk * ao, b = am[2] * sk * ao;
        if (sun) { const k = N.dot(sun.dir); if (k > 0 && !P.world.castRay(new RAY(pos, sun.dir), far, true, undefined, CASTW)) { r += sun.col[0] * k; g += sun.col[1] * k; b += sun.col[2] * k; } }
        for (const l of statics) { d.subVectors(l.pos, pos); const D = d.length(); if (D > l.range) continue; d.divideScalar(D || 1); const nl = N.dot(d); if (nl < -.15) continue; let a = 1 - D / l.range; a = a * a * (.3 + .7 * Math.max(0, nl)) * l.intensity; if (a < .004) continue; if (l.shadow !== false) { let seen = 0; // four points of the lamp, so that shadows have soft edges; what is hidden from it still gets some light off the walls
          for (const [jx, jy, jz] of BULB) { up.set(l.pos.x + jx, l.pos.y + jy, l.pos.z + jz).sub(pos); const q = up.length(); up.divideScalar(q || 1); if (!P.world.castRay(new RAY(pos, up), Math.max(0, q - (l.size ?? .28)), true, undefined, CASTW)) seen++; } a *= .13 + .87 * seen / BULB.length; } r += l.color[0] * a; g += l.color[1] * a; b += l.color[2] * a; }
        const out = [r, g, b]; memo.set(key, out); K.l.set(out, i * 3); if ((i & 511) === 0 && performance.now() - t0 > 24) { progress(done / total); await new Promise((f) => setTimeout(f)); t0 = performance.now(); }
      }
    }
    const S = ENV.chunk ?? 14; let tris = 0, draws = 0;
    for (const K of this.geo.b.values()) {
      const cells = new Map(); for (let i = 0; i < K.i.length; i += 3) { const a = K.i[i] * 3, k = `${Math.floor(K.p[a] / S)},${Math.floor(K.p[a + 1] / 8)},${Math.floor(K.p[a + 2] / S)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(K.i[i], K.i[i + 1], K.i[i + 2]); }
      const M = mat(K.tex, { baked: true, ...(K.mo ?? {}) }); for (const idx of cells.values()) { const map = new Map(), O = { p: [], n: [], u: [], c: [], t: [], i: [] }; for (const j of idx) { let q = map.get(j); if (q === undefined) { q = map.size; map.set(j, q); for (let k = 0; k < 3; k++) { O.p.push(K.p[j * 3 + k]); O.n.push(K.n[j * 3 + k]); O.t.push(K.c[j * 3 + k]); O.c.push(K.c[j * 3 + k] * K.l[j * 3 + k]); } O.u.push(K.u[j * 2], K.u[j * 2 + 1]); } O.i.push(q); }
        const b = Geo.toBuffer(O); b.setAttribute('tint', new THREE.Uint8BufferAttribute(new Uint8Array(O.t.map((x) => Math.min(255, x * 255))), 3, true)); const m = new THREE.Mesh(b, M); m.matrixAutoUpdate = false; m.userData.chunk = true; this.group.add(m); tris += O.i.length / 3; draws++; }
    }
    this.stats = { verts: total, tris, chunks: draws }; this.geo = null; if (ENV.sky) this.group.add(this.skyDome(ENV.sky)); halos(this); dust(this, ENV.dust ?? {}); if (ENV.mist) mist(this, ENV.mist); return this;
  }
  /** sky: { top, mid, bottom, stars, build(g) } big inverted dome that follows the camera. */
  skyDome(s) { const g = new Geo(); const R = 60, A = [[R, -18, s.bottom ?? s.mid], [R, 0, s.bottom ?? s.mid], [R * .92, 12, s.mid], [R * .6, 36, s.top], [0, 48, s.top]]; for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) { const P = (r, y, k) => { const a = k / 12 * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r]; }; const [r0, y0, c0] = A[j], [r1, y1, c1] = A[j + 1]; g.quad(P(r0, y0, i + 1), P(r0, y0, i), P(r1, y1, i), P(r1, y1, i + 1), { tex: s.tex ?? 'white', colors: [c0, c0, c1, c1], mat: { unlit: true, fog: 0 } }); } s.build?.(g); const m = g.build(); m.traverse((o) => { o.frustumCulled = false; o.renderOrder = -10; if (o.material) o.material.depthWrite = false; }); m.userData.sky = true; this.ticks.push(() => m.position.copy(G.player.head)); return m; }
  update(t, dt) {
    for (const f of this.ticks) f(t, dt); const h = G.player.head; for (const z of this.zones) { const i = z.has(h); if (i !== z.inside) { z.inside = i; if (i) { z.onEnter?.(z); G.events.emit('zone:enter', z); } else { z.onLeave?.(z); G.events.emit('zone:leave', z); } } }
    const m = this.moodAt(h), k = 1 - Math.exp(-2.2 * dt), f = rgb(m.fogColor), a = rgb(m.ambient); U.uFog.value.x += (m.fog[0] - U.uFog.value.x) * k; U.uFog.value.y += (m.fog[1] * (1 - .62 * (this.dread ?? 0)) - U.uFog.value.y) * k; const F = U.uFogCol.value, A = U.uAmbient.value; F.x += (f[0] - F.x) * k; F.y += (f[1] - F.y) * k; F.z += (f[2] - F.z) * k; A.x += (a[0] - A.x) * k; A.y += (a[1] - A.y) * k; A.z += (a[2] - A.z) * k;
  }
  snapMood() { const m = this.moodAt(G.player.head); U.uFog.value.set(...m.fog); U.uFogCol.value.set(...rgb(m.fogColor)); U.uAmbient.value.set(...rgb(m.ambient)); if (this.env.sun) { U.uSunDir.value.set(...this.env.sun.dir).normalize(); U.uSunCol.value.set(...rgb(this.env.sun.color)).multiplyScalar(.6); } else U.uSunCol.value.set(0, 0, 0); }
}
import { RAPIER, HITS } from '../physics/physics.js';
const CASTW = HITS.castWorld, BULB = [[.16, 0, .05], [-.1, .02, .14], [-.06, -.02, -.16], [0, 0, 0]]; class RAY { constructor(o, d) { return new RAPIER.Ray({ x: o.x, y: o.y, z: o.z }, { x: d.x, y: d.y, z: d.z }); } }
/** Which sound a texture makes when you slap it. Extend freely. */
const SURF = [[/carpet|cloth|sofa|grass|moss|leaves|snow/, 'soft'], [/wood|door|plank|parquet|bark|crate|shelf/, 'wood'], [/metal|grate|steel|pipe|vent|shutter|locker|escalator|rust/, 'metal'], [/glass|crt/, 'glass'], [/dirt|mud|sand|gravel|path/, 'dirt'], [/tile|lino|marble|bath|terrazzo/, 'tile'], [/concrete|brick|plaster|rock|stone|asphalt/, 'stone'], [/water/, 'water'], [/cardboard|paper|poster/, 'paper']];
export function surfaceOf(t) { if (!t) return 'default'; for (const [re, s] of SURF) if (re.test(t)) return s; return 'default'; }
export function planeGeo(w, h) { return Geo.toBuffer({ p: [-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], u: [0, 0, 1, 0, 1, 1, 0, 1], c: Array(12).fill(1), i: [0, 1, 2, 0, 2, 3] }); }
