// Rapier wrapper: groups, metadata per collider, sphere casts and the collide-and-slide solver.
import RAPIER from 'rapier';
import * as THREE from 'three';
export { RAPIER };
export const GRP = { WORLD: 1, PROP: 2, HELD: 4, HAND: 8, CREATURE: 16, SENSOR: 32, PLAYER: 64, QUERY: 128 };
export const groups = (is, hits) => ((is << 16) | hits) >>> 0;
export const HITS = {
  world: groups(GRP.WORLD, 0xffff), prop: groups(GRP.PROP, GRP.WORLD | GRP.PROP | GRP.HELD | GRP.HAND | GRP.CREATURE | GRP.PLAYER | GRP.QUERY),
  held: groups(GRP.HELD, GRP.WORLD | GRP.PROP | GRP.HELD | GRP.CREATURE | GRP.QUERY), hand: groups(GRP.HAND, GRP.PROP),
  body: groups(GRP.PLAYER, GRP.PROP), creature: groups(GRP.CREATURE, GRP.WORLD | GRP.PROP | GRP.HELD | GRP.HAND | GRP.PLAYER | GRP.QUERY),
  castWorld: groups(GRP.HAND, GRP.WORLD), castSolid: groups(GRP.QUERY, GRP.WORLD | GRP.PROP | GRP.CREATURE), castGrab: groups(GRP.QUERY, GRP.PROP | GRP.WORLD | GRP.HELD | GRP.CREATURE),
};
const Q0 = { x: 0, y: 0, z: 0, w: 1 }, tmp = new THREE.Vector3(), n = new THREE.Vector3();
export class Physics {
  static async load() { await RAPIER.init(); return new Physics(); }
  constructor() { this.meta = new Map(); this.balls = new Map(); this.reset(); this.pre = new Set(); }
  reset() { this.world?.free(); this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); this.meta.clear(); }
  ball(r) { if (!this.balls.has(r)) this.balls.set(r, new RAPIER.Ball(r)); return this.balls.get(r); }
  /** Attach info to a collider: { surface, climb, item, mech, creature, heavy }. */
  tag(c, meta) { this.meta.set(c.handle, { ...this.meta.get(c.handle), ...meta }); return c; }
  info(c) { return this.meta.get(c?.handle) ?? {}; }
  /** Static collider. shape: {box:[w,h,d]} | {cyl:[r,h]} | {ball:r} | {tri:{p,i}} | {hull:Float32Array}. body: attach to a rigid body instead. */
  collider(shape, pos = [0, 0, 0], quat = Q0, { meta = {}, grp = HITS.world, friction = .8, bounce = .1, density, mass, sensor = false, body = null } = {}) {
    const D = RAPIER.ColliderDesc; let d;
    if (shape.box) d = D.cuboid(shape.box[0] / 2, shape.box[1] / 2, shape.box[2] / 2); else if (shape.cyl) d = D.cylinder(shape.cyl[1] / 2, shape.cyl[0]); else if (shape.ball) d = D.ball(shape.ball);
    else if (shape.tri) d = D.trimesh(new Float32Array(shape.tri.p), new Uint32Array(shape.tri.i)); else if (shape.hull) d = D.convexHull(new Float32Array(shape.hull));
    d.setTranslation(...pos).setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w }).setCollisionGroups(grp).setFriction(friction).setRestitution(bounce).setSensor(sensor);
    if (density !== undefined) d.setDensity(density); if (mass !== undefined) d.setMass(mass);
    const c = this.world.createCollider(d, body ?? undefined); this.tag(c, meta); return c;
  }
  body(kind, pos, quat = Q0, { damp = .15, spin = .4, ccd = false } = {}) {
    const B = RAPIER.RigidBodyDesc, d = kind === 'dynamic' ? B.dynamic() : kind === 'kinematic' ? B.kinematicPositionBased() : B.fixed();
    d.setTranslation(pos.x ?? pos[0], pos.y ?? pos[1], pos.z ?? pos[2]).setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w }).setLinearDamping(damp).setAngularDamping(spin).setCcdEnabled(ccd);
    return this.world.createRigidBody(d);
  }
  remove(body) { if (!body) return; for (let i = 0; i < body.numColliders(); i++) this.meta.delete(body.collider(i).handle); this.world.removeRigidBody(body); }
  removeCollider(c) { this.meta.delete(c.handle); this.world.removeCollider(c, true); }
  /** Call once after creating static colliders, before querying them. */
  refresh() { this.world.timestep = 1e-5; this.world.step(); }
  step(dt) { const k = Math.max(1, Math.ceil(dt / (1 / 45))), h = dt / k; for (let i = 0; i < k; i++) { for (const f of this.pre) f(h); this.world.timestep = h; this.world.step(); } }
  /** Move a ball from a to b. Returns null or { t (0..1), pos, normal, collider, info }. */
  sweep(a, b, r, grp = HITS.castWorld, skip = null) {
    const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }; if (d.x * d.x + d.y * d.y + d.z * d.z < 1e-12) return null;
    const h = this.world.castShape(a, Q0, d, this.ball(r), 0, 1, false, undefined, grp, undefined, undefined, skip ?? undefined); if (!h) return null;
    return { t: h.time_of_impact, pos: new THREE.Vector3(a.x + d.x * h.time_of_impact, a.y + d.y * h.time_of_impact, a.z + d.z * h.time_of_impact), normal: new THREE.Vector3(h.normal1.x, h.normal1.y, h.normal1.z), collider: h.collider, info: this.info(h.collider) };
  }
  ray(a, dir, max = 50, grp = HITS.castWorld, skip = null) {
    const h = this.world.castRayAndGetNormal(new RAPIER.Ray(a, dir), max, true, undefined, grp, undefined, undefined, skip ?? undefined); if (!h) return null;
    const t = h.timeOfImpact; return { t, pos: new THREE.Vector3(a.x + dir.x * t, a.y + dir.y * t, a.z + dir.z * t), normal: new THREE.Vector3(h.normal.x, h.normal.y, h.normal.z), collider: h.collider, info: this.info(h.collider) };
  }
  /** True when nothing solid is between two points. */
  clear(a, b) { tmp.subVectors(b, a); const l = tmp.length(); if (l < .01) return true; tmp.divideScalar(l); return !this.world.castRay(new RAPIER.Ray(a, tmp), l - .02, true, undefined, HITS.castWorld); }
  overlap(p, r, f, grp = HITS.castGrab) { this.world.intersectionsWithShape(p, Q0, this.ball(r), (c) => { f(c, this.info(c)); return true; }, undefined, grp); }
  /**
   * Collide-and-slide for a rigid set of balls [{ off:[x,y,z], r }]. Mutates pos. Returns the contact normals it met.
   * Never tunnels: every metre is swept, then anything still overlapping is pushed out.
   */
  slide(pos, delta, balls, grp = HITS.castWorld, skip = null) {
    const rem = delta.clone(), hits = [], SK = .004, P = new THREE.Vector3(), E = new THREE.Vector3();
    for (let it = 0; it < 5 && rem.lengthSq() > 1e-10; it++) {
      let best = null; const len = rem.length();
      for (const b of balls) { P.set(pos.x + b.off[0], pos.y + b.off[1], pos.z + b.off[2]); E.copy(P).add(rem); const h = this.sweep(P, E, b.r, grp, skip); if (h && (!best || h.t < best.t)) best = h; }
      if (!best) { pos.add(rem); rem.set(0, 0, 0); break; }
      const t = Math.max(0, best.t - SK / len); pos.addScaledVector(rem, t); rem.multiplyScalar(1 - t);
      n.copy(best.normal); const into = rem.dot(n); if (into < 0) rem.addScaledVector(n, -into * 1.0005);
      // in a crease, only the shared direction is free
      for (const h of hits) if (h.normal.dot(n) < .98 && rem.dot(h.normal) < -1e-5) { const c = h.normal.clone().cross(n); if (c.lengthSq() > 1e-6) { c.normalize(); rem.copy(c.multiplyScalar(rem.dot(c))); } else rem.set(0, 0, 0); }
      hits.push(best);
    }
    this.unstick(pos, balls, grp, skip); return hits;
  }
  unstick(pos, balls, grp = HITS.castWorld, skip = null) {
    for (let k = 0; k < 4; k++) {
      let moved = false;
      for (const b of balls) {
        P2.set(pos.x + b.off[0], pos.y + b.off[1], pos.z + b.off[2]); const h = this.world.projectPoint(P2, false, undefined, grp, undefined, undefined, skip ?? undefined); if (!h) continue;
        n.set(P2.x - h.point.x, P2.y - h.point.y, P2.z - h.point.z); const d = n.length();
        if (h.isInside) { if (d > .6 || d < 1e-6) continue; pos.addScaledVector(n, -(d + b.r) / d); moved = true; } else if (d < b.r - .001 && d > 1e-6) { pos.addScaledVector(n, (b.r - d) / d); moved = true; }
      }
      if (!moved) return true;
    }
    return false;
  }
}
const P2 = new THREE.Vector3();
