// Everything you hear. Recipes (bank/*) are rendered once, in a worker or in thin slices, and played from memory.
// A Handle is a wish ("this lamp hums"); a voice is a set of audio nodes. Only the loudest wishes in earshot get voices.
import * as THREE from 'three';
import { SOUNDS, steps } from './synth.js';
import './bank/index.js';
import { loadList, recorded, take } from './recorded.js';
import { Foley } from './foley.js';
const MAX = 28, HRTF = 8, NEAR = 7, SLICE = 2.5, v = () => new THREE.Vector3(), clamp = THREE.MathUtils.clamp, UP = v().set(0, 1, 0);
const RAYS = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [.7, 0, .7], [-.7, 0, -.7]].map((d) => v().set(...d).normalize()), FAR = 16;
/** Rendered before anyone asks: what a player hears in the first minute. The rest is made on first use. */
const FIRST = /^(hand_|climb|launch|land|bounce|grab_|throw|drop_|door_|slide_|lever_|button_|valve_|ui_|odd_|stamp|paper_|tube_|drawer_|squeak|pop|coin|item_break|misplaced|toast)/;

class Handle {
  constructor(A, D, o) { Object.assign(this, { A, D, name: D.name, vol: o.vol ?? 1, rate: o.rate ?? 1, range: o.range ?? D.range, loop: !!o.loop, wish: o.follow ?? null, pos: null, born: A.now, alive: true, started: false, V: null, clear: 1, id: A.nextId++ }); this.i = Math.floor(Math.random() * D.vars); this.seat = Math.random(); this.setPos(o.pos ?? null); this.track(); }
  setPos(p) { if (!p) { if (!this.wish) this.pos = null; return this; } this.pos ??= v(); if (Array.isArray(p)) this.pos.set(...p); else this.pos.copy(p); return this; }
  setVol(x) { this.vol = Math.max(0, +x || 0); return this; }
  setRate(x) { this.rate = clamp(+x || 1, .05, 8); if (this.V) this.V.src.playbackRate.value = this.rate; return this; }
  stop(fade = .06) { if (!this.alive) return; this.alive = false; this.A.handles.delete(this); this.A.silence(this, fade); }
  /** follow: a vector, anything with .pos, an Object3D or a function that returns a place. */
  track() { const w = this.wish; if (!w) return; const p = typeof w === 'function' ? w() : w.isVector3 ? w : w.pos ?? null; if (p) this.setPos(p); else if (w.isObject3D) { this.pos ??= v(); w.getWorldPosition(this.pos); } }
}

export class Audio {
  constructor(G) {
    this.G = G; this.handles = new Set(); this.voices = new Set(); this.buffers = new Map(); this.jobs = []; this.waiting = new Map(); this.warned = new Set(); this.last = new Map(); this.peers = new Map(); this.level_ = new Map();
    this.now = 0; this.nextId = 1; this.frame = 0; this.master = 1; this.ear = v(); this.earDir = v().set(0, 0, -1); this.room = { size: .3, open: 0, soft: 0, d: RAYS.map(() => 5) }; this.beds = new Map(); this.zones = []; this.base = []; this.stats = { started: 0, stolen: 0, peak: 0, late: 0 };
    this.Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext; this.silent = !this.Ctx; if (this.silent) return;
    this.taking = 0; loadList().then(() => { this.startWorker(); this.listed = true; for (const D of SOUNDS.values()) if (FIRST.test(D.name)) for (let i = 0; i < D.vars; i++) this.want(D.name, i); });
    const go = () => this.unlock(); for (const e of ['pointerdown', 'pointerup', 'keydown', 'touchend', 'click']) addEventListener(e, go, { passive: true, capture: true });
    G.events.on('xr', (on) => on && this.unlock()); G.events.on('net:leave', (p) => this.connectVoice(p?.id ?? p, null));
    this.foley = new Foley(this, G);
  }

  // ------------------------------------------------------------ rendering
  startWorker() {
    const fall = () => { const w = this.worker; if (!w) return; this.worker = null; w.terminate(); this.jobs.unshift(...[...this.waiting.values()].map((j) => ({ ...j }))); this.waiting.clear(); };
    try {
      const w = this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.onerror = fall; setTimeout(() => { if (!this.workerReady) fall(); }, 15000);
      w.onmessage = ({ data: m }) => { if (m.ready) { this.workerReady = true; return; } const k = `${m.name}/${m.i}`; this.waiting.delete(k); if (m.error) { this.jobs.push({ k, name: m.name, i: m.i, local: true }); } else this.keep(k, m); };
    } catch { this.worker = null; }
  }
  /** Ask for a take. Something being played right now jumps the queue. */
  want(name, i, urgent = false) { const k = `${name}/${i}`; if (this.buffers.has(k) || this.waiting.has(k)) return; const at = this.jobs.findIndex((j) => j.k === k); if (at >= 0) { if (urgent && at > 0) this.jobs.unshift(...this.jobs.splice(at, 1)); return; } this.jobs[urgent ? 'unshift' : 'push']({ k, name, i }); }
  keep(k, { data, sr }) { const b = new AudioBuffer({ length: Math.max(1, data.length), numberOfChannels: 1, sampleRate: sr }); b.copyToChannel(data, 0); this.buffers.set(k, b); }
  render() {
    if (!this.listed) return; for (let n = 0; n < this.jobs.length && this.taking < 4; n++) { const j = this.jobs[n], r = recorded(j.name); if (!r || j.i >= r.n || j.failed) continue; this.jobs.splice(n--, 1); this.waiting.set(j.k, j); this.taking++; take(j.name, j.i).then((m) => { this.waiting.delete(j.k); this.keep(j.k, m); }, () => { this.waiting.delete(j.k); j.failed = true; this.jobs.push(j); }).finally(() => { this.taking--; }); }
    while (this.worker && this.workerReady && this.waiting.size - this.taking < 3 && this.jobs.length && !this.jobs[0].local && !(recorded(this.jobs[0].name) && !this.jobs[0].failed)) { const j = this.jobs.shift(); this.waiting.set(j.k, j); this.worker.postMessage({ name: j.name, i: j.i }); }
    const j = this.jobs[0]; if (!j || (this.worker && !j.local) || (recorded(j.name) && !j.failed)) return;
    const t0 = performance.now(); try { j.g ??= steps(j.name, j.i); let r; do r = j.g.next(); while (!r.done && performance.now() - t0 < SLICE); if (r.done) { this.jobs.splice(this.jobs.indexOf(j), 1); this.keep(j.k, r.value); } } catch (e) { console.error(`sound ${j.name}`, e); this.jobs.splice(this.jobs.indexOf(j), 1); this.keep(j.k, { data: new Float32Array(64), sr: 22050 }); }
  }

  // ------------------------------------------------------------ the desk
  unlock() {
    if (this.silent) return false; if (!this.ctx) try { this.build(); } catch (e) { console.warn('no sound:', e.message); this.silent = true; return false; }
    if (this.ctx.state !== 'running') this.ctx.resume?.().catch?.(() => {}); for (const p of this.peers.values()) p.el?.play?.().catch?.(() => {}); return true;
  }
  build() {
    const c = this.ctx = new this.Ctx({ latencyHint: 'interactive' }), gain = (to, g = 1) => { const n = c.createGain(); n.gain.value = g; n.connect(to); return n; };
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 9; lim.attack.value = .002; lim.release.value = .16; lim.connect(c.destination); this.out = gain(lim, 0);
    this.bus = Object.fromEntries(['sfx', 'music', 'ui', 'voice', 'talk'].map((k) => [k, gain(this.out)]));
    // two rooms made of noise, a cupboard and a hall; the space around the listener decides how much of each
    this.send = c.createGain(); this.wet = [[.32, .9], [1.7, 1]].map(([sec, k]) => { const n = Math.ceil(c.sampleRate * sec), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let y = 0; for (let i = 0; i < n; i++) { const t = i / n, a = .75 * (1 - t) ** 1.5 + .06; y += ((Math.random() * 2 - 1) - y) * a; d[i] = i < c.sampleRate * .004 * sec ? 0 : y * 10 ** (-3 * t) * k; } const conv = c.createConvolver(); conv.buffer = b; this.send.connect(conv); const g = gain(this.out, 0); conv.connect(g); return g; });
    for (const id of this.peers.keys()) this.plug(id); this.volumes(0);
  }
  volumes(ramp = .08) {
    const s = this.G.save?.data?.settings ?? {}; if (s.volume !== this.seenVol) { this.seenVol = s.volume; this.override = null; } if (!this.ctx) return; const set = (n, x) => n.gain.setTargetAtTime(clamp(x, 0, 2), this.ctx.currentTime, Math.max(.001, ramp));
    set(this.out, (this.override ?? s.volume ?? .8) * 1.5); set(this.bus.sfx, s.sfx ?? 1); set(this.bus.ui, s.sfx ?? 1); set(this.bus.voice, s.sfx ?? 1); set(this.bus.music, s.music ?? 1); set(this.bus.talk, (s.voice ?? 1) * 1.6);
  }
  /** 0..1, until the volume in the settings is next changed. */
  setMaster(x) { this.volumes(); this.override = clamp(+x || 0, 0, 1); this.volumes(); }

  // ------------------------------------------------------------ playing
  play(name, o) {
    o ??= {}; const D = SOUNDS.get(name); if (!D) { if (!this.warned.has(name)) { this.warned.add(name); console.warn(`no sound called "${name}" (see docs/SOUNDS.md)`); } return MUTE; }
    if (this.silent) return MUTE; const h = new Handle(this, D, o);
    if (!h.loop) { // two systems reporting the same moment should not double it
      const l = this.last.get(name); if (l && this.now - l.t < .03 && (!l.pos || !h.pos ? !l.pos && !h.pos : l.pos.distanceToSquared(h.pos) < .04)) return MUTE; this.last.set(name, { t: this.now, pos: h.pos?.clone() });
      if (!this.ctx || this.gainOf(h) < .004) return MUTE; for (let k = 0; k < D.vars && D.vars > 1 && this.lastTake?.[name] === h.i; k++) h.i = (h.i + 1) % D.vars; (this.lastTake ??= {})[name] = h.i;
      if (!this.buffers.has(`${name}/${h.i}`)) for (let i = 0; i < D.vars; i++) if (this.buffers.has(`${name}/${i}`)) { this.want(name, h.i); h.i = i; break; }
    }
    this.handles.add(h); if (this.ctx?.state === 'running') this.start(h); else this.want(name, h.i, true); return h;
  }
  /** How loud a wish is at the ear, before walls. */
  gainOf(h) { if (!h.pos) return h.vol; const x = h.pos.distanceTo(this.ear) / Math.max(.1, h.range); return x >= 1 ? 0 : h.vol * (1 - x) ** 2 / (1 + x); }
  start(h) {
    const D = h.D, b = this.buffers.get(`${h.name}/${h.i}`); if (!b) { this.want(h.name, h.i, true); return false; }
    const g = this.gainOf(h) * (h.clear < .5 ? .5 : 1); if (this.voices.size >= MAX) { // steal the quietest; a voice that has mostly played counts for less
      let w = null, wg = g; for (const V of this.voices) { const q = V.level * (V.h.loop ? 1.15 : V.ends - this.now < .15 ? .3 : 1); if (q < wg) { wg = q; w = V; } } if (!w) return false; this.stats.stolen++; const u = w.h; this.silence(u, .02); if (!u.loop) { u.alive = false; this.handles.delete(u); } }
    const c = this.ctx, t = c.currentTime, src = c.createBufferSource(), amp = c.createGain(), V = { h, src, amp, level: g, lp: null, pan: null, send: null, ends: Infinity }; src.buffer = b; src.playbackRate.value = h.rate;
    let node = src; if (h.pos) {
      V.lp = c.createBiquadFilter(); V.lp.type = 'lowpass'; V.lp.Q.value = .4; node.connect(V.lp); node = V.lp; const p = V.pan = c.createPanner(); let near = 0; for (const o of this.voices) if (o.hrtf) near++; V.hrtf = near < HRTF && h.pos.distanceTo(this.ear) < NEAR; p.panningModel = V.hrtf ? 'HRTF' : 'equalpower'; p.rolloffFactor = 0; p.distanceModel = 'linear';
      h.clear = !(h.loop || WALLS.test(D.group)) || this.hears(h) ? 1 : 0;
    }
    node.connect(amp); if (V.pan) { amp.connect(V.pan); V.pan.connect(this.bus[D.bus] ?? this.bus.sfx); V.send = c.createGain(); amp.connect(V.send); V.send.connect(this.send); } else amp.connect(this.bus[D.bus] ?? this.bus.sfx);
    h.V = V; h.started = true; this.voices.add(V); this.stats.started++; this.stats.peak = Math.max(this.stats.peak, this.voices.size); this.shape(V, 0); const full = amp.gain.value;
    if (h.loop && D.loop) { src.loop = true; amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(full, t + .25); src.start(t, h.pos ? h.seat * b.duration : 0); } else { V.ends = this.now + b.duration / h.rate; src.start(t); }
    src.onended = () => { if (h.V !== V) return; this.unplug(V); h.V = null; if (h.loop && h.alive) { h.i = Math.floor(Math.random() * D.vars); return; } h.alive = false; this.handles.delete(h); }; return true;
  }
  unplug(V) { this.voices.delete(V); for (const n of [V.src, V.lp, V.amp, V.pan, V.send]) n?.disconnect(); }
  silence(h, fade = .06) { const V = h.V; if (!V) return; h.V = null; this.voices.delete(V); const t = this.ctx.currentTime, f = Math.max(.008, fade), g = V.amp.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, f / 4); V.src.onended = () => this.unplug(V); try { V.src.stop(t + f * 1.3); } catch { this.unplug(V); } }
  hears(h) { const P = this.G.physics; if (!P?.world || !this.G.level || !h.pos) return true; const d = v().copy(this.ear).sub(h.pos), l = d.length(); return l < .6 || P.clear(this.ear, h.pos.clone().addScaledVector(d, Math.min(.35, l * .3) / l)); }   // stops short of the source: lamps and machines sit in their own colliders
  /** Level, colour, place and echo of one voice. k 0 = at once. */
  shape(V, dt) {
    const h = V.h, t = this.ctx.currentTime, x = h.pos ? clamp(h.pos.distanceTo(this.ear) / Math.max(.1, h.range), 0, 1) : 0, k = dt ? Math.min(1, dt * 5) : 1; V.clear = dt ? V.clear + (h.clear - V.clear) * k : h.clear; const open = .45 + .55 * V.clear; V.level = this.gainOf(h) * open;
    const set = (p, val) => dt ? p.setTargetAtTime(val, t, .03) : (p.value = val); if (dt && Math.abs((V.sent ?? -1) - V.level) < .0008) { /* nothing to say */ } else if (!dt || this.now - (V.t0 ?? 0) > .28) { set(V.amp.gain, V.level); V.sent = V.level; } if (!dt) V.t0 = h.loop ? this.now : -1;
    if (!V.pan) return; const cut = Math.max(320, 19000 * Math.exp(-3.1 * x) * (.07 + .93 * V.clear ** 2)); if (!dt || Math.abs(cut - V.cut) > V.cut * .04) { V.cut = cut; set(V.lp.frequency, Math.min(cut, this.ctx.sampleRate * .45)); }
    const p = V.pan; if (!dt || !V.at || V.at.distanceToSquared(h.pos) > 1e-4) { (V.at ??= v()).copy(h.pos); if (p.positionX) { set(p.positionX, h.pos.x); set(p.positionY, h.pos.y); set(p.positionZ, h.pos.z); } else p.setPosition(h.pos.x, h.pos.y, h.pos.z); }
    if (!dt) V.send.gain.value = (.16 + .5 * Math.sqrt(x)) * (V.h.D.group === 'amb' ? .3 : 1);
  }

  // ------------------------------------------------------------ every frame
  update(dt) {
    if (this.silent) return; this.now += dt; this.frame++; const G = this.G; this.render(); if (this.frame % 30 === 1) this.volumes();
    const cam = G.camera; if (cam) { const e = cam.matrixWorld.elements; if (Number.isFinite(e[12])) { this.ear.set(e[12], e[13], e[14]); this.earDir.set(-e[8], -e[9], -e[10]); UP.set(e[4], e[5], e[6]); } }
    this.foley.update(dt); this.level_.forEach((m) => this.meter(m, dt)); if (!this.ctx) { this.expire(); return; }
    const L = this.ctx.listener, t = this.ctx.currentTime; if (L.positionX) { [[L.positionX, this.ear.x], [L.positionY, this.ear.y], [L.positionZ, this.ear.z], [L.forwardX, this.earDir.x], [L.forwardY, this.earDir.y], [L.forwardZ, this.earDir.z], [L.upX, UP.x], [L.upY, UP.y], [L.upZ, UP.z]].forEach(([p, x]) => p.setTargetAtTime(x, t, .012)); } else { L.setPosition(this.ear.x, this.ear.y, this.ear.z); L.setOrientation(this.earDir.x, this.earDir.y, this.earDir.z, UP.x, UP.y, UP.z); }
    this.expire(); if (this.ctx.state !== 'running') return; this.listenToRoom();
    // walls: one ray a frame, taking turns
    const turn = [...this.voices].filter((V) => V.h.pos && (V.h.loop || WALLS.test(V.h.D.group))); if (turn.length) { const h = turn[this.frame % turn.length].h; h.clear = this.hears(h) ? 1 : 0; }
    for (const h of this.handles) { h.track(); if (h.V) { if (h.loop && this.gainOf(h) < .002) { if ((h.quiet = (h.quiet ?? 0) + dt) > .4) this.silence(h, .1); } else { h.quiet = 0; this.shape(h.V, dt); } } else if (h.loop ? this.gainOf(h) > .004 && (this.frame + h.id) % 6 === 0 : true) { if (!this.start(h) && !h.loop && this.buffers.has(`${h.name}/${h.i}`)) { h.alive = false; this.handles.delete(h); } } }
    for (const p of this.peers.values()) this.place(p);
  }
  /** A click that arrives late is worse than none. */
  expire() { for (const h of this.handles) if (!h.loop && !h.started && this.now - h.born > (h.D.sec > 1 ? .8 : .3)) { h.alive = false; this.handles.delete(h); this.stats.late++; } }
  listenToRoom() {
    const G = this.G, R = this.room; if (!G.level || !G.physics?.world) return; const i = this.frame % (RAYS.length * 3); if (i < RAYS.length) { const h = G.physics.ray(this.ear, RAYS[i], FAR); R.d[i] = h ? h.t : FAR * 1.6; R.soft += ((h?.info.surface === 'soft' ? 1 : 0) - R.soft) * .15; if (i === 4) R.open += ((h ? 0 : 1) - R.open) * .5; return; } if (i !== RAYS.length) return;
    const mean = R.d.reduce((s, x) => s + Math.log(x + .3), 0) / R.d.length, size = clamp((mean - Math.log(1.3)) / Math.log(9), 0, 1); R.size += (size - R.size) * .5; const k = (1 - .75 * R.open) * (1 - .45 * R.soft), t = this.ctx.currentTime; this.wet[0].gain.setTargetAtTime(.55 * (1 - R.size) * k, t, .4); this.wet[1].gain.setTargetAtTime(.5 * R.size ** 1.4 * k, t, .4);
  }

  // ------------------------------------------------------------ places
  /** Ambience that is everywhere: the newest zone with an `amb` wins, otherwise what the level asked for. */
  bed() {
    const z = this.zones.at(-1), want = new Map(z ? [[z.amb.name ?? z.amb, z.amb.vol ?? .5]] : this.base.map((s) => [s.name, s.vol ?? .5]));
    for (const [n, b] of this.beds) if (!want.has(n)) b.to = 0; for (const [n, vol] of want) { const b = this.beds.get(n); if (b) b.to = vol; else { const h = this.play(n, { loop: true, vol: .005 }); if (h !== MUTE) this.beds.set(n, { h, to: vol, at: .005 }); } }
  }
  fadeBeds(dt) { for (const [n, b] of this.beds) { b.at += clamp(b.to - b.at, -dt * .45, dt * .45); b.h.setVol(b.at); if (!b.to && b.at <= .001) { b.h.stop(.2); this.beds.delete(n); } } }
  startLevel(L) { for (const s of L.sounds ?? []) { if (s.pos) this.play(s.name, { ...s, loop: true, follow: s.follow }); else this.base.push(s); } this.bed(); }
  /** Silences the place, not the interface: what plays in your head (the tube, the drawer) goes on. */
  stopLevel() { this.zones = []; this.base = []; for (const b of this.beds.values()) b.h.stop(.3); this.beds.clear(); for (const h of [...this.handles]) if (h.pos) h.stop(.15); const used = new Set([...this.handles].map((h) => h.name)); for (const k of [...this.buffers.keys()]) { const n = k.split('/')[0]; if (SOUNDS.get(n).loop && !used.has(n)) this.buffers.delete(k); } this.foley?.reset(); }

  // ------------------------------------------------------------ people talking
  /** Another player's microphone, from their head. Your own id: only measured. null hangs up. */
  connectVoice(id, stream) {
    const old = this.peers.get(id); if (old) { old.nodes?.forEach((n) => n.disconnect()); if (old.el) old.el.srcObject = null; this.peers.delete(id); this.level_.delete(id); } if (!stream || this.silent) return; this.peers.set(id, { id, stream }); if (this.ctx) this.plug(id);
  }
  plug(id) {
    const p = this.peers.get(id), c = this.ctx, own = id === (this.G.net?.id ?? 'me'); try {
      if (!own) { const el = p.el = document.createElement('audio'); el.muted = true; el.srcObject = p.stream; el.play?.().catch?.(() => {}); }   // Chrome only pumps a remote stream that an element is playing
      const src = c.createMediaStreamSource(p.stream), an = c.createAnalyser(); an.fftSize = 512; src.connect(an); p.nodes = [src, an]; this.level_.set(id, { an, d: new Float32Array(512), x: 0 }); if (own) return;
      const lp = c.createBiquadFilter(), g = p.g = c.createGain(), pan = p.pan = c.createPanner(); lp.type = 'lowpass'; lp.frequency.value = 7000; p.lp = lp; pan.panningModel = 'HRTF'; pan.rolloffFactor = 0; const s = c.createGain(); s.gain.value = .25; src.connect(lp); lp.connect(g); g.connect(pan); pan.connect(this.bus.talk); g.connect(s); s.connect(this.send); p.nodes.push(lp, g, pan, s); this.place(p);
    } catch (e) { console.warn('voice', id, e.message); }
  }
  place(p) { if (!p.pan) return; const q = this.G.net?.peers?.get(p.id), h = q?.head, t = this.ctx.currentTime, d = h ? h.distanceTo(this.ear) : 0, x = clamp(d / 24, 0, 1); p.g.gain.setTargetAtTime(h && q.level !== undefined && q.level !== this.G.levelId ? 0 : (1 - x) ** 1.6, t, .06); p.lp.frequency.setTargetAtTime(7000 * Math.exp(-1.8 * x), t, .1); if (h && p.pan.positionX) { p.pan.positionX.setTargetAtTime(h.x, t, .03); p.pan.positionY.setTargetAtTime(h.y, t, .03); p.pan.positionZ.setTargetAtTime(h.z, t, .03); } else if (h) p.pan.setPosition(h.x, h.y, h.z); }
  meter(m, dt) { m.an.getFloatTimeDomainData(m.d); let s = 0; for (const x of m.d) s += x * x; const l = clamp(Math.sqrt(s / m.d.length) * 5 - .03, 0, 1); m.x += (l - m.x) * Math.min(1, dt * (l > m.x ? 28 : 9)); }
  /** How loudly somebody is talking, 0..1. Mouths follow it. */
  level(id) { return this.level_.get(id)?.x ?? 0; }
}
const WALLS = /creature|music/;   // one-shots of these are muffled by walls as well; the rest are too short to bother
const MUTE = Object.freeze({ stop() {}, setPos() { return this; }, setVol() { return this; }, setRate() { return this; }, alive: false });
export function install(G) { return new Audio(G); }
