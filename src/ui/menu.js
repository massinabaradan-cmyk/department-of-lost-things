// The front desk: one enamel sign and one manila form, over a live room. Also the slip that appears when somebody stops playing for a moment.
import { G } from '../core/g.js';
import { loadLevel, LEVELS } from '../levels/index.js';
import { draw, measure, lettering, CAP } from './font.js';
import { applySettings, setting } from './settings.js';
import { friendlyName } from '../game/save.js';
import { stamp } from './paper.js';
import { rng } from '../core/events.js';
import { SCHEMES } from '../player/looks.js';
const C = { manila: 0xe8cfa0, ink: 0x1e1b2e, red: 0xd1373f, mint: 0x9fd3b8, mustard: 0xd9a521, violet: 0x5b4b8a, pink: 0xf2a7b5, coral: 0xe2664f, teal: 0x2f7f86 }, hex = (n) => '#' + n.toString(16).padStart(6, '0');
/** el('button.big', { onclick }, ...children) */
function el(tag, props = {}, ...kids) { const [t, ...cl] = tag.split('.'), e = document.createElement(t); if (cl.length) e.className = cl.join(' '); for (const [k, v] of Object.entries(props)) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.flat().filter((x) => x !== null && x !== undefined)); return e; }
const canvas = (w, h, fn, label) => { const c = el('canvas', { width: w, height: h }); c.style.setProperty('--w', w); c.style.setProperty('--h', h); if (label) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', label); } else c.setAttribute('aria-hidden', 'true'); fn(c.getContext('2d', { willReadFrequently: true })); return c; };
/** One line of the Department's lettering for the page; the words stay readable for everybody through the parent's label. */
function words(s, o = {}) { const c = lettering(s, o); c.style.setProperty('--w', c.width); c.style.setProperty('--h', c.height); c.className = 'words'; c.setAttribute('aria-hidden', 'true'); return c; }
const btn = (cl, label, fn, o = {}) => el(`button.${cl}`, { type: 'button', onclick: fn, 'aria-label': label }, words(label, { bold: true, sy: 2, color: o.color ?? C.ink, ...o }));

// ---------------------------------------------------------------- pictures
function enamel(narrow) {
  const rows = narrow ? [['CLIMB', 3, 4], ['ONKEY', 3, 4]] : [['CLIMBONKEY', 3, 4], ['ONE OF YOU IS THE MONSTER', 1, 1]], W = narrow ? 170 : 248, H = rows.reduce((s, r) => s + CAP * r[2] + 7, 21);
  return canvas(W, H, (c) => {
    c.fillStyle = '#7d1f33'; c.fillRect(1, 2, W - 2, H - 2); c.fillStyle = hex(C.red); c.fillRect(2, 1, W - 4, H - 4); c.fillRect(1, 2, W - 2, H - 6); c.fillStyle = '#ee6a63'; c.fillRect(3, 1, W - 6, 1); c.fillStyle = '#fff1d6'; for (const [x, y, w, h] of [[6, 5, W - 12, 1], [6, H - 9, W - 12, 1], [5, 6, 1, H - 15], [W - 6, 6, 1, H - 15]]) c.fillRect(x, y, w, h); let y = 13;
    for (const [s, sx, sy] of rows) { const o = { bold: true, sx, sy, align: 'center' }; draw(c, s, W / 2 + 1, y + 1, { ...o, color: 0x7d1f33 }); draw(c, s, W / 2, y - 1, { ...o, color: 0xffffff }); draw(c, s, W / 2, y, { ...o, color: 0xffeccb }); y += CAP * sy + 7; }
    for (const [x, y2] of [[10, 10], [W - 11, 10], [10, H - 14], [W - 11, H - 14]]) { c.fillStyle = '#5a2036'; c.fillRect(x - 2, y2 - 1, 5, 4); c.fillStyle = '#cfc4b8'; c.fillRect(x - 1, y2 - 1, 3, 3); c.fillStyle = '#5a5068'; c.fillRect(x - 1, y2, 3, 1); }
    for (const [x, y] of [[2, H - 6], [W - 4, H - 6], [2, 2]]) { c.fillStyle = '#a35a4e'; c.fillRect(x, y, 3, 2); c.fillStyle = '#35283c'; c.fillRect(x + (x < 9 ? 0 : 1), y, 2, 1); }
  }, 'Climbonkey');
}
/** A clerk seen from the side, for the diagrams: big ear, snout, long arms, tail with its tag. hands = two points. */
function odd(c, x, y, hands) {
  const F = 0xb4582e, D = 0x7a3626, S = 0xf4caa0, R = (k, a, b, w, h) => { c.fillStyle = hex(k); c.fillRect(Math.round(a), Math.round(b), w, h); }, blob = (k, cx, cy, a, b) => { for (let j = -b; j <= b; j++) { const w = Math.round(a * Math.sqrt(1 - (j / (b + .5)) ** 2)); R(k, cx - w, cy + j, w * 2 + 1, 1); } }, arm = (k, hx, hy) => { for (let i = 0; i <= 14; i++) { const t = i / 14, bx = x + (hx - x) * t, by = y - 2 + (hy - y + 2) * t + Math.sin(t * Math.PI) * -4; R(t > .55 ? D : k, bx - 1, by - 1, 3, 3); } blob(C.ink, hx, hy, 4, 4); blob(S, hx, hy, 3, 3); };
  for (let i = 0; i <= 18; i++) { const t = i / 18; R(F, x - 6 - Math.sin(t * 2.6) * 11, y + 9 - t * 25, 2, 2); } R(C.ink, x - 19, y - 17, 9, 8); R(C.manila, x - 18, y - 16, 7, 6); arm(D, ...hands[1]); blob(D, x - 3, y + 13, 3, 3); blob(D, x + 4, y + 13, 3, 3); R(S, x - 2, y + 15, 5, 2); R(S, x + 4, y + 15, 5, 2); blob(C.ink, x, y + 5, 8, 10); blob(F, x, y + 5, 7, 9); blob(0xe6b478, x + 4, y + 6, 3, 6);
  blob(C.ink, x + 2, y - 11, 10, 9); blob(F, x + 2, y - 11, 9, 8); blob(S, x + 8, y - 12, 3, 5); blob(C.ink, x + 11, y - 8, 5, 4); blob(S, x + 11, y - 8, 4, 3); R(C.ink, x + 9, y - 7, 6, 1); R(C.ink, x + 14, y - 10, 1, 1); R(0xffffff, x + 7, y - 15, 4, 4); R(C.ink, x + 9, y - 14, 2, 2); blob(C.ink, x - 3, y - 11, 4, 5); blob(0xe58a80, x - 3, y - 11, 3, 4); R(0xe6b478, x - 1, y - 4, 7, 2); R(F, x - 2, y - 21, 3, 3); R(F, x + 2, y - 22, 3, 4); arm(F, ...hands[0]);
}
const arrow = (c, x0, y0, x1, y1, k = C.red) => { c.fillStyle = hex(k); const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) if (i % 4 < 3) c.fillRect(Math.round(x0 + (x1 - x0) * i / n) - 1, Math.round(y0 + (y1 - y0) * i / n) - 1, 2, 2); const a = Math.atan2(y1 - y0, x1 - x0); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) c.fillRect(Math.round(x1 - Math.cos(a + s * .7) * i) - 1, Math.round(y1 - Math.sin(a + s * .7) * i) - 1, 2, 2); };
const floor = (c, y, w = 92) => { c.fillStyle = hex(0x8a6a58); c.fillRect(0, y, w, 2); for (let x = 2; x < w; x += 7) c.fillRect(x, y + 4, 4, 1); };
const LESSONS = [
  ['Put a hand on the floor and push it behind you. You go forward.', (c) => { floor(c, 59); odd(c, 44, 40, [[27, 55], [66, 50]]); arrow(c, 62, 66, 30, 66, C.teal); arrow(c, 62, 14, 84, 14); }],
  ['Push down hard to jump. Push off walls and shelves too.', (c) => { floor(c, 65); c.fillStyle = hex(C.mint); c.fillRect(78, 8, 14, 57); c.fillStyle = hex(C.teal); c.fillRect(78, 8, 2, 57); odd(c, 46, 34, [[73, 34], [30, 48]]); arrow(c, 20, 52, 20, 18); arrow(c, 68, 48, 68, 58, C.teal); }],
  ['Squeeze the grip to hold a ledge, a pipe or a thing. Let go in mid-swing to throw.', (c) => { c.fillStyle = hex(C.mustard); c.fillRect(56, 0, 5, 72); c.fillStyle = hex(0x9a7420); c.fillRect(60, 0, 1, 72); odd(c, 38, 42, [[58, 24], [18, 34]]); c.fillStyle = hex(C.ink); c.fillRect(6, 24, 12, 11); c.fillStyle = hex(C.coral); c.fillRect(7, 25, 10, 9); arrow(c, 72, 40, 72, 14); }],
  ['Point a fingertip at a button and press it. Your list of broken machines hangs from your left wrist.', (c) => { floor(c, 65); c.fillStyle = hex(0xd8caa8); c.fillRect(70, 18, 22, 47); c.fillStyle = hex(0x14302e); c.fillRect(72, 22, 20, 20); c.fillStyle = hex(C.mint); c.fillRect(74, 26, 14, 2); c.fillRect(74, 32, 10, 5); odd(c, 40, 44, [[68, 36], [20, 44]]); c.fillStyle = hex(C.ink); c.fillRect(15, 50, 10, 13); c.fillStyle = hex(C.manila); c.fillRect(16, 51, 8, 11); }],
];
const cap = (label, w = 15) => canvas(w, 17, (c) => { c.fillStyle = hex(C.ink); c.fillRect(0, 0, w, 17); c.fillStyle = '#b9ab90'; c.fillRect(1, 1, w - 2, 15); c.fillStyle = '#f6ecd2'; c.fillRect(2, 1, w - 4, 12); draw(c, label, w / 2, 4, { bold: true, align: 'center', color: C.ink }); }), key = (l) => cap(l, Math.max(15, measure(l, { bold: true }) + 8));

class Menu {
  constructor() {
    this.open = false; this.root = el('div', { id: 'menu', hidden: true, tabIndex: -1 }); document.getElementById('ui').append(this.root); this.root.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape' && this.mode === 'pause') this.resume(); if (e.key === 'Escape' && this.sheet) this.turn(null); });
    addEventListener('keydown', (e) => { if (this.open && e.target === document.body) { e.stopPropagation(); if (e.key === 'Tab') { e.preventDefault(); this.root.querySelector('button, input')?.focus(); } } else if (e.code === 'Escape' && G.input.dragLook && G.input.locked) { G.input.locked = false; G.events.emit('lock', false); } }, true);
    G.events.on('lock', (on) => { if (on) return; this.freed = performance.now(); if (G.playing && !this.open && !G.xr && G.level) this.pause(); }); G.events.on('xr', (on) => { if (on) this.hide(); else if (!this.open) this.pause(); }); G.events.on('level:ready', () => { if (this.open && this.mode === 'front') this.place(); }); G.events.on('net:state', () => { if (this.open) this.netNote(); });
    this.vrOk = G.engine.xrSupported();
  }
  // ------------------------------------------------------------ front page
  /** Shows the front desk. Loads a room to look at if there is none. */
  async show() {
    this.open = true; this.mode = 'front'; this.sheet = null; this.code = location.hash.slice(1).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); this.draw(); if (document.pointerLockElement) document.exitPointerLock(); const d = (await LEVELS.lobby()).default, id = Object.keys(d.env ?? {}).length ? 'lobby' : 'lobby'; if (this.open && G.levelId !== id) await loadLevel(id, { seed: 1 }); else this.place();
  }
  hide() { if (!this.open) return; this.open = false; this.root.hidden = true; this.root.replaceChildren(); const p = G.player; if (this.view) p.frozen = false; if (G.avatars) G.avatars.hidden = false; if (this.view && G.level) { const s = G.level.spawns[0]; if (s) p.teleport(s.pos, s.yaw); } this.view = null; if (this.stopped) { this.stopped = false; G.playing = true; } document.getElementById('view').focus?.(); }
  /** Camera for the live room: the level's mark 'menu' if it has one, else over the first spawn point. */
  place() { const L = G.level; if (!L) return; const m = L.marks.menu?.[0], s = m ?? L.spawns[0]; this.view = { pos: s.pos.clone(), yaw: s.yaw, up: m ? 0 : 1.5, t: 0 }; G.player.frozen = true; if (G.avatars) G.avatars.hidden = true; }
  update(dt) { const v = this.view; if (!this.open || !v || G.xr || !G.level) return; v.t += dt; const p = G.player, a = v.yaw + Math.sin(v.t * .11) * .32 + .12; p.vel.set(0, 0, 0); p.head.copy(v.pos); p.head.y += v.up + Math.sin(v.t * .23) * .08; p.head.x += Math.sin(v.t * .09) * .9; p.origin.copy(p.head); p.yaw = a; p.pitch = -.14 + Math.sin(v.t * .17) * .03; p.syncRig(); }
  draw() {
    const front = this.mode === 'front', narrow = matchMedia('(max-width: 620px)').matches; this.root.className = this.mode; this.root.hidden = false; this.root.replaceChildren(front ? el('div.desk', {}, el('h1', {}, enamel(narrow)), this.form()) : this.pauseSlip()); if (this.sheet) this.root.append(this.page(this.sheet)); this.root.querySelector(front ? '.main' : 'button')?.focus({ preventScroll: true });
  }
  form() {
    const d = G.save?.data, name = el('input', { type: 'text', id: 'clerk', maxLength: 24, value: d?.name ?? '', autocomplete: 'off', spellcheck: false, onchange: () => { const s = name.value.trim(); if (s) this.keep((x) => { x.name = s; }); else name.value = G.save?.data?.name ?? ''; } });
    const code = el('input.code', { type: 'text', maxLength: 4, value: this.code, placeholder: 'CODE', autocomplete: 'off', spellcheck: false, 'aria-label': 'Lobby code, four letters', oninput: () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); }, onkeydown: (e) => { if (e.key === 'Enter') this.join(code.value); } });
    const coats = el('div.coats', { role: 'radiogroup', 'aria-label': 'Fur' }, [...SCHEMES.values()].map(({ name: n, ...s }) => { const c = s.body; const r = el('input', { type: 'radio', name: 'coat', 'aria-label': n, checked: d?.look?.body === c, onchange: () => this.keep((x) => { Object.assign(x.look, s); }) }); r.style.setProperty('--c', hex(c)); r.title = n; return r; })); this.note = el('p.say', { role: 'status' }); this.vr = el('div.vr', {}); if (!window.LOST_SOLO) this.vrLine();
    const joining = this.code.length === 4; if (joining) this.say(`You are expected in lobby ${this.code}. Press JOIN.`); return el('form.form', { onsubmit: (e) => e.preventDefault() }, canvas(236, 13, (c) => { draw(c, 'NIGHT SHIFT', 0, 2, { bold: true, color: C.red }); draw(c, 'Repair, run, or chase', 78, 2, { color: 0x6a4a58 }); }, 'Night shift. Repair, run, or chase'),
      el('div.row', {}, el('label', { htmlFor: 'clerk' }, 'Name'), name, btn('small', 'ANOTHER', () => { name.value = friendlyName(); name.onchange(); }, { sy: 1 })), el('div.row', {}, el('span.label', {}, 'Fur'), coats),
      btn(joining ? 'plain' : 'main', 'PRACTISE WITH BOTS', () => this.play(), { color: joining ? C.ink : 0xfff4dc, sx: 1, sy: joining ? 2 : 3 }), window.LOST_SOLO ? el('p', {}, 'This preview is for one player and bots. Playing with friends works on the public page.') : el('div.row.two', {}, btn('plain', 'OPEN A LOBBY', () => this.lobby()), el('span.join', {}, code, btn(joining ? 'main' : 'plain', 'JOIN', () => this.join(code.value), { color: joining ? 0xfff4dc : C.ink }))), this.vr, this.note, el('div.tabs', {}, this.tab('how', 'HOW TO MOVE'), this.tab('settings', 'SETTINGS'), this.tab('credits', 'CREDITS')));
  }
  tab(id, label) { const b = btn('tab', label, () => this.turn(this.sheet === id ? null : id), { sy: 1 }); b.setAttribute('aria-expanded', this.sheet === id); b.dataset.id = id; return b; }
  turn(id) { this.sheet = id; this.root.querySelector('.sheet')?.remove(); for (const b of this.root.querySelectorAll('.tab')) b.setAttribute('aria-expanded', b.dataset.id === id); if (id) { const s = this.page(id); this.root.append(s); s.scrollIntoView?.({ block: 'nearest' }); s.querySelector('button')?.focus({ preventScroll: true }); } else this.root.querySelector('.tab')?.focus(); G.audio?.play?.('ui_page', { vol: .3 }); }
  async vrLine() {
    const box = this.vr, ok = await this.vrOk; if (box !== this.vr) return; if (ok || window.LOST_SOLO) box.replaceChildren(btn('plain.wide', 'ENTER VR', () => this.enterVR())); else box.replaceChildren(el('p', {}, el('b', {}, 'No headset here. '), !isSecureContext ? 'VR needs this page to be opened over https. ' : '', 'VR works in Meta Quest Browser, in PICO Browser, and in Chrome or Edge on a PC with a headset. Safari on Apple Vision Pro has VR but no thumb controllers.'));
  }
  // ------------------------------------------------------------ side sheets
  page(id) {
    const close = btn('small.close', 'PUT BACK', () => this.turn(null), { sy: 1 }), head = (s) => el('h2', {}, words(s, { bold: true, sx: 2, color: C.ink }), el('span.sr', {}, s));
    if (id === 'how') return el('section.sheet', { 'aria-label': 'How to move' }, close, head('HOW TO MOVE'), el('h3', {}, 'In a headset: with your arms'), el('div.lessons', {}, LESSONS.map(([t, f]) => el('figure', {}, canvas(92, 72, f), el('figcaption', {}, t)))), el('h3', {}, 'With a keyboard and a mouse'), el('dl.keys', {}, [[[key('W'), key('A'), key('S'), key('D')], 'walk (arrow keys do as well)'], [[key('SHIFT')], 'hurry'], [[key('SPACE')], 'jump; hold it at a ledge to pull yourself up'], [[key('LEFT'), key('RIGHT')], 'mouse buttons, one for each hand: take a thing, click again to let go, hold and release to throw'], [[key('E')], 'work a lever, switch or wheel (hold LEFT on a wheel for fine control)'], [[key('TAB')], 'your list: machines, who is left, time'], [[key('LEFT'), key('RIGHT')], 'as the Brute: swing, and charge. In VR: hit with a closed fist, A or X to charge'], [[key('ESC')], 'stop for a moment; in VR press B or Y for the menu']].map(([k, t]) => el('div', {}, el('dt', {}, k), el('dd', {}, t)))));
    if (id === 'settings') return el('section.sheet', { 'aria-label': 'Settings' }, close, head('SETTINGS'), this.settings());
    return el('section.sheet', { 'aria-label': 'Credits' }, close, head('CREDITS'), el('p', {}, 'Climbonkey is an original game for up to eight players. Every texture, model, letter and sound is made in your browser by the game itself; no pictures or recordings are loaded.'), el('p', {}, 'It stands on three open-source libraries, with thanks to the people who write them:'), el('ul', {}, el('li', {}, 'Three.js draws it (MIT licence)'), el('li', {}, 'Rapier gives things their weight (Apache 2.0 licence)'), el('li', {}, 'PeerJS connects players (MIT licence)')), el('p', {}, 'Your name, looks and record stay in this browser.'));
  }
  settings() {
    const s = (k, d) => setting(k, d), put = (k, v) => this.keep((x) => { x.settings[k] = v; }), slide = (label, k, d) => { const o = el('output', {}, `${Math.round(s(k, d) * 100)}%`), i = el('input', { type: 'range', min: 0, max: 1, step: .05, value: s(k, d), 'aria-label': label, oninput: () => { o.textContent = `${Math.round(i.value * 100)}%`; put(k, +i.value); } }); return el('div.set', {}, el('span', {}, label), i, o); };
    const pick = (label, k, d, opts) => el('div.set', { role: 'radiogroup', 'aria-label': label }, el('span', {}, label), el('div.opts', {}, opts.map(([v, t]) => el('label', {}, el('input', { type: 'radio', name: k, checked: s(k, d) === v, onchange: () => put(k, v) }), el('i', {}, t)))));
    return el('div', {}, slide('Everything', 'volume', .8), slide('Other players speaking', 'voice', 1), pick('Turning, in VR', 'turn', 30, [[30, '30 degrees'], [45, '45 degrees'], [0, 'smooth']]), pick('Left stick, in VR', 'assist', false, [[false, 'off'], [true, 'walks']]), pick('Show where to go next', 'guide', true, [[true, 'on'], [false, 'off']]), pick('Blinkers while moving fast', 'vignette', false, [[false, 'off'], [true, 'on']]), pick('Picture', 'look', 'real', [['real', 'realistic'], ['pixels', 'old pixels']]), pick('Gore', 'gore', true, [[true, 'on'], [false, 'ink and stuffing']]), pick('Wobble, in old pixels', 'wobble', 1, [[0, 'none'], [.5, 'some'], [1, 'proper']]), pick('Sharpness', 'sharp', 0, [[0, 'old'], [1, 'newer'], [2, 'fine']]));
  }
  keep(fn) { if (!G.save?.data) return; fn(G.save.data); G.save.commit(); applySettings(); }
  say(s) { if (this.note) this.note.textContent = s; }
  netNote() { if (this.mode === 'pause') this.draw(); }
  // ------------------------------------------------------------ starting work
  /** Everything here runs inside the click, because pointer lock, sound and VR are only given to clicks. */
  async start() { if (this.mode === 'front') { this.hide(); G.playing = false; await loadLevel('lobby', { seed: 1 }); } else this.hide(); }
  play() { G.audio?.unlock?.(); G.input.lock(); return this.start(); }
  async call(what, fn) { if (!G.net?.create || !G.net?.join) { this.say('The switchboard is closed. You can still practise with bots.'); return false; } this.say(what); try { if (await fn() === false) throw new Error('The line went dead.'); return true; } catch (e) { this.say(e?.message || 'The line went dead. Please try again.'); return false; } }
  async lobby() { G.audio?.unlock?.(); if (await this.call('Finding a free line ...', () => G.net.create())) { history.replaceState(null, '', `#${G.net.code}`); this.grab(); await this.start(); G.toast?.(`Your lobby code is ${G.net.code}. Press Escape for a link to send.`, 'good'); } }
  async join(code) { code = code.trim().toUpperCase(); if (code.length !== 4) { this.say('A code has four letters. Ask whoever opened the lobby.'); return; } G.audio?.unlock?.(); if (await this.call(`Ringing ${code} ...`, () => G.net.join(code))) { this.grab(); await this.start(); } }
  /** Ringing may have taken so long that the browser no longer counts the click; then the first click in the room takes the mouse. */
  grab() { if (navigator.userActivation?.isActive !== false) G.input.lock(); }
  async enterVR() { let s; try { s = G.engine.enterXR(); G.audio?.unlock?.(); await s; } catch (e) { this.say(window.LOST_SOLO ? 'This preview page does not let VR start. Open the game on its own web page in the headset instead.' : `The headset did not answer (${e?.name ?? 'no reason given'}). Put it on, then press ENTER VR again.`); return; } if (G.levelId !== 'lobby') { this.hide(); await loadLevel('lobby', { seed: 1 }); } else this.hide(); }
  // ------------------------------------------------------------ pause
  pause() { this.open = true; this.mode = 'pause'; this.sheet = null; if (!G.net?.online) { G.playing = false; this.stopped = true; } this.draw(); }
  /** Browsers refuse the mouse for about a second after Escape; asking too early would lose it, so wait that second out. */
  resume() { G.audio?.unlock?.(); const wait = Math.max(0, 1300 - (performance.now() - (this.freed ?? 0))); if (wait > 60) { this.root.querySelector('.main')?.setAttribute('disabled', ''); setTimeout(() => { this.hide(); G.input.lock(); }, wait); } else { this.hide(); G.input.lock(); } }
  /** The link for a friend: to copy with one press, or by hand where the browser says no. */
  inviteRow() { const link = el('input.link', { type: 'text', readOnly: true, value: G.net.invite, 'aria-label': 'Invitation link', onfocus: () => link.select() }); return el('div.row.invite', {}, link, btn('small', 'COPY INVITE', async () => { const ok = await G.net.copyInvite(); this.say(ok ? 'Copied. Paste it to a friend.' : 'Your browser will not copy. Select the link and copy it yourself.'); if (!ok) link.focus(); }, { sy: 1 })); }
  pauseSlip() {
    const on = G.net?.online, vr = el('div.vr', {}); this.vrOk.then((ok) => { if (ok || window.LOST_SOLO) vr.append(btn('plain.wide', 'ENTER VR', () => this.enterVR())); }); this.note = el('p.say', { role: 'status' });
    return el('div.form.slip', { role: 'dialog', 'aria-label': 'On hold' }, canvas(160, 40, (c) => { stamp(c, 'ON HOLD', 80, 20, { k: 2, angle: 0, r: rng(4) }); }, 'On hold'), el('p', {}, on ? `Lobby ${G.net.code}. The others are still playing.` : 'Everything has stopped with you.'), on && G.net.invite ? this.inviteRow() : '', btn('main', 'CARRY ON', () => this.resume(), { color: 0xfff4dc, sx: 1, sy: 2 }), G.net?.voiceReady ? btn('plain.wide', G.net.mic ? 'MICROPHONE IS ON (V)' : 'SWITCH MICROPHONE ON (V)', () => { G.net.setMic(!G.net.mic).catch((e) => this.say(e.message)); }) : '', vr, btn('plain.wide', 'LEAVE TO THE TITLE', () => { this.hide(); G.net?.online && G.net.leave?.(); history.replaceState(null, '', location.pathname + location.search); this.show(); }), this.note, el('div.tabs', {}, this.tab('how', 'HOW TO MOVE'), this.tab('settings', 'SETTINGS')));
  }
}
export function install() {
  const q = new URLSearchParams(location.search); if ((q.has('level') || q.has('manual')) && !q.has('menu')) return null; const m = new Menu(); // main.js leaves the first room to the menu when there is one
  (function wait() { if (window.LOST_READY) m.show(); else setTimeout(wait, 30); })(); return m;
}
