// Turns a headset, bare hands or mouse+keyboard into one shape: a head pose, two hand poses and a few buttons.
import * as THREE from 'three';
import { G } from './g.js';
const mkHand = (side) => ({ side, tracked: false, pos: new THREE.Vector3(), quat: new THREE.Quaternion(), grip: 0, trigger: 0, a: false, b: false, stick: new THREE.Vector2(), bare: false, pinch: 0, src: null });
// WebXR grips have -Z out of the thumb side of the fist; the game wants fingers to -Z and the back of the hand to +Y, as bare hands and the mouse give it.
const GRIP = [-1, 1].map((s) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -s * .5, s * .866), new THREE.Vector3(s, 0, 0), new THREE.Vector3(0, .866, .5))));
export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.keys = new Set(); this.pressed = new Set(); this.mouse = { dx: 0, dy: 0, l: false, r: false, lp: false, rp: false, lr: false, rr: false, wheel: 0 };
    this.head = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }; this.hands = [mkHand('left'), mkHand('right')]; this.locked = false; this.prev = [{}, {}];
    addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; if (['Space', 'Tab', 'KeyF'].includes(e.code)) e.preventDefault(); if (!e.repeat) this.pressed.add(e.code); this.keys.add(e.code); });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.mouse.l = this.mouse.r = false; });
    canvas.addEventListener('mousedown', (e) => { if (G.xr || !G.playing) return; if (!this.locked) { this.lock(); return; } if (e.button === 0) { this.mouse.l = this.mouse.lp = true; } if (e.button === 2) { this.mouse.r = this.mouse.rp = true; } });
    addEventListener('mouseup', (e) => { if (e.button === 0) { if (this.mouse.l) this.mouse.lr = true; this.mouse.l = false; } if (e.button === 2) { if (this.mouse.r) this.mouse.rr = true; this.mouse.r = false; } });
    addEventListener('mousemove', (e) => { if (this.locked || this.dragLook) { this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; } });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault()); canvas.addEventListener('wheel', (e) => { this.mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; G.events.emit('lock', this.locked); });
  }
  lock() { try { const p = this.canvas.requestPointerLock?.(); p?.catch?.(() => { this.noLock(); }); } catch { this.noLock(); } }
  noLock() { // embedded pages can refuse pointer lock: fall back to plain mouse movement
    this.dragLook = true; this.locked = true; G.events.emit('lock', true);
  }
  down(k) { return this.keys.has(k); }
  hit(k) { return this.pressed.has(k); }
  endFrame() { this.pressed.clear(); Object.assign(this.mouse, { dx: 0, dy: 0, lp: false, rp: false, lr: false, rr: false, wheel: 0 }); }
  readXR(frame, ref) {
    const vp = frame.getViewerPose(ref); if (vp) { const t = vp.transform; this.head.pos.copy(t.position); this.head.quat.copy(t.orientation); }
    for (const h of this.hands) h.seen = false;
    for (const s of frame.session.inputSources) {
      const h = this.hands[s.handedness === 'left' ? 0 : s.handedness === 'right' ? 1 : -1]; if (!h) continue;
      if (s.hand) { this.readBare(h, s, frame, ref); continue; }
      const p = s.gripSpace && frame.getPose(s.gripSpace, ref); if (!p) continue;
      h.src = s; h.bare = false; h.seen = true; h.pos.copy(p.transform.position); h.quat.copy(p.transform.orientation).multiply(GRIP[h.side === 'left' ? 0 : 1]);
      const gp = s.gamepad; if (gp) { h.trigger = gp.buttons[0]?.value ?? 0; h.grip = gp.buttons[1]?.value ?? 0; h.stick.set(gp.axes[2] ?? 0, gp.axes[3] ?? 0); h.a = !!gp.buttons[4]?.pressed; h.b = !!gp.buttons[5]?.pressed; }
    }
    for (const h of this.hands) h.tracked = h.seen;
  }
  readBare(h, s, frame, ref) {
    const J = (n) => { const j = s.hand.get(n); return j && frame.getJointPose?.(j, ref); };
    const w = J('wrist'), m = J('middle-finger-metacarpal') ?? w, k = J('middle-finger-phalanx-proximal'), tip = J('middle-finger-tip'), rt = J('ring-finger-tip'), it = J('index-finger-tip'), th = J('thumb-tip'); if (!w || !m) return;
    h.src = s; h.bare = true; h.seen = true; h.pos.copy(m.transform.position); h.quat.copy(m.transform.orientation);
    const d = (a, b) => Math.hypot(a.transform.position.x - b.transform.position.x, a.transform.position.y - b.transform.position.y, a.transform.position.z - b.transform.position.z);
    if (tip && rt && k) { const c = (d(tip, m) + d(rt, m)) / 2; h.grip = THREE.MathUtils.clamp((.115 - c) / .045, 0, 1); }
    if (it && th) { h.pinch = THREE.MathUtils.clamp((.05 - d(it, th)) / .03, 0, 1); h.trigger = h.pinch; h.grip = Math.max(h.grip, h.pinch); }
    h.stick.set(0, 0); h.a = h.b = false;
  }
  haptic(i, strength = .3, ms = 25) { try { this.hands[i].src?.gamepad?.hapticActuators?.[0]?.pulse(Math.min(1, strength), ms); } catch { /* not supported */ } }
}
