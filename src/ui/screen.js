// CRT terminals. A page is a function that draws itself from the state of the game, top to bottom, every time something changes:
//   crtScreen(L, { at, yaw, w: .64, h: .48, theme: 'mint', page: (ui) => { ui.title('KETTLE'); ui.button('Boil', () => boil()); } });
// The glass is one pokable; whatever the page drew last decides what a finger lands on.
import * as THREE from 'three';
import { G } from '../core/g.js';
import { Geo } from '../render/geo.js';
import { mat } from '../render/psx.js';
import { canvasTexture } from '../render/textures.js';
import { draw, measure, wrap, fit, CAP } from './font.js';
export const THEMES = {
  mint: { bg: 0x14302e, lift: 0x1d403b, line: 0x4c8f7c, dim: 0x6fb39b, fg: 0xa9e6c8, hi: 0xf0fff2, warn: 0xffb37a, ramp: [0x14302e, 0x2f6257, 0x6fb39b, 0xd2f7df] },
  amber: { bg: 0x3a1c24, lift: 0x51272a, line: 0xa8642c, dim: 0xd08a3c, fg: 0xffc35a, hi: 0xfff2c0, warn: 0xff9a86, ramp: [0x3a1c24, 0x7c4226, 0xd08a3c, 0xffe9a8] },
};
const W = 256, H = 192, PAD = 9, FOOT = 160, hex = (n) => '#' + n.toString(16).padStart(6, '0'), all = new Set();
/** Buttons are never lower than this many dots: 0.07 m on a screen 0.48 m high. */
export const ROW = 28;
const KEYS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL<', '^ZXCVBNM_>'];
for (const e of ['save:change', 'game:state', 'net:state', 'net:join', 'net:leave', 'game:toast']) G.events.on(e, () => { for (const s of all) s.dirty = true; });
G.events.on('level:unload', () => { for (const s of all) s.tex.dispose(); all.clear(); G.typing = false; });
/** The screen a desktop player is typing into, if they are looking at one. */
export const typingAt = () => [...all].find((s) => s.field && s.hover) ?? null;
addEventListener('keydown', (e) => { const s = typingAt(); if (!s || !G.input?.locked || G.xr || e.ctrlKey || e.metaKey) return; if (e.key === 'Enter') s.key('>'); else if (e.key === 'Backspace') s.key('<'); else if (e.key.length === 1) s.key(e.key, true); else return; e.preventDefault(); e.stopPropagation(); }, true);

export class Screen {
  constructor(L, { at, yaw = 0, pitch = 0, w = .64, h = w * .75, page, theme = 'mint', state = {} }) {
    this.cv = document.createElement('canvas'); this.cv.width = W; this.cv.height = H; this.c = this.cv.getContext('2d'); this.T = THEMES[theme] ?? THEMES.mint; this.w = w; this.h = h; this.state = state; this.stack = [{ page, at: 0 }]; this.hits = []; this.dirty = true; this.hover = null; this.nextBlink = 0; this.field = null;
    const tex = this.tex = canvasTexture(this.cv); tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    this.mesh = new THREE.Mesh(glass(w, h), mat(tex, { glow: 1, fog: .5, unique: true })); this.mesh.position.copy(L.w(at)); this.mesh.quaternion.copy(L.wQuat([pitch, yaw, 0])); this.mesh.name = 'crt'; L.group.add(this.mesh); this.mesh.updateMatrixWorld(true);
    this.poke = { object: this.mesh, w, h, screen: this, range: 2.3, press: (e) => this.press(e) }; G.interact.addPokable(this.poke); all.add(this); L.tick((t) => this.tick(t)); this.draw();
  }
  get top() { return this.stack[this.stack.length - 1]; }
  // ------------------------------------------------------------ life
  tick(t) {
    const d = this.mesh.position.distanceTo(G.player.head); if (d > 9 && !this.dirty) return;
    if (d < 2.6) this.point(); else if (this.hover) { this.hover = null; this.dirty = true; } if (this.field) G.typing = !!this.hover && !G.xr;
    if (d < 4 && this.animated && t > this.nextBlink) { this.nextBlink = t + .22; this.dirty = true; }
    if (this.dirty && d < 16) this.draw();
  }
  /** What is the crosshair, or a fingertip, about to press? */
  point() {
    let uv = null; if (!G.xr) { const s = G.interact.seenPoke; if (s?.target === this.poke) uv = s.uv; } else for (const h of G.player.hands) { if (h.busy) continue; TIP.set(0, 0, -.05).applyQuaternion(h.quat).add(h.pos); this.mesh.worldToLocal(TIP); if (TIP.z > -.12 && TIP.z < .24 && Math.abs(TIP.x) < this.w / 2 && Math.abs(TIP.y) < this.h / 2) uv = [TIP.x / this.w + .5, TIP.y / this.h + .5]; }
    const hit = uv && this.find(uv), id = hit ? hit.id : uv ? 'glass' : null; if (id !== this.hover) { this.hover = id; this.dirty = true; if (hit && !hit.off) { this.sound('ui_blip', .12, 1.5); if (G.xr) for (const h of G.player.hands) if (!h.busy && h.pos.distanceTo(this.mesh.position) < this.w) G.input.haptic(h.i ?? 0, .08, 8); } }
  }
  find([u, v]) { const x = u * W, y = (1 - v) * H; for (const slack of [0, 3]) for (let i = this.hits.length - 1; i >= 0; i--) { const h = this.hits[i]; if (x >= h.x - slack && x <= h.x + h.w + slack && y >= h.y - slack && y <= h.y + h.h + slack) return h; } return null; }
  press({ uv }) { const h = this.find(uv); if (!h) return; if (h.off) { this.sound('ui_no'); return; } this.flash = h.id; const r = h.fn(); this.sound(r === false ? 'ui_no' : h.sound ?? 'ui_blip'); this.dirty = true; }
  sound(name, vol = .5, rate = 1) { if (name) G.audio?.play?.(name, { pos: this.mesh.position, vol, rate }); }
  // ------------------------------------------------------------ pages
  go(page, arg = null) { this.stack.push({ page, arg, at: 0 }); this.dirty = true; }
  back(n = 1) { while (n-- > 0 && this.stack.length > 1) { if (this.top.field) { this.field = null; G.typing = false; } this.stack.pop(); } this.dirty = true; }
  home() { this.back(this.stack.length); }
  /** Ask for a line of text. o: { title, value, max, code: true for capitals only, done(text) -> false to refuse } */
  ask(o) { this.field = { value: '', max: 24, ...o, shift: true }; this.stack.push({ page: keyboard, field: true, at: 0 }); this.dirty = true; }
  key(k, typed = false) {
    const f = this.field; if (!f) return; this.dirty = true;
    if (!typed && k === '<') f.value = f.value.slice(0, -1); else if (!typed && k === '^') f.shift = !f.shift; else if (!typed && k === '>') { const v = f.value.trim(); if (f.done(v) === false) { f.wrong = true; this.sound('ui_no'); return; } if (this.field === f) this.back(); this.sound('ui_ok'); return; }
    else if (f.value.length < f.max) { let ch = !typed && k === '_' ? ' ' : k; if (f.code) { ch = ch.toUpperCase(); if (!/[A-Z0-9]/.test(ch)) return; } else { if (!/[\p{L}\p{N} .,'’\-!?&]/u.test(ch)) return; if (!typed) ch = f.shift ? ch : ch.toLowerCase(); } f.value += ch; if (ch !== ' ') f.shift = false; if (ch === ' ') f.shift = true; }
    f.wrong = false; this.sound('ui_type', .4);
  }
  // ------------------------------------------------------------ drawing. x, y, w is the column being filled; y moves down as things are added
  draw() {
    const { c, T } = this; this.dirty = false; this.hits = []; this.animated = false; this.x = PAD; this.w0 = this.cw = W - PAD * 2; this.y = 8; this.foot = PAD; this.n = 0; c.globalAlpha = 1; c.fillStyle = hex(T.bg); c.fillRect(0, 0, W, H); c.fillStyle = hex(T.lift); for (let y = 2; y < H; y += 4) c.fillRect(0, y, W, 1);
    if (this.stack.length > 1 && !this.top.field) this.footer('BACK', () => this.back(), { sound: 'ui_page', icon: '<', id: 'back' });
    try { this.top.page(this, this.top.arg); } catch (e) { console.error('screen page', e); this.y = 60; this.text('This page has been mislaid. Kindly step back and press again.', { color: T.warn, bold: true }); }
    this.flash = null; for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) for (let i = 0; i < 6; i++) { c.fillStyle = '#0c0a14'; const n = [6, 4, 2, 1, 1, 1][i]; c.fillRect(x ? W - n : 0, y ? H - 1 - i : i, n, 1); }
    this.tex.needsUpdate = true;
  }
  /** True half of the time, twice a second or so, while somebody is near. */
  blink(rate = 1.6) { this.animated = true; return (G.time * rate) % 1 < .6; }
  put(s, x, y, o = {}) { return draw(this.c, s, x, y, { color: this.T.fg, ...o }); }
  box(x, y, w, h, color) { this.c.fillStyle = hex(color ?? this.T.line); this.c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); return this; }
  frame(x, y, w, h, color) { return this.box(x, y, w, 1, color).box(x, y + h - 1, w, 1, color).box(x, y, 1, h, color).box(x + w - 1, y, 1, h, color); }
  gap(n = 4) { this.y += n; return this; }
  rule() { this.box(this.x, this.y, this.cw, 1); this.y += 5; return this; }
  /** Tall heading with a rule. right = small print at the other end. */
  title(s, right = '') { const o = { bold: true, sy: 2, color: this.T.hi }, r = right ? measure(right, { bold: true }) + 10 : 0; this.put(fit(s, this.w0 - r, o), PAD, 7, o); if (right) this.put(right, W - PAD, 14, { bold: true, align: 'right', color: this.T.fg }); this.box(PAD, 24, this.w0, 1); this.y = 30; return this; }
  /** Wrapped text. o: { bold, color, sy, align, max: lines } */
  text(s, o = {}) { const k = o.sy ?? o.sx ?? 1; let ls = wrap(s, this.cw, o); if (o.max && ls.length > o.max) { ls = ls.slice(0, o.max); ls[o.max - 1] = fit(ls[o.max - 1] + ' ...', this.cw, o); } for (const l of ls) { this.put(l, o.align === 'center' ? this.x + this.cw / 2 : o.align === 'right' ? this.x + this.cw : this.x, this.y, { color: this.T.fg, ...o }); this.y += (CAP + 1) * k + 2; } this.y += o.after ?? 3; return this; }
  /** Label on the left, value on the right. */
  pair(a, b, o = {}) { const w = this.put(String(b), this.x + this.cw, this.y, { bold: true, color: this.T.hi, ...o, align: 'right' }); this.put(fit(a, this.cw - w - 6), this.x, this.y, { color: this.T.fg }); this.y += o.step ?? 12; return this; }
  hit(x, y, w, h, fn, o = {}) { const id = o.id ?? `b${this.n++}`; this.hits.push({ id, x, y, w, h, fn, off: o.off, sound: o.sound }); return this.hover === id; }
  /** o: { x, y, w, h, off (greyed), on (chosen), sub: second line, right: text at the end, sound, small, icon, swatch } */
  button(label, fn, o = {}) {
    const { T } = this, own = o.y !== undefined, x = o.x ?? this.x, y = o.y ?? this.y, w = o.w ?? this.cw, h = Math.max(ROW, o.h ?? ROW), hot = this.hit(x, y, w, h, fn, o) && !o.off, inv = hot || o.on, ink = o.off ? T.line : inv ? T.bg : T.hi;
    this.box(x, y, w, h, o.off ? T.bg : hot ? T.hi : o.on ? T.dim : T.lift).frame(x, y, w, h, o.off ? T.line : hot ? T.hi : T.dim); if (!o.off && !hot) this.box(x + 1, y + h - 3, w - 2, 2, T.line);
    const left = o.sub || o.right || o.left || o.wrap, rw = o.right ? measure(o.right, { bold: true }) + 8 : 0; let tx = x + 7; if (o.swatch !== undefined) { this.box(x + 5, y + 5, 18, h - 12, o.swatch); tx = x + 29; } const room = x + w - tx - 5 - rw; if (o.icon) { this.put(o.icon, tx, y + (h - CAP * 2) / 2 - 1, { bold: true, sy: 2, color: ink }); tx += 12; }
    if (o.wrap) { let ls = wrap(label, room, { bold: true }); if (ls.length > 2) ls = [ls[0], fit(ls.slice(1).join(' '), room, { bold: true })]; ls.forEach((l, i) => this.put(l, tx, y + (h - 2 - ls.length * 10 + 3) / 2 + i * 10, { bold: true, color: ink })); if (o.right) this.put(o.right, x + w - 6, y + (h - CAP) / 2 - 1, { bold: true, align: 'right', color: ink }); }
    else if (left) { this.put(fit(label, room, { bold: true }), tx, y + (o.sub ? 5 : (h - CAP) / 2 - 1), { bold: true, color: ink }); if (o.sub) this.put(fit(o.sub, room), tx, y + 16, { color: o.off ? T.line : inv ? T.bg : T.fg }); if (o.right) this.put(o.right, x + w - 7, y + (h - CAP) / 2 - 1, { bold: true, align: 'right', color: ink }); }
    else if (label) { const big = { bold: true, sy: 2 }, k = measure(label, big) <= room + 2 && !o.small ? big : { bold: measure(label, { bold: true }) <= w - 5 }; this.put(fit(label, w - 5, k), o.icon ? tx : x + w / 2, y + (h - CAP * (k.sy ?? 1)) / 2 - 1, { ...k, color: ink, align: o.icon ? 'left' : 'center' }); }
    if (!own) this.y = y + h + 3; return hot;
  }
  /** Buttons on the bottom line, left to right; they never move whatever the page above does. */
  footer(label, fn, o = {}) { const w = o.w ?? Math.max(38, measure(label, { bold: true }) + (o.icon ? 24 : 14)), x = o.right ? W - PAD - w : this.foot; if (!o.right) this.foot += w + 4; return this.button(label, fn, { ...o, right: undefined, left: undefined, x, y: FOOT - 3, w }); }
  /** columns([1, 2], [fn, fn]): side by side, widths in shares. */
  columns(shares, fns, gap = 8) { const x0 = this.x, w0 = this.cw, y0 = this.y, sum = shares.reduce((a, b) => a + b, 0), room = w0 - gap * (shares.length - 1); let low = y0, x = x0; fns.forEach((f, i) => { this.x = Math.round(x); this.cw = Math.floor(room * shares[i] / sum); this.y = y0; f(this); low = Math.max(low, this.y); x += room * shares[i] / sum + gap; }); this.x = x0; this.cw = w0; this.y = low; return this; }
  /** list(items, (item, i) => ({ label, sub, right, off, on, fn, swatch }), { empty, cols, per }). Pages turn at the bottom right. */
  list(items, row, o = {}) {
    if (!items.length) { this.gap(8).text(o.empty ?? 'Nothing here. It was not lost, it was never delivered.', { color: this.T.dim }); return this; }
    const cols = o.cols ?? 1, rows = Math.max(1, Math.floor((FOOT - 5 - this.y + 3) / (ROW + 3))), per = o.per ?? rows * cols, pages = Math.ceil(items.length / per), top = this.top; top.at = Math.min(top.at ?? 0, pages - 1); const y0 = this.y, cw = Math.floor((this.cw - (cols - 1) * 4) / cols);
    items.slice(top.at * per, (top.at + 1) * per).forEach((it, k) => { const r = row(it, top.at * per + k), i = k % cols, j = Math.floor(k / cols); this.button(r.label, r.fn, { ...r, id: `l${top.at * per + k}`, x: this.x + i * (cw + 4), y: y0 + j * (ROW + 3), w: cw }); this.y = y0 + (j + 1) * (ROW + 3); });
    if (pages > 1) { const y = FOOT - 3, x = W - PAD - 104, turn = (d) => () => { top.at = (top.at + d + pages) % pages; }; this.button('', turn(-1), { id: 'prev', x, y, w: 34, sound: 'ui_page' }); this.button('', turn(1), { id: 'next', x: x + 70, y, w: 34, sound: 'ui_page' }); for (const [px, s, id] of [[x + 14, '<', 'prev'], [x + 84, '>', 'next']]) this.put(s, px, y + 6, { bold: true, sy: 2, color: this.hover === id ? this.T.bg : this.T.hi }); this.put(`${top.at + 1}/${pages}`, x + 52, y + 10, { bold: true, align: 'center' }); }
    return this;
  }
  /** A quantity with minus and plus. set(value) is called with the new one. o: { min, max, step, show(v) } */
  number(label, v, set, o = {}) { const { min = 0, max = 10, step = 1, show = String } = o, y = this.y, x = this.x, w = this.cw, bump = (d) => () => { const n = Math.round(Math.min(max, Math.max(min, v + d)) * 100) / 100; if (n === v) return false; set(n); }; this.put(label, x, y + 10, { bold: true }); this.button('–', bump(-step), { x: x + w - 104, y, w: 32, off: v <= min }); this.button('+', bump(step), { x: x + w - 32, y, w: 32, off: v >= max }); this.put(show(v), x + w - 52, y + 10, { bold: true, align: 'center', color: this.T.hi }); this.y = y + ROW + 3; return this; }
  /** One of several, side by side. options: [[value, label], ...] */
  choice(label, v, options, set) { const y = this.y, x = this.x, w = this.cw, lw = label ? 74 : 0, bw = Math.floor((w - lw - (options.length - 1) * 3) / options.length); if (label) this.put(label, x, y + 10, { bold: true }); options.forEach(([k, s], i) => this.button(s, () => set(k), { x: x + lw + i * (bw + 3), y, w: bw, on: k === v, small: true })); this.y = y + ROW + 3; return this; }
  /** Picture from portrait(): brightness 0..1 per dot, -1 where empty. */
  picture(p, x, y, o = {}) { const R = o.ramp ?? this.T.ramp; for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) { const v = p.a[j * p.w + i]; if (v < 0) continue; const d = ((i & 1) * 2 + ((i ^ j) & 1)) / 4 - .37, k = o.shape ? ((i + j) & 1 ? 1 : 0) : Math.max(0, Math.min(3, Math.round(v * 3.2 + d * .8))); this.box(x + i, y + j, 1, 1, R[o.shape ? k + 1 : k]); } return this; }
}
const TIP = new THREE.Vector3();
function keyboard(ui) {
  const f = ui.field, T = ui.T; if (!f) return ui.back(); ui.put(fit(f.title, 180, { bold: true }), PAD, 8, { bold: true, color: T.hi }); ui.button('NEVER MIND', () => ui.back(), { x: W - PAD - 74, y: 4, w: 74, small: true, sound: 'ui_page' });
  ui.box(PAD, 36, W - PAD * 2, 24, T.lift).frame(PAD, 36, W - PAD * 2, 24, f.wrong ? T.warn : T.dim); const o = { bold: true, sy: 2, sx: f.code ? 2 : 1, color: f.wrong ? T.warn : T.hi }, w = ui.put(f.value, PAD + 6, 41, o); if (ui.blink()) ui.box(PAD + 8 + w, 41, 5, 14, T.hi);
  if (f.wrong && f.sorry) ui.put(f.sorry, W - PAD - 6, 45, { align: 'right', color: T.warn }); KEYS.forEach((row, j) => [...row].forEach((k, i) => { const x = 3 + i * 25, y = 65 + j * 31, s = k === '_' ? 'SPC' : k === '>' ? 'OK' : k === '^' ? 'Aa' : k === '<' ? 'DEL' : f.shift || f.code || /\d/.test(k) ? k : k.toLowerCase(); ui.button(s, () => ui.key(k), { id: 'k' + k, x, y, w: 24, h: 29, sound: 'ui_type', on: k === '>' || (k === '^' && f.shift && !f.code), off: (k === '^' || k === '_') && f.code, small: s.length > 1 }); }));
}
/** Slightly domed glass, cut into small panes so that the picture does not swim. */
function glass(w, h) { const g = new Geo(), nx = 8, ny = 6, P = (i, j) => { const u = i / nx, v = j / ny; return [(u - .5) * w, (v - .5) * h, .014 * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2)]; }; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), { uv: [i / nx, j / ny, (i + 1) / nx, (j + 1) / ny], normal: [0, 0, 1] }); return Geo.toBuffer([...g.b.values()][0]); }
/** Sloped frame round a screen centred at the origin of g. m = width of the frame, d = how far it stands out. */
export function bezel(g, w, h, { m = .06, d = .035, color = 0xffffff, inner = 0x3a3048, tex = 'ui_plastic' } = {}) {
  const x = w / 2, y = h / 2, X = x + m, Y = y + m, ring = (a, b, za, zb, o) => { const [ax, ay] = a, [bx, by] = b; g.quad([-ax, ay, za], [ax, ay, za], [bx, by, zb], [-bx, by, zb], o); g.quad([ax, -ay, za], [-ax, -ay, za], [-bx, -by, zb], [bx, -by, zb], o); g.quad([ax, ay, za], [ax, -ay, za], [bx, -by, zb], [bx, by, zb], o); g.quad([-ax, -ay, za], [-ax, ay, za], [-bx, by, zb], [-bx, -by, zb], o); };
  ring([x, y], [x + .014, y + .014], -.004, d, { color: inner }); ring([x + .014, y + .014], [X, Y], d, d * .8, { tex, color, uvm: .5 });
}
/** Screen with its own monitor casing, for a wall, a desk or a lectern. at = middle of the glass. case: false leaves the furniture to you. */
export function crtScreen(L, o) {
  const { at, yaw = 0, pitch = 0, w = .64, h = w * .75, casing = o.case !== false, color = 0xffffff, depth = .34 } = o;
  if (casing) L.at(at, yaw, () => { L.deco((g) => g.at([0, 0, 0], [pitch, 0, 0], () => { bezel(g, w, h, { color }); const X = w + .12, Y = h + .12; g.box({ size: [X, Y, depth * .45], at: [0, 0, .028 - depth * .225], tex: 'ui_plastic', uvm: .5, color, faces: 'ewtb' }); g.at([0, 0, .028 - depth * .45], [-Math.PI / 2, 0, 0], () => g.box({ size: [X, depth * .55, Y], base: true, taper: [.7, .6], tex: 'ui_vent', uvm: .4, color, faces: 'nsewt' })); for (let i = 0; i < 3; i++) g.box({ size: [.022, .012, .012], at: [w / 2 - .03 - i * .04, -h / 2 - .035, .034], color: [0xd1373f, 0xd9a521, 0x5a4a58][i] }); })); L.block({ size: [w + .12, h + .12, depth], at: [0, 0, -depth / 2 - .004], rot: [pitch, 0, 0], surface: 'plastic' }); });
  return new Screen(L, { ...o, w, h });
}
