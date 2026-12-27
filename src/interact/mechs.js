// Doors, levers, buttons, valves, drawers: things that are fixed to the building but move.
// Every one has a value, can be grabbed by either hand, works on desktop with a tap, and syncs by id.
import * as THREE from 'three';
import { G } from '../core/g.js';
import { HITS } from '../physics/physics.js';
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export class Mech {
  constructor(o) { this.isMech = true; this.value = 0; this.vel = 0; this.hand = null; this.count = 0; this.locked = false; Object.assign(this, o); this.object ??= new THREE.Group(); this.wp = v(); this.wq = new THREE.Quaternion(); }
  /** Kinematic body that follows `part` (a child Object3D). shapes as in Physics.collider, in the part's space. */
  bind(part, shapes, meta = {}) {
    part.updateWorldMatrix(true, false); part.getWorldPosition(this.wp); part.getWorldQuaternion(this.wq); this.part = part; this.body = G.physics.body('kinematic', this.wp, this.wq);
    for (const s of shapes) G.physics.collider(s, s.at ?? [0, 0, 0], s.rot ? new THREE.Quaternion().setFromEuler(new THREE.Euler(...s.rot)) : undefined, { body: this.body, meta: { mech: this, surface: this.surface ?? 'metal', ...meta, ...(s.meta ?? {}) }, friction: .9 });
  }
  follow() { if (!this.body) return; this.part.updateWorldMatrix(true, false); this.part.getWorldPosition(this.wp); this.part.getWorldQuaternion(this.wq); this.body.setNextKinematicTranslation(this.wp); this.body.setNextKinematicRotation(this.wq); }
  grabStart(h, p) { this.hand = h; this.grabP = p.clone(); this.touched(); } grabMove() {} grabEnd() { this.hand = null; this.sync(); } tap() {} update(dt) { this.follow(dt); }
  touched() { this.lastTouch = G.time; }
  sync() { G.net?.sendMech?.(this); }
  get state() { return { v: this.value, n: this.count }; }
  /** Called for a state that arrived from another player. Callbacks do run, with remote = true. */
  setState(s) { this.netV = s.v; if (s.n !== undefined && s.n !== this.count) { this.count = s.n; this.fire(true); } }
  fire() {}
  sound(name, o = {}) { G.audio?.play(name, { pos: this.wp, ...o }); }
}
/** Hinged door. value = angle in radians, may be negative when it swings both ways. */
export class Door extends Mech {
  constructor(o) { super({ max: 1.9, both: true, latch: true, w: 1, h: 2.1, thick: .06, mass: 1, ...o }); this.object.position.set(...this.at); this.object.rotation.y = this.yaw ?? 0; this.pivot = new THREE.Group(); this.pivot.position.set(-this.w / 2, 0, 0); this.object.add(this.pivot); this.pivot.add(this.leaf); this.leaf.position.set(this.w / 2, 0, 0); this.value = this.open ?? 0; this.pivot.rotation.y = this.value; }
  start() { this.bind(this.leaf, [{ box: [this.w - .02, this.h - .02, this.thick], at: [0, this.h / 2, 0] }]); this.follow(); }
  get closed() { return Math.abs(this.value) < .03; }
  local(p) { return this.object.worldToLocal(p.clone()); }
  angleOf(p) { const l = this.local(p); return Math.atan2(-l.z, l.x + this.w / 2); }
  canGrab(h) { if (this.locked) { this.rattle(h); return !!this.unlockWith?.(h); } return true; }
  rattle() { if (G.time - (this.rt ?? -9) < .5) return; this.rt = G.time; this.shake = .3; this.sound('door_locked'); G.events.emit('door:locked', this); this.onLocked?.(this); }
  unlock(by) { if (!this.locked) return; this.locked = false; this.count++; this.sound('door_unlock'); G.events.emit('door:unlock', { door: this, by }); this.onUnlock?.(this); this.sync(); }
  fire() { if (this.locked) { this.locked = false; this.sound('door_unlock'); this.onUnlock?.(this); } }
  grabStart(h, p) { super.grabStart(h, p); this.a0 = this.angleOf(p) - this.value; this.sound('door_handle'); }
  grabMove(h) { const a = this.angleOf(h.pos) - this.a0; this.want = clamp(a, this.both ? -this.max : 0, this.max); this.touched(); }
  grabEnd(h) { super.grabEnd(h); this.want = undefined; }
  tap() { if (this.locked) return this.rattle(); const l = this.local(G.player.head); this.auto = this.closed ? (this.both ? Math.sign(l.z || 1) : 1) * this.max * .82 : 0; this.touched(); this.sync(); }
  /** Shoved by a hand or a body at world point p. */
  push(p, dir, k = 1) { if (this.locked) { if (dir.length() > .03) this.rattle(); return; } if (this.latch && this.closed && !this.auto) { if (k < 3) return; this.sound('door_slam'); G.noise?.(this.wp, 1); } const n = v(0, 0, 1).applyQuaternion(this.pivot.getWorldQuaternion(new THREE.Quaternion())), l = this.local(p), arm = clamp((l.x + this.w / 2) / this.w, .15, 1); this.vel += clamp(dir.dot(n) * 26 * arm, -1.6, 1.6) / this.mass * k * .5; this.touched(); }
  update(dt) {
    const before = this.value; if (this.netV !== undefined && !this.hand) { this.value = damp(this.value, this.netV, 12, dt); if (Math.abs(this.value - this.netV) < .004) this.netV = undefined; }
    if (this.want !== undefined) { this.vel = clamp((this.want - this.value) / Math.max(dt, .008), -7, 7); } else if (this.auto !== undefined) { this.vel = clamp((this.auto - this.value) * 7, -4.2, 4.2); if (Math.abs(this.auto - this.value) < .02) { this.auto = undefined; this.vel = 0; } } else { this.vel *= Math.exp(-1.8 * dt); if (this.closer) this.vel -= this.value * this.closer * dt; if (Math.abs(this.value) < .09 && Math.abs(this.vel) < .8) this.vel -= this.value * 30 * dt; }
    this.value += this.vel * dt; const lo = this.both ? -this.max : 0; if (this.value > this.max) { if (this.vel > 1.5) this.sound('door_bump'); this.value = this.max; this.vel *= -.25; } if (this.value < lo) { this.value = lo; this.vel *= -.25; }
    if (this.latch && before * this.value <= 0 && Math.abs(before) > .001 && !this.hand && this.auto === undefined) { this.value = 0; if (Math.abs(this.vel) < 3.5) this.vel = 0; this.sound(Math.abs(before) > .05 ? 'door_slam' : 'door_close'); this.sync(); } else if (Math.abs(before) < .03 !== Math.abs(this.value) < .03) { this.sound(Math.abs(this.value) < .03 ? 'door_close' : 'door_open'); if (Math.abs(this.value) >= .03) this.onOpen?.(this); this.sync(); }
    if (Math.abs(this.vel) > .35 && G.time - (this.ct ?? 0) > .35 + Math.random() * .3) { this.ct = G.time; this.sound('door_creak', { vol: clamp(Math.abs(this.vel) * .22, .05, .5), rate: .8 + Math.random() * .4 }); }
    this.shake = Math.max(0, (this.shake ?? 0) - dt); this.pivot.rotation.y = this.value + (this.shake ? Math.sin(G.time * 70) * .012 * this.shake * 3 : 0);
    if (Math.abs(this.vel) > .05 && G.time - (this.st ?? 0) > .1 && G.time - (this.lastTouch ?? -9) < 4 && this.netV === undefined) { this.st = G.time; this.sync(); } this.follow();
  }
}
/** Anything that slides: shutters (axis y), drawers (axis z), sliding doors (axis x). value 0..1. */
export class Slide extends Mech {
  constructor(o) { super({ axis: [0, 1, 0], travel: 2, sag: 0, friction: 3, ...o }); this.object.position.set(...this.at); this.object.rotation.y = this.yaw ?? 0; this.object.add(this.leaf); this.home = this.leaf.position.clone(); this.ax = v(...this.axis).normalize(); this.value = this.open ?? 0; this.place(); }
  start() { this.bind(this.leaf, this.shapes); this.follow(); }
  place() { this.leaf.position.copy(this.home).addScaledVector(this.ax, this.value * this.travel); }
  along(p) { return this.object.worldToLocal(p.clone()).dot(this.ax) / this.travel; }
  canGrab(h) { if (this.locked) { if (this.unlockWith?.(h)) return true; this.sound('door_locked'); this.onLocked?.(this); return false; } return true; }
  unlock() { if (!this.locked) return; this.locked = false; this.count++; this.sound('door_unlock'); this.onUnlock?.(this); this.sync(); } fire() { if (this.locked) { this.locked = false; this.onUnlock?.(this); } }
  grabStart(h, p) { super.grabStart(h, p); this.a0 = this.along(p) - this.value; this.auto = undefined; }
  grabMove(h) { this.want = clamp(this.along(h.pos) - this.a0, 0, 1); this.touched(); } grabEnd(h) { super.grabEnd(h); this.want = undefined; }
  tap() { if (this.locked) { this.sound('door_locked'); this.onLocked?.(this); return; } this.auto = this.nudge ? Math.min(1, this.value + this.nudge) : this.value < .5 ? 1 : 0; this.touched(); this.sync(); }
  push() {}
  update(dt) {
    const b = this.value; if (this.netV !== undefined && !this.hand) { this.value = damp(this.value, this.netV, 12, dt); if (Math.abs(this.value - this.netV) < .004) this.netV = undefined; }
    if (this.want !== undefined) this.vel = clamp((this.want - this.value) / Math.max(dt, .008), -5, 5); else if (this.auto !== undefined) { this.vel = clamp((this.auto - this.value) * 6, -1.6, 1.6); if (Math.abs(this.auto - this.value) < .01) this.auto = undefined; } else { this.vel *= Math.exp(-this.friction * dt); if (this.sag && this.value < .93) this.vel -= this.sag * dt; }
    this.value += this.vel * dt; if (this.value <= 0 || this.value >= 1) { if (Math.abs(this.vel) > .3 && b > 0 && b < 1) this.sound(this.endSound ?? 'slide_end', { vol: clamp(Math.abs(this.vel) * .4, .1, .8) }); this.value = clamp(this.value, 0, 1); this.vel = 0; }
    if (b < .5 !== this.value < .5) { this.count2 = (this.count2 ?? 0) + 1; if (this.value >= .5) this.onOpen?.(this); else this.onClose?.(this); }
    if (Math.abs(this.vel) > .12 && G.time - (this.ct ?? 0) > .16) { this.ct = G.time; this.sound(this.moveSound ?? 'slide_move', { vol: clamp(Math.abs(this.vel) * .25, .05, .4), rate: .85 + Math.random() * .3 }); }
    if (Math.abs(this.value - (this.sv ?? 0)) > .004 && G.time - (this.st ?? 0) > .1 && this.netV === undefined && G.time - (this.lastTouch ?? -9) < 4) { this.st = G.time; this.sv = this.value; this.sync(); } this.place(); this.follow();
  }
}
/** Lever: value 0 (up) .. 1 (down). Wall-mounted by default, floor: true stands on the ground. onPull(remote) when it reaches the bottom; spring returns it. */
export class Lever extends Mech {
  constructor(o) { super({ spring: true, a0: o.floor ? -.75 : .35, a1: o.floor ? .85 : 2.15, len: .42, ...o }); this.object.position.set(...this.at); this.object.rotation.y = this.yaw ?? 0; this.object.add(this.arm); this.arm.rotation.x = this.a0; }
  start() { this.bind(this.arm, [{ box: [.07, this.len, .07], at: [0, this.len / 2, 0] }, { ball: .065, at: [0, this.len, 0] }]); }
  angleOf(p) { const l = this.object.worldToLocal(p.clone()).sub(this.arm.position); return Math.atan2(l.z, l.y); }
  grabMove(h) { this.want = clamp((this.angleOf(h.pos) - this.a0) / (this.a1 - this.a0), 0, 1); this.touched(); } grabEnd(h) { super.grabEnd(h); this.want = undefined; }
  tap() { if (this.auto === undefined && this.value < .5) { this.auto = 1; this.touched(); } else if (!this.spring) this.auto = 0; }
  fire(remote) { if (remote) this.auto = 1; this.sound('lever_clunk'); this.onPull?.(remote, this); }
  update(dt) {
    const b = this.value; if (this.want !== undefined) this.value = damp(b, this.want, 22, dt); else if (this.auto !== undefined) { this.value = damp(b, this.auto, 9, dt); if (Math.abs(this.value - this.auto) < .02) { this.value = this.auto; this.auto = undefined; } } else if (this.spring && this.value > 0) this.value = Math.max(0, this.value - dt * 1.4); else if (this.netV !== undefined) { this.value = damp(b, this.netV, 10, dt); }
    if (this.armed !== false && this.value > .9) { this.armed = false; this.count++; this.fire(false); this.sync(); G.input.haptic(this.hand?.i ?? 1, .8, 40); } else if (this.value < .5 && this.armed === false && this.auto !== 1) { this.armed = true; if (!this.spring) { this.onRelease?.(this); this.sound('lever_clunk', { rate: 1.2 }); } }
    if (this.want !== undefined && Math.floor(b * 8) !== Math.floor(this.value * 8)) this.sound('lever_tick', { vol: .4 }); this.arm.rotation.x = this.a0 + (this.a1 - this.a0) * this.value; this.follow();
  }
  setState(s) { if (s.n !== this.count) { this.count = s.n; this.armed = false; this.fire(true); } else if (!this.spring) this.netV = s.v; }
}
/** Push button. Give it a cap mesh; pressed by poking or by clicking. */
export class Button extends Mech {
  constructor(o) { super({ w: .16, h: .16, travel: .03, cool: .35, ...o }); this.object.position.set(...this.at); this.object.rotation.set(this.pitch ?? 0, this.yaw ?? 0, 0, 'YXZ'); this.object.add(this.cap); this.z0 = this.cap.position.z; this.pok = { object: this.cap, w: this.w, h: this.h, press: () => this.press() }; }
  start() { G.interact.addPokable(this.pok); this.object.updateWorldMatrix(true, false); this.object.getWorldPosition(this.wp); }
  press() { if (this.disabled || G.time - (this.pt ?? -9) < this.cool) { if (this.disabled) this.sound('button_dead'); return; } this.pt = G.time; this.count++; this.fire(false); this.sync(); }
  tap() { this.press(); } fire(remote) { this.pt = G.time; this.sound(this.noise ?? 'button_press'); this.onPress?.(remote, this); }
  update(dt) { const on = G.time - (this.pt ?? -9) < .14 ? 1 : 0; this.value = damp(this.value, on, 30, dt); this.cap.position.z = this.z0 - this.travel * this.value; }
}
/** Valve or wheel: turns about its own Z. value 0..1 over `turns`. */
export class Valve extends Mech {
  constructor(o) { super({ turns: 2, r: .2, ...o }); this.object.position.set(...this.at); this.object.rotation.set(this.pitch ?? 0, this.yaw ?? 0, 0, 'YXZ'); this.object.add(this.wheel); }
  start() { this.bind(this.wheel, [{ cyl: [this.r, .07], rot: [Math.PI / 2, 0, 0] }]); }
  ang(p) { const l = this.object.worldToLocal(p.clone()).sub(this.wheel.position); return Math.atan2(l.y, l.x); }
  grabStart(h, p) { super.grabStart(h, p); this.last = this.ang(h.pos); }
  grabMove(h) { let d; if (G.xr) { const a = this.ang(h.pos); d = a - this.last; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; this.last = a; } else d = -2.6 * G.dt; this.turn(-d); }
  tap() { this.spin = this.tapSpin ?? 1; this.touched(); }
  turn(d) { const b = this.value, n = this.value + d / (this.turns * Math.PI * 2); this.value = this.wrap ? (n < 0 && this.wrap === 'up' ? 0 : (n % 1 + 1) % 1) : clamp(n, 0, 1); if (this.wrap && Math.abs(this.value - b) > .5) this.onWrap?.(this); this.touched(); if (Math.floor(b * this.turns * 8) !== Math.floor(this.value * this.turns * 8)) { this.sound('valve_tick', { rate: .9 + this.value * .3 }); if (this.hand) G.input.haptic(this.hand.i, .25, 10); } if (!this.wrap && b < 1 && this.value >= 1) { this.count++; this.sound('valve_done'); this.onOpen?.(false, this); this.sync(); } this.onTurn?.(this.value, this); }
  fire(remote) { this.value = 1; this.onOpen?.(remote, this); }
  update(dt) { if (this.spin > 0) { this.spin -= dt * .7; this.turn(dt * 4); } if (this.netV !== undefined && !this.hand) { this.value = this.wrap && Math.abs(this.netV - this.value) > .5 ? this.netV : damp(this.value, this.netV, 8, dt); this.onTurn?.(this.value, this); if (Math.abs(this.netV - this.value) < .004) this.netV = undefined; } else if (Math.abs(this.value - (this.sv ?? 0)) > .01 && G.time - (this.st ?? 0) > .12) { this.st = G.time; this.sv = this.value; this.sync(); } this.wheel.rotation.z = -this.value * this.turns * Math.PI * 2; this.follow(); }
}
