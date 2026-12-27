// What a clerk sees that is not in the room: a crosshair, one line of help, slips of paper, and the luggage tag with today's work.
// On a monitor these are small canvases; in a headset the same tag hangs from the left wrist and the slips slide out of it.
import * as THREE from 'three';
import { G } from '../core/g.js';
import { CFG } from '../core/config.js';
import { rng, hash } from '../core/events.js';
import { mat } from '../render/psx.js';
import { canvasTexture } from '../render/textures.js';
import { planeGeo } from '../levels/builder.js';
import { MONSTERS } from '../round/monsters.js';
import { draw, measure, wrap, fit } from './font.js';
import { applySettings, setting } from './settings.js';
const C = { manila: 0xe8cfa0, ink: 0x1e1b2e, red: 0xd1373f, mint: 0x9fd3b8, mustard: 0xd9a521, violet: 0x5b4b8a, pink: 0xf2a7b5, coral: 0xe2664f, teal: 0x2f7f86 };
const hex = (n) => '#' + n.toString(16).padStart(6, '0'), cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const placeName = () => G.level?.name ?? '';
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------------------------------------------------------------- mittens for a crosshair
const MITT = { open: '....oo.oo....... ...ommommoo..... ...ommommommo... ...ommommommo... ...ommommommo... .oommommommo.... ommommmmmmmo.... ommmmmmmmmmo.... .ommmmmmmmmo.... ..ommmmmmmmo.... ...ommmmmmo..... ...orrrrrro..... ...orrrrrro..... ....oooooo......', press: '.....oo......... ....ommo........ ....ommo........ ....ommo........ ....ommooooo.... .oooommommomo... ommommmmmmmmo... ommmmmmmmmmmo... .ommmmmmmmmmo... ..ommmmmmmmo.... ...ommmmmmo..... ...orrrrrro..... ...orrrrrro..... ....oooooo......', shut: '................ ................ ................ ...ooooooo...... ..ommommommo.... .oommommommmo... ommommmmmmmmo... ommmmmmmmmmmo... .ommmmmmmmmmo... ..ommmmmmmmo.... ...ommmmmmo..... ...orrrrrro..... ...orrrrrro..... ....oooooo......', dot: '................ ................ ................ ................ ................ ................ ......oo........ .....ommo....... .....ommo....... ......oo........' };
function mitten(c, kind, x, y, col) { MITT[kind].split(' ').forEach((row, j) => [...row].forEach((k, i) => { if (k === '.') return; c.fillStyle = hex(k === 'o' ? C.ink : k === 'r' ? C.red : col); c.fillRect(x + i, y + j, 1, 1); })); }
const VERB = { Door: 'Open', Slide: 'Pull', Lever: 'Pull the lever', Button: 'Press', Valve: 'Turn' };
function prompt(it, held) {
  if (held) return held.isMech ? '' : it?.said > 3 ? held.use ? `E  use ${held.def?.name ?? 'it'}` : '' : `${held.use ? 'E use it.  ' : ''}CLICK let go.  HOLD CLICK throw`;
  if (!it) return ''; const t = it.target; if (t.press) return t.screen ? '' : `CLICK  ${t.label ?? 'Press'}`; if (t.isMech) { const k = t.constructor.name; return `E  ${t.label ?? (t.locked ? 'Locked' : k === 'Door' && !t.closed ? 'Close' : VERB[k] ?? 'Use')}`; } return `CLICK  ${t.def?.name ?? 'Take it'}${t.mass > 40 ? ', with both hands' : ''}`;
}

// ---------------------------------------------------------------- slips and the tag, as pictures
const KIND = { good: C.mint, ok: C.mint, money: C.mustard, bad: C.coral, warn: C.coral, no: C.coral, misplaced: C.coral, grade: C.violet, secret: C.violet, info: C.pink };
/** A torn slip with a coloured edge. */
export function slip(text, kind = 'info') {
  const W = 176, o = { bold: true }, rows = wrap(text, W - 26, o).slice(0, 5), h = 13 + rows.length * 11, v = cv(W, h), c = v.getContext('2d'), r = rng(hash(text)); c.fillStyle = hex(0xfaf0d8); c.fillRect(0, 0, W, h); c.fillStyle = hex(KIND[kind] ?? C.pink); c.fillRect(0, 0, 12, h); c.fillStyle = hex(C.ink); for (let y = 5; y < h - 3; y += 6) c.fillRect(5, y, 2, 2); c.fillStyle = hex(0xe0cfa8); c.fillRect(12, h - 2, W, 1); rows.forEach((l, i) => draw(c, l, 18, 7 + i * 11, { ...o, color: C.ink }));
  let d = 1; for (let y = 0; y < h; y++) { d = Math.max(0, Math.min(4, d + r.int(-1, 1))); c.clearRect(W - d, y, d, 1); } return v;
}
/** Everything the tag says, gathered in one place. */
export function facts() {
  const R = G.game, s = R?.state, out = { name: G.save?.data?.name ?? 'Monkey', place: placeName(), rows: [], time: '', note: '', foot: '' }; if (!s) return out; const T = G.level?.tasks ?? [], live = R.live, mon = R.iAmMonster;
  if (s.phase === 'lobby') { out.title = 'Break time'; out.note = 'Pull the red START lever when everybody is here.'; } else if (mon) { out.title = MONSTERS[s.type].name; out.note = MONSTERS[s.type].abilities.join('. '); out.rows = s.crew.map((id) => ({ text: R.name(id), done: R.lost(id) })); } else { out.title = s.phase === 'escape' ? 'Get out' : `Repair ${s.need}`; out.rows = T.filter((t) => (s.phase === 'escape' ? t.final : !t.final)).map((t) => ({ text: t.name + (t.steps > 1 && s.prog[t.id] && !s.done.includes(t.id) ? ` ${s.prog[t.id]}/${t.steps}` : ''), hint: s.phase === 'escape' ? t.hint : '', done: s.done.includes(t.id) })); }
  if (live) { out.time = clock(s.t); out.late = s.t < 45; out.foot = `${R.alive().length} left`; } return out;
}
const TW = 132, TH = 216;
function drawTag(c, f) {
  c.clearRect(0, 0, TW, TH); const body = (g, k) => { c.fillStyle = hex(k); c.beginPath(); for (let y = g; y < TH - g; y++) { const s = Math.max(0, 22 - y); c.rect(g + s, y, TW - 2 * g - 2 * s, 1); } c.fill(); }; body(0, 0x9a7048); body(1, C.manila); c.fillStyle = hex(0xf6e4bc); c.fillRect(24, 1, TW - 48, 1); c.fillStyle = hex(C.red); c.beginPath(); c.arc(TW / 2, 14, 8, 0, 7); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(TW / 2, 14, 4, 0, 7); c.fill(); c.globalCompositeOperation = 'source-over';
  const d = c.getImageData(0, 0, TW, 26), q = d.data; for (let i = 3; i < q.length; i += 4) q[i] = q[i] > 127 ? 255 : 0; c.putImageData(d, 0, 0);
  const m = 8, W = TW - 16, rule = (y) => { c.fillStyle = hex(0xb98a5a); c.fillRect(m, y, W, 1); }; let y = 27; const nm = wrap(f.name, W, { bold: true }).slice(0, 2); for (const l of nm) { draw(c, l, TW / 2, y, { bold: true, align: 'center', color: C.ink }); y += 10; } draw(c, fit(f.place, W), TW / 2, y, { align: 'center', color: 0x6a4a58 }); y += 11; rule(y); y += 5;
  const low = TH - 26; if (f.title) { const o = measure(f.title, { bold: true, sy: 2 }) <= W ? { bold: true, sy: 2 } : { bold: true }; for (const l of wrap(f.title, W, o).slice(0, 2)) { draw(c, l, m, y, { ...o, color: C.red }); y += 8 * (o.sy ?? 1) + 2; } y += 2; }
  for (const r of f.rows) { if (y > low - 12) break; c.fillStyle = hex(C.ink); c.fillRect(m, y, 9, 9); c.fillStyle = hex(r.done ? C.mint : 0xf6e4bc); c.fillRect(m + 1, y + 1, 7, 7); if (r.done) draw(c, '✓', m + 1, y, { color: C.ink }); const ls = wrap(r.text, W - 13, { bold: true }).slice(0, 3); for (const l of ls) { draw(c, l, m + 13, y + 1, { bold: true, color: r.done ? 0x8a6a58 : C.ink }); if (r.done) { c.fillStyle = hex(0x8a6a58); c.fillRect(m + 13, y + 4, measure(l, { bold: true }), 1); } y += 10; } if (r.hint && !r.done) for (const l of wrap(r.hint, W - 13).slice(0, 2)) { if (y > low - 9) break; draw(c, l, m + 13, y, { color: 0x5a3a5a }); y += 9; } y += 3; }
  if (f.note) for (const l of wrap(f.note, W)) { if (y > low - 8) break; draw(c, l, m, y, { color: 0x5a3a5a }); y += 9; }
  rule(TH - 24); draw(c, f.foot, m, TH - 18, { bold: true, sy: 1, color: C.ink }); draw(c, f.time, TW - m, TH - 18, { bold: true, align: 'right', color: f.late ? C.red : C.ink });
}

class UI {
  constructor() {
    const root = document.getElementById('ui'), hud = this.hud = document.createElement('div'); hud.id = 'hud'; hud.setAttribute('aria-hidden', 'true'); root.append(hud); const add = (cl, w, h) => { const c = cv(w, h); c.className = cl; hud.append(c); return c; };
    this.cross = add('cross', 16, 14); this.line = add('line', 8, 13); this.way = add('way', 8, 15); this.ruler = add('ruler', 52, 9); this.tag = add('tag', TW, TH); this.tagCtx = this.tag.getContext('2d', { willReadFrequently: true }); this.slips = document.createElement('div'); this.slips.className = 'slips'; hud.append(this.slips); this.load = document.createElement('div'); this.load.id = 'loading'; this.load.setAttribute('role', 'status'); this.load.hidden = true; root.append(this.load); this.loadCv = cv(300, 20); this.load.append(this.loadCv);
    this.key = {}; this.vr = null; this.grabs = 0; this.fov = CFG.render.fov; this.live = []; applySettings(); const E = G.events; G.toast ??= (text, kind) => E.emit('game:toast', { text, kind });
    E.on('save:change', () => applySettings()); E.on('xr', () => { applySettings(); this.fresh = null; }); E.on('game:toast', (t) => this.toast(typeof t === 'string' ? { text: t } : t ?? {})); E.on('item:grab', () => { this.grabs++; });
    E.on('level:loading', ({ id }) => { this.loading = { text: id === 'lobby' ? 'Back to the break room' : id === 'park' ? 'Climbing the fence of Talltown' : 'Unlocking the Glove Works', p: 0, t: performance.now() }; this.showLoading(); }); E.on('level:progress', (p) => { if (this.loading) { this.loading.p = p; this.showLoading(); } }); E.on('level:ready', () => { this.loading = null; this.showLoading(); });
    const arrows = { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD' }; addEventListener('keydown', (e) => { const k = arrows[e.code]; if (k && G.input.locked) { G.input.keys.add(k); e.preventDefault(); } }); addEventListener('keyup', (e) => { const k = arrows[e.code]; if (k) G.input.keys.delete(k); });
  }
  // ------------------------------------------------------------ every frame
  update(dt) {
    const I = G.input, p = G.player, on = !!G.level && G.playing && !G.xr && I.locked && !G.menu?.open; this.hud.classList.toggle('on', on); if (G.xr) this.turnSmooth(dt); this.results(); if (on) { this.aim(dt); this.guide(); } this.lean(on, dt); this.blinkers(dt, p);
    const tab = on && I.down('Tab'); this.tag.classList.toggle('up', tab); if (tab || G.xr) this.write(); if (G.xr && G.playing) this.wrist(dt); else if (this.vr) this.vr.root.visible = false;
    for (const s of [...this.live]) { s.t += dt; if (s.t > s.life) { s.el.classList.add('gone'); if (s.t > s.life + .4) this.drop(s); } }
  }
  aim() {
    const X = G.interact, held = X.hold[1] ?? X.hold[0], poke = X.seenPoke, seen = X.seen, target = poke ?? seen, kind = held ? 'shut' : poke ? 'press' : seen ? 'open' : 'dot', body = G.save?.data?.look?.body ?? C.manila, key = kind + body; if (key !== this.key.cross) { this.key.cross = key; const c = this.cross.getContext('2d'); c.clearRect(0, 0, 16, 14); mitten(c, kind, 0, 0, kind === 'dot' ? 0xfff4dc : body); this.cross.dataset.kind = kind; }
    const s = held ? prompt({ said: this.grabs }, held) : prompt(target); if (s !== this.key.line) { this.key.line = s; const w = s ? measure(s, { bold: true }) + 10 : 1; this.line.width = w; this.line.style.width = `calc(${w} * var(--dot))`; if (s) { const c = this.line.getContext('2d'); c.fillStyle = hex(C.ink); c.fillRect(0, 0, w, 13); c.fillStyle = hex(C.manila); c.fillRect(1, 1, w - 2, 11); draw(c, s, 5, 3, { bold: true, color: C.ink }); } this.line.style.visibility = s ? '' : 'hidden'; }
    const n = Math.round(X.charge * 24); if (n !== this.key.n) { this.key.n = n; this.ruler.style.visibility = n > 3 ? '' : 'hidden'; const c = this.ruler.getContext('2d'); c.fillStyle = hex(C.ink); c.fillRect(0, 0, 52, 9); c.fillStyle = hex(0xf3d98a); c.fillRect(1, 1, 50, 7); c.fillStyle = hex(n >= 24 ? C.red : C.coral); c.fillRect(2, 2, n * 2, 5); c.fillStyle = hex(C.ink); for (let i = 1; i < 12; i++) c.fillRect(1 + i * 4, i % 3 ? 5 : 3, 1, i % 3 ? 3 : 5); }
  }
  /** What to do next, and which way that is: one strip at the top of the view. Settings can take it away. */
  next() {
    const R = G.game, s = R?.state, L = G.level, p = G.player.head; if (!s || !L || s.place !== G.levelId) return null; const left = `${clock(s.t)}  `; if (s.phase === 'lobby') return ['Pull the red lever to start', L.starter]; if (s.phase === 'count') return [`Starting in ${Math.ceil(s.t)}`, null]; if (s.phase === 'results') return null;
    if (R.ghosting) return [`${left}Watching ${R.watching ? R.name(R.watching) : 'the others'}. CLICK for the next`, null];
    if (R.iAmMonster) { if (s.phase === 'prep') return [`The cage opens in ${Math.ceil(s.t)}`, null]; const w = Math.ceil(R.ready.charge - G.time); if (R.alarm) return [`${left}Something broke, over there`, R.alarm.pos]; return [`${left}${R.alive().length} left.  ${s.type === 'paul' ? (R.pose ? 'You are a sign. LEFT CLICK pounce' : 'RIGHT CLICK be a sign, or use a staff door') : w > 0 ? `Charge in ${w}` : 'RIGHT CLICK charge'}`, s.phase === 'escape' ? L.exit : null]; }
    if (s.phase === 'escape') { if (s.gate >= 1) return [`${left}RUN. ${L.words?.run ?? 'Out through the loading bay'}`, L.exit]; const b = L.tasks.filter((t) => t.final && !s.done.includes(t.id)).sort((a, c) => a.pos.distanceTo(p) - c.pos.distanceTo(p))[0]; return b ? [`${left}Throw the ${b.name.toLowerCase()}`, b.pos] : [`${left}${L.words?.gate ?? 'The shutter is starting'}`, L.exit]; }
    const t = L.tasks.filter((x) => !x.final && !s.done.includes(x.id)).sort((a, c) => a.pos.distanceTo(p) - c.pos.distanceTo(p))[0]; if (!t) return null; const n = `${s.done.length}/${s.need}  `; return t.pos.distanceTo(p) < 3.2 ? [`${left}${n}${t.hint}`, null] : [`${left}${n}${t.name}`, t.pos];
  }
  /** The end of a round, big, for everybody: on the screen, or on a board in front of a headset. */
  results() {
    const s = G.game?.state, r = s?.phase === 'results' ? s.result : null, k = r ? s.trip : 0; if (k === this.key.end) return; this.key.end = k; this.endCv?.remove(); if (this.endBoard) { this.endBoard.removeFromParent(); this.endBoard = null; } if (!r) return; const W = 260, H = 92 + r.list.length * 12, c0 = this.endCv = cv(W, H), c = c0.getContext('2d'), mk = r.win === 'monkeys', T = (t, x, y, o = {}) => draw(c, t, x, y, { bold: true, color: C.ink, ...o });
    c.fillStyle = hex(C.ink); c.fillRect(0, 0, W, H); c.fillStyle = hex(0xffeccb); c.fillRect(2, 2, W - 4, H - 4); c.fillStyle = hex(mk ? 0x2f9a78 : C.red); c.fillRect(2, 2, W - 4, 32); T(mk ? 'MONKEYS WIN' : 'THE MONSTER WINS', W / 2, 8, { align: 'center', sx: 2, sy: 3, color: 0xffffff }); T(r.why, W / 2, 40, { align: 'center' }); r.list.forEach(([n, how, tasks], i) => { const y = 54 + i * 12; T(fit(n, 110, { bold: true }), 10, y); T(how.toUpperCase(), 128, y, { color: how === 'out' ? 0x2f9a78 : C.red }); T(`${tasks} fixed`, W - 10, y, { align: 'right' }); }); const y = H - 30; T(`${r.monster}, ${MONSTERS[r.type].name}`, 10, y, { color: 0x7a3aa0 }); T(`${r.hits} caught, ${r.smash} walls`, W - 10, y + 13, { align: 'right' }); T(`${r.tasks} of ${r.need} machines, ${clock(r.time)}`, 10, y + 13);
    c0.className = 'end'; c0.style.setProperty('--w', W); c0.style.setProperty('--h', H); this.hud.append(c0); if (G.xr) { const t = canvasTexture(c0), m = this.endBoard = new THREE.Mesh(planeGeo(1.5, 1.5 * H / W), mat(t, { unlit: true, fog: 0, unique: true, double: true })); F.set(0, 0, -1).applyQuaternion(G.player.headQuat).setY(0).normalize(); m.position.copy(G.player.head).addScaledVector(F, 1.6); m.rotation.y = Math.atan2(-F.x, -F.z); G.scene.add(m); }
  }
  guide() {
    const w = setting('guide', true) ? this.next() : null, p = G.player; let k = ''; if (w) { let a = -1; if (w[1]) { const dx = w[1].x - p.head.x, dz = w[1].z - p.head.z; if (Math.hypot(dx, dz) > .5) { p.forward(F); a = Math.round((Math.atan2(dx, -dz) - Math.atan2(F.x, -F.z)) / (Math.PI / 4)); a = (a % 8 + 8) % 8; } } k = `${a}|${w[0]}`; }
    if (k === this.key.way) return; this.key.way = k; this.way.style.visibility = k ? '' : 'hidden'; if (!k) return; const [a, text] = [+k.split('|')[0], k.slice(k.indexOf('|') + 1)], pad = a < 0 ? 6 : 22, W = measure(text, { bold: true }) + pad + 6; this.way.width = W; this.way.style.width = `calc(${W} * var(--dot))`;
    const c = this.way.getContext('2d'); c.fillStyle = hex(C.ink); c.fillRect(0, 0, W, 15); c.fillStyle = hex(C.manila); c.fillRect(1, 1, W - 2, 13); if (a >= 0) { c.fillStyle = hex(C.red); c.fillRect(1, 1, 16, 13); c.fillStyle = hex(0xfff4dc); ARROWS[a].forEach((r, y) => [...r].forEach((q, x) => { if (q === '#') c.fillRect(5 + x, 3 + y, 1, 1); })); } draw(c, text, pad, 4, { bold: true, color: C.ink });
  }
  /** Desktop players lean in to read: looking at a screen or a sheet of paper from close by narrows the view. */
  lean(on, dt) {
    let want = CFG.render.fov; if (on && !G.interact.hold[0] && !G.interact.hold[1]) { const s = G.interact.seenPoke; if (s?.target.screen && s.t < 1.15) want = 50; else if (G.level.papers) { const p = G.player, d = p.forward(F); for (const q of G.level.papers) { const m = q.mesh; if (m.position.distanceToSquared(p.head) > 1.3) continue; V.copy(m.position).sub(p.head); const t = V.dot(d); if (t < .1 || t > 1.15) continue; V.copy(d).multiplyScalar(t).add(p.head); m.worldToLocal(V); if (Math.abs(V.x) < q.w / 2 && Math.abs(V.y) < q.h / 2) { want = 46; break; } } } }
    if (Math.abs(want - this.fov) < .05 && this.fov === CFG.render.fov) return; this.fov = Math.abs(want - this.fov) < .05 ? want : this.fov + (want - this.fov) * (1 - Math.exp(-7 * dt)); if (G.xr) return; G.camera.fov = this.fov; G.camera.updateProjectionMatrix();
  }
  turnSmooth(dt) { if (setting('turn', 30) !== 0) return; const p = G.player, x = G.input.hands[1].stick.x; p.turnReady = false; if (Math.abs(x) > .25 && !p.frozen) p.turn(-Math.sign(x) * (Math.abs(x) - .25) / .75 * 2.4 * dt); }
  /** Optional: the edges of the view close in while the body moves quickly. */
  blinkers(dt, p) {
    const on = setting('vignette', false) && G.playing; if (!on && !this.ring) return; if (!this.ring) { const g = new THREE.RingGeometry(.3, 3, 20, 1); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(1), 3)); this.ring = new THREE.Mesh(g, mat('white', { unlit: true, tint: 0x120f1e, fog: 0, double: true, unique: true })); this.ring.material.depthTest = false; this.ring.renderOrder = 900; this.ring.frustumCulled = false; this.ring.position.z = -.3; G.camera.add(this.ring); this.tight = 0; }
    const v = (p.realVel ?? p.vel).length(); this.tight += ((on ? Math.min(1, Math.max(0, v - .8) / 4) : 0) - this.tight) * Math.min(1, dt * 6); this.ring.visible = this.tight > .02; this.ring.scale.setScalar(2.4 - this.tight * 1.55); this.ring.position.z = -.3;
  }
  // ------------------------------------------------------------ the tag
  write() { const f = facts(), k = JSON.stringify(f); if (k === this.key.tag) return; this.key.tag = k; drawTag(this.tagCtx, f); if (this.vr) this.vr.tex.needsUpdate = true; }
  buildWrist() {
    const root = new THREE.Group(), tex = canvasTexture(this.tag); tex.minFilter = THREE.LinearMipmapLinearFilter; const m = new THREE.Mesh(planeGeo(.106, .151), mat(tex, { glow: .55, cut: .4, double: true, unique: true })); m.position.y = -.125; const s = new THREE.Mesh(planeGeo(.004, .06), mat('white', { glow: .4, tint: 0xf6e4bc, double: true })); s.position.y = -.035; root.add(m, s); G.scene.add(root); this.vr = { root, tex, tag: m, swing: new THREE.Vector2(), vel: new THREE.Vector2(), last: new THREE.Vector3(), slips: [] }; tex.needsUpdate = true;
  }
  wrist(dt) {
    if (!this.vr) { this.buildWrist(); this.key.tag = null; this.write(); } const W = this.vr, h = G.player.hands[0], R = W.root; R.visible = G.input.hands[0].tracked !== false && !G.menu?.open; V.set(0, 0, .07).applyQuaternion(h.quat).add(h.pos); F.copy(V).sub(W.last); W.last.copy(V); R.position.copy(V); R.position.y -= .02;
    F.subVectors(G.player.head, V); const yaw = Math.atan2(F.x, F.z); W.vel.x += (-W.swing.x * 60 - W.vel.x * 5) * dt; W.vel.y += (-W.swing.y * 60 - W.vel.y * 5) * dt; const a = h.vel ?? ZERO; W.vel.x -= (a.x * Math.cos(yaw) - a.z * Math.sin(yaw)) * dt * 14; W.vel.y += (a.x * Math.sin(yaw) + a.z * Math.cos(yaw)) * dt * 14; W.swing.addScaledVector(W.vel, dt); W.swing.clampScalar(-1, 1);
    const lift = Math.atan2(F.y, Math.hypot(F.x, F.z)); R.rotation.set(W.swing.y - lift * .8, yaw, W.swing.x, 'YXZ'); W.slips.forEach((s, i) => { s.t += dt; const k = Math.min(1, s.t * 3) * (s.t > s.life ? Math.max(0, 1 - (s.t - s.life) * 3) : 1); s.y += (.03 + i * .001 + W.slips.slice(i + 1).reduce((q, o) => q + o.h + .006, 0) + s.h / 2 - s.y) * Math.min(1, dt * 9); s.mesh.position.set(0, s.y - (1 - k) * .1, .004 + i * .001); s.mesh.scale.y = Math.max(.02, k); });
    while (W.slips[0] && W.slips[0].t > W.slips[0].life + .34) { const s = W.slips.shift(); s.mesh.removeFromParent(); s.mesh.geometry.dispose(); s.mesh.material.uniforms.map.value.dispose(); s.mesh.material.dispose(); }
  }
  // ------------------------------------------------------------ slips
  toast({ text, kind = 'info' }) {
    if (!text) return; text = String(text); const c = slip(text, kind), life = 3.4 + text.length * .045; if (G.xr) { if (!this.vr) this.buildWrist(); const w = .17, h = w * c.height / c.width, t = canvasTexture(c), mesh = new THREE.Mesh(planeGeo(w, h), mat(t, { glow: .55, cut: .4, double: true, unique: true })); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; this.vr.root.add(mesh); this.vr.slips.push({ mesh, h, t: 0, y: 0, life }); G.input.haptic(0, .25, 30); while (this.vr.slips.length > 3 && this.vr.slips[0].t < this.vr.slips[0].life) this.vr.slips[0].t = this.vr.slips[0].life; return; }
    c.style.setProperty('--w', c.width); c.style.setProperty('--h', c.height); this.slips.append(c); this.live.push({ el: c, t: 0, life }); if (this.live.length > 4) this.drop(this.live[0]);
  }
  drop(s) { s.el.remove(); this.live = this.live.filter((x) => x !== s); }
  // ------------------------------------------------------------ loading: one typed line on a strip of paper
  showLoading() {
    const l = this.loading; this.load.hidden = !l; if (!l) { if (this.board) this.board.visible = false; return; } const n = Math.min(l.text.length, Math.floor((performance.now() - l.t) / 28) + 4), c = this.loadCv.getContext('2d'); c.fillStyle = hex(0xfaf0d8); c.fillRect(0, 0, 300, 20); c.fillStyle = hex(C.pink); c.fillRect(0, 0, 300, 2); const w = draw(c, l.text.slice(0, n), 10, 7, { bold: true, color: C.ink }); if (n < l.text.length) { c.fillStyle = hex(C.ink); c.fillRect(12 + w, 6, 5, 8); } else draw(c, '.'.repeat(1 + Math.floor(l.p * 12)), 13 + w, 7, { bold: true, color: C.ink }); draw(c, `${Math.round(l.p * 100)}%`, 290, 7, { bold: true, align: 'right', color: C.red });
    if (G.xr) { if (!this.board) { this.boardTex = canvasTexture(this.loadCv); this.board = new THREE.Mesh(planeGeo(.9, .06), mat(this.boardTex, { unlit: true, fog: 0, unique: true, double: true })); G.scene.add(this.board); } if (!this.board.visible || l.p === 0) { F.set(0, 0, -1).applyQuaternion(G.player.headQuat).setY(0).normalize(); this.board.position.copy(G.player.head).addScaledVector(F, 1.3); this.board.rotation.y = Math.atan2(-F.x, -F.z); } this.board.visible = true; this.boardTex.needsUpdate = true; }
    clearTimeout(this.typing); this.typing = setTimeout(() => this.showLoading(), 40);
  }
}
// ahead, then clockwise in eighths
const N = ['....#....', '...###...', '..#####..', '.#######.', '...###...', '...###...', '...###...', '...###...', '.........'], NE = ['..######.', '...#####.', '....####.', '...#####.', '..###.##.', '.###...#.', '.##......', '.........', '.........'], turn = (m) => m.map((_, y) => m.map((_, x) => m[m.length - 1 - x][y]).join('')), ARROWS = [N, NE]; for (let i = 2; i < 8; i++) ARROWS.push(turn(ARROWS[i - 2]));
const V = new THREE.Vector3(), F = new THREE.Vector3(), ZERO = new THREE.Vector3();
export function install() { return new UI(); }
