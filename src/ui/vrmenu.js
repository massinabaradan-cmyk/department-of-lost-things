// The pause menu inside a headset. B or Y hangs a board in front of you; press its lines with a fingertip.
// Alone, the round stands still meanwhile. With others it goes on, because nobody can stop their time.
import * as THREE from 'three';
import { G } from '../core/g.js';
import { mat } from '../render/psx.js';
import { canvasTexture } from '../render/textures.js';
import { planeGeo } from '../levels/builder.js';
import { draw } from './font.js';
import { setting } from './settings.js';
const W = 200, ROW = 25, TOP = 30, WIDE = .56, keep = (k, v) => { G.save.data.settings[k] = v; G.save.commit(); }, next = (l, x) => l[(l.indexOf(x) + 1) % l.length];
class VRMenu {
  constructor() { this.open = false; this.was = false; G.events.on('xr', () => this.close()); G.events.on('level:unload', () => this.close()); }
  rows() {
    const on = G.net?.online, busy = G.game && G.game.state.phase !== 'lobby', turn = setting('turn', 30), walk = setting('assist', false), gore = setting('gore', true);
    return [
      ['CARRY ON', () => this.close(), 0xd1373f],
      [`TURNING: ${turn ? `${turn} DEGREES` : 'SMOOTH'}`, () => keep('turn', next([30, 45, 0], turn))],
      [`LEFT STICK WALKS: ${walk ? 'ON' : 'OFF'}`, () => keep('assist', !walk)],
      [`GORE: ${gore ? 'ON' : 'OFF'}`, () => keep('gore', !gore)],
      ...(on && G.net.voiceReady ? [[`MICROPHONE: ${G.net.mic ? 'ON' : 'OFF'}`, () => { G.net.setMic(!G.net.mic).then(() => this.paint(), (e) => G.toast?.(e.message, 'warn')); }]] : []),
      ...(on ? [['LEAVE THE LOBBY', () => { this.close(); G.net.leave(); }]] : busy ? [['STOP THIS ROUND', () => { this.close(); G.game.alone(); }]] : []),
      ['LEAVE VR', () => { this.close(); G.engine.renderer.xr.getSession()?.end(); }],
    ];
  }
  paint() {
    if (!this.open) return; const l = this.list = this.rows(), H = TOP + l.length * ROW + 6; if (!this.cv || this.cv.height !== H) { this.cv = document.createElement('canvas'); this.cv.width = W; this.cv.height = H; this.build(H); } const c = this.cv.getContext('2d');
    c.fillStyle = '#241636'; c.fillRect(0, 0, W, H); c.fillStyle = '#e9d3a2'; c.fillRect(2, 2, W - 4, H - 4); const on = G.net?.online; draw(c, on ? 'MENU' : 'PAUSED', W / 2, 5, { align: 'center', bold: true, sx: 2, sy: 2, color: 0x241636 });
    l.forEach(([t, , col], i) => { const y = TOP + i * ROW; c.fillStyle = '#241636'; c.fillRect(8, y, W - 16, ROW - 4); c.fillStyle = col ? '#d1373f' : '#fff4dc'; c.fillRect(9, y + 1, W - 18, ROW - 7); draw(c, t, W / 2, y + 6, { align: 'center', bold: true, color: col ? 0xfff4dc : 0x241636 }); }); this.tex.needsUpdate = true;
  }
  build(H) {
    const old = this.mesh; this.tex = canvasTexture(this.cv); const m = this.mesh = new THREE.Mesh(planeGeo(WIDE, WIDE * H / W), mat(this.tex, { unlit: true, fog: 0, unique: true, double: true })); if (old) { m.position.copy(old.position); m.quaternion.copy(old.quaternion); m.scale.copy(old.scale); this.drop(old); } G.scene.add(m);
    this.pok = { object: m, w: WIDE, h: WIDE * H / W, menu: true, press: ({ uv }) => { const i = Math.floor(((1 - uv[1]) * H - TOP) / ROW), r = this.list[i]; if (!r) return; G.audio?.play('button_press', { pos: m.position }); r[1](); this.paint(); } }; G.interact.addPokable(this.pok);
  }
  drop(m) { G.interact.pokables.delete(this.pok); m.removeFromParent(); m.geometry.dispose(); }
  show() {
    if (this.open || !G.level || !G.playing) return; this.open = true; G.paused = !G.net?.online; this.cv = null; this.paint(); const p = G.player, S = p.size ?? 1, f = new THREE.Vector3(0, 0, -1).applyQuaternion(p.headQuat).setY(0); if (f.lengthSq() < .01) f.set(0, 0, -1); f.normalize();
    this.mesh.position.copy(p.head).addScaledVector(f, .5 * S); this.mesh.position.y -= .1 * S; this.mesh.rotation.set(0, Math.atan2(-f.x, -f.z), 0); this.mesh.scale.setScalar(S); G.audio?.play('ui_page', { vol: .4 });
  }
  close() { if (!this.open) return; this.open = false; G.paused = false; this.drop(this.mesh); this.mesh = null; this.cv = null; }
  update() {
    const b = G.xr && G.input.hands.some((h) => h.b); if (b && !this.was) { if (this.open) this.close(); else this.show(); } this.was = b;
    if (this.open && this.mesh.position.distanceTo(G.player.head) > 2.2 * (G.player.size ?? 1)) this.close();
  }
}
export function install() { return new VRMenu(); }
