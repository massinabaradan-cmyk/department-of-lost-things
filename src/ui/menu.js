// The front desk: one enamel sign and one manila form, over a live room. Also the slip that appears when somebody stops playing for a moment.
import { G } from '../core/g.js';
import { loadLevel, LEVELS } from '../levels/index.js';
import { applySettings, setting } from './settings.js';
import { friendlyName } from '../game/save.js';
import { rng } from '../core/events.js';
import { SCHEMES } from '../player/looks.js';
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
/** el('button.big', { onclick }, ...children) */
function el(tag, props = {}, ...kids) { const [t, ...cl] = tag.split('.'), e = document.createElement(t); if (cl.length) e.className = cl.join(' '); for (const [k, v] of Object.entries(props)) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.flat().filter((x) => x !== null && x !== undefined)); return e; }
const btn = (cl, label, fn) => el(`button.${cl}`, { type: 'button', onclick: fn }, label), key = (l) => el('kbd', {}, l);
const LESSONS = ['Put a hand on the floor and push it behind you. You go forward.', 'Push down hard to jump. Push off walls and shelves too.', 'Squeeze the grip to hold a ledge, a pipe or a thing. Let go in mid-swing to throw.', 'Point a fingertip at a button and press it. Your list of broken machines hangs from your left wrist.'];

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
    const front = this.mode === 'front'; this.root.className = this.mode; this.root.hidden = false; this.root.replaceChildren(front ? el('div.desk', {}, el('h1', {}, 'Climbonkey'), this.form()) : this.pauseSlip()); if (this.sheet) this.root.append(this.page(this.sheet)); this.root.querySelector(front ? '.main' : 'button')?.focus({ preventScroll: true });
  }
  form() {
    const d = G.save?.data, name = el('input', { type: 'text', id: 'clerk', maxLength: 24, value: d?.name ?? '', autocomplete: 'off', spellcheck: false, onchange: () => { const s = name.value.trim(); if (s) this.keep((x) => { x.name = s; }); else name.value = G.save?.data?.name ?? ''; } });
    const code = el('input.code', { type: 'text', maxLength: 4, value: this.code, placeholder: 'CODE', autocomplete: 'off', spellcheck: false, 'aria-label': 'Lobby code, four letters', oninput: () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); }, onkeydown: (e) => { if (e.key === 'Enter') this.join(code.value); } });
    const coats = el('div.coats', { role: 'radiogroup', 'aria-label': 'Fur' }, [...SCHEMES.values()].map(({ name: n, ...s }) => { const c = s.body; const r = el('input', { type: 'radio', name: 'coat', 'aria-label': n, checked: d?.look?.body === c, onchange: () => this.keep((x) => { Object.assign(x.look, s); }) }); r.style.setProperty('--c', hex(c)); r.title = n; return r; })); this.note = el('p.say', { role: 'status' }); this.vr = el('div.vr', {}); this.vrLine();
    const joining = this.code.length === 4; if (joining) this.say(`You are expected in lobby ${this.code}. Press Join.`); return el('form.form', { onsubmit: (e) => e.preventDefault() }, el('p.lead', {}, 'One of you is the monster. The rest fix the place and run.'),
      el('div.row', {}, el('label', { htmlFor: 'clerk' }, 'Name'), name, btn('small', 'Another', () => { name.value = friendlyName(); name.onchange(); }, { sy: 1 })), el('div.row', {}, el('span.label', {}, 'Fur'), coats),
      btn(joining ? 'plain' : 'main', 'Play with bots', () => this.play()), window.LOST_SOLO ? el('p', {}, 'This preview is for one player and bots. Playing with friends works on the public page.') : el('div.row.two', {}, btn('plain', 'Open a lobby', () => this.lobby()), el('span.join', {}, code, btn(joining ? 'main' : 'plain', 'Join', () => this.join(code.value)))), this.vr, this.note, el('div.tabs', {}, this.tab('how', 'How to play'), this.tab('settings', 'Settings'), this.tab('credits', 'Credits')));
  }
  tab(id, label) { const b = btn('tab', label, () => this.turn(this.sheet === id ? null : id), { sy: 1 }); b.setAttribute('aria-expanded', this.sheet === id); b.dataset.id = id; return b; }
  turn(id) { this.sheet = id; this.root.querySelector('.sheet')?.remove(); for (const b of this.root.querySelectorAll('.tab')) b.setAttribute('aria-expanded', b.dataset.id === id); if (id) { const s = this.page(id); this.root.append(s); s.scrollIntoView?.({ block: 'nearest' }); s.querySelector('button')?.focus({ preventScroll: true }); } else this.root.querySelector('.tab')?.focus(); G.audio?.play?.('ui_page', { vol: .3 }); }
  async vrLine() {
    const box = this.vr, ok = await this.vrOk; if (box !== this.vr) return; if (ok || window.LOST_SOLO) box.replaceChildren(btn('plain.wide', 'Enter VR', () => this.enterVR())); else box.replaceChildren(el('p', {}, el('b', {}, 'No headset here. '), !isSecureContext ? 'VR needs this page to be opened over https. ' : '', 'VR works in Meta Quest Browser, in PICO Browser, and in Chrome or Edge on a PC with a headset. Safari on Apple Vision Pro has VR but no thumb controllers.'));
  }
  // ------------------------------------------------------------ side sheets
  page(id) {
    const close = btn('small.close', 'Close', () => this.turn(null), { sy: 1 }), head = (s) => el('h2', {}, s);
    if (id === 'how') return el('section.sheet', { 'aria-label': 'How to move' }, close, head('How to play'), el('h3', {}, 'In a headset: with your arms'), el('ul', {}, LESSONS.map((t) => el('li', {}, t))), el('h3', {}, 'With a keyboard and a mouse'), el('dl.keys', {}, [[[key('W'), key('A'), key('S'), key('D')], 'walk (arrow keys do as well)'], [[key('SHIFT')], 'hurry'], [[key('SPACE')], 'jump; hold it at a ledge to pull yourself up'], [[key('LEFT'), key('RIGHT')], 'mouse buttons, one for each hand: take a thing, click again to let go, hold and release to throw'], [[key('E')], 'work a lever, switch or wheel (hold LEFT on a wheel for fine control)'], [[key('TAB')], 'your list: machines, who is left, time'], [[key('LEFT'), key('RIGHT')], 'as the Brute: swing, and charge. In VR: hit with a closed fist, A or X to charge'], [[key('ESC')], 'stop for a moment; in VR press B or Y for the menu']].map(([k, t]) => el('div', {}, el('dt', {}, k), el('dd', {}, t)))));
    if (id === 'settings') return el('section.sheet', { 'aria-label': 'Settings' }, close, head('Settings'), this.settings());
    return el('section.sheet', { 'aria-label': 'Credits' }, close, head('Credits'), el('p', {}, 'Climbonkey is an original game for up to eight players. Every texture, model, letter and sound is made in your browser by the game itself; no pictures or recordings are loaded.'), el('p', {}, 'It stands on three open-source libraries, with thanks to the people who write them:'), el('ul', {}, el('li', {}, 'Three.js draws it (MIT licence)'), el('li', {}, 'Rapier gives things their weight (Apache 2.0 licence)'), el('li', {}, 'PeerJS connects players (MIT licence)')), el('p', {}, 'Your name, looks and record stay in this browser.'));
  }
  settings() {
    const s = (k, d) => setting(k, d), put = (k, v) => this.keep((x) => { x.settings[k] = v; }), slide = (label, k, d) => { const o = el('output', {}, `${Math.round(s(k, d) * 100)}%`), i = el('input', { type: 'range', min: 0, max: 1, step: .05, value: s(k, d), 'aria-label': label, oninput: () => { o.textContent = `${Math.round(i.value * 100)}%`; put(k, +i.value); } }); return el('div.set', {}, el('span', {}, label), i, o); };
    const pick = (label, k, d, opts) => el('div.set', { role: 'radiogroup', 'aria-label': label }, el('span', {}, label), el('div.opts', {}, opts.map(([v, t]) => el('label', {}, el('input', { type: 'radio', name: k, checked: s(k, d) === v, onchange: () => put(k, v) }), el('i', {}, t)))));
    return el('div', {}, slide('Everything', 'volume', .8), slide('Other players speaking', 'voice', 1), pick('Turning, in VR', 'turn', 30, [[30, '30 degrees'], [45, '45 degrees'], [0, 'smooth']]), pick('Left stick, in VR', 'assist', false, [[false, 'off'], [true, 'walks']]), pick('Show where to go next', 'guide', true, [[true, 'on'], [false, 'off']]), pick('Blinkers while moving fast', 'vignette', false, [[false, 'off'], [true, 'on']]), pick('Gore', 'gore', true, [[true, 'on'], [false, 'off']]), pick('Sharpness', 'sharp', 0, [[0, 'normal'], [1, 'sharp'], [2, 'sharpest']]));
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
  async enterVR() { let s; try { s = G.engine.enterXR(); G.audio?.unlock?.(); await s; } catch (e) { this.say(window.LOST_SOLO ? 'This preview page does not let VR start. Open the game on its own web page in the headset instead.' : `The headset did not answer (${e?.name ?? 'no reason given'}). Put it on, then press Enter VR again.`); return; } if (G.levelId !== 'lobby') { this.hide(); await loadLevel('lobby', { seed: 1 }); } else this.hide(); }
  // ------------------------------------------------------------ pause
  pause() { this.open = true; this.mode = 'pause'; this.sheet = null; if (!G.net?.online) { G.playing = false; this.stopped = true; } this.draw(); }
  /** Browsers refuse the mouse for about a second after Escape; asking too early would lose it, so wait that second out. */
  resume() { G.audio?.unlock?.(); const wait = Math.max(0, 1300 - (performance.now() - (this.freed ?? 0))); if (wait > 60) { this.root.querySelector('.main')?.setAttribute('disabled', ''); setTimeout(() => { this.hide(); G.input.lock(); }, wait); } else { this.hide(); G.input.lock(); } }
  /** The link for a friend: to copy with one press, or by hand where the browser says no. */
  inviteRow() { const link = el('input.link', { type: 'text', readOnly: true, value: G.net.invite, 'aria-label': 'Invitation link', onfocus: () => link.select() }); return el('div.row.invite', {}, link, btn('small', 'Copy invite', async () => { const ok = await G.net.copyInvite(); this.say(ok ? 'Copied. Paste it to a friend.' : 'Your browser will not copy. Select the link and copy it yourself.'); if (!ok) link.focus(); }, { sy: 1 })); }
  pauseSlip() {
    const on = G.net?.online, vr = el('div.vr', {}); this.vrOk.then((ok) => { if (ok || window.LOST_SOLO) vr.append(btn('plain.wide', 'Enter VR', () => this.enterVR())); }); this.note = el('p.say', { role: 'status' });
    return el('div.form.slip', { role: 'dialog', 'aria-label': 'On hold' }, el('h2', {}, 'Paused'), el('p', {}, on ? `Lobby ${G.net.code}. The others are still playing.` : 'Everything has stopped with you.'), on && G.net.invite ? this.inviteRow() : '', btn('main', 'Resume', () => this.resume()), G.net?.voiceReady ? btn('plain.wide', G.net.mic ? 'Microphone is on (V)' : 'Turn microphone on (V)', () => { G.net.setMic(!G.net.mic).catch((e) => this.say(e.message)); }) : '', vr, btn('plain.wide', 'Quit to title', () => { this.hide(); G.net?.online && G.net.leave?.(); history.replaceState(null, '', location.pathname + location.search); this.show(); }), this.note, el('div.tabs', {}, this.tab('how', 'How to play'), this.tab('settings', 'Settings')));
  }
}
export function install() {
  const q = new URLSearchParams(location.search); if ((q.has('level') || q.has('manual')) && !q.has('menu')) return null; const m = new Menu(); // main.js leaves the first room to the menu when there is one
  (function wait() { if (window.LOST_READY) m.show(); else setTimeout(wait, 30); })(); return m;
}
