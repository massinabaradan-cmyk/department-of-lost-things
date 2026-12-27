// Lobbies: who is here, who may speak, and what happens when somebody drops the receiver. The host is the middle of a star: guests talk only
// to the host, the host checks everything and passes on what concerns the rest. What is said about the world is in sync.js. See docs/MULTIPLAYER.md.
import * as THREE from 'three';
import { CFG } from '../core/config.js';
import { VERSION, FAST, pack, unpack, now, num, str, cleanLook, cleanName, Bucket, Clock, Track } from './wire.js';
import { Sorry, tabs, relay, peerjs } from './links.js';
import { Sync } from './sync.js';
import { Voice } from './voice.js';
const MAX = CFG.net.maxPlayers, SILENT = 15000, RETURN = 25000, LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';   // no vowels, no words
const SAID = { full: 'That lobby is full. Eight players is the limit.', version: 'That lobby runs another edition of the game. Both of you: reload the page, then try again.', moving: 'That lobby is just changing places. Try again in a moment.' };
/** Somebody else. The vectors are made once and then only written to, so that others may keep hold of them. */
class Peer {
  constructor(id, o = {}) { const v = () => new THREE.Vector3(), q = () => new THREE.Quaternion(); Object.assign(this, { id, name: 'Somebody', look: null, level: null, addr: null, grounded: true, muted: false, away: false, head: null, vel: v(), quat: q(), track: new Track(), clock: new Clock() }, o); this.place = v(); this.hands = [0, 1].map((i) => ({ i, pos: v(), quat: q(), grip: 0 })); }
}
class Net {
  constructor(G) {
    this.G = G; const q = this.q = new URLSearchParams(location.search); this.online = false; this.isHost = true; this.id = 'me'; this.code = null; this.peers = new Map(); this.fns = new Map(); this.links = new Map(); this.state = 'off'; this.count = 0; this.sent = this.got = 0;
    const url = q.get('relay'), kind = q.get('net') ?? (url ? 'relay' : 'peerjs'); this.kind = kind === 'tabs' ? tabs() : kind === 'relay' ? relay(url ?? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`) : peerjs({ broker: q.get('broker'), turn: q.get('turn') });
    this.voice = new Voice(this); this.sync = new Sync(this); this.beat = 0; this.frameAt = now();
    G.events.on('save:change', () => { const me = JSON.stringify([this.myName(), this.myLook()]); if (this.online && me !== this.told) { this.told = me; const d = { name: this.myName(), look: this.myLook() }; if (this.isHost) this.all('who', { id: this.id, ...d }); else this.toHost('me', d); } });
    addEventListener('pagehide', () => { if (this.online) this.leave(true); }); this.startClock();
    const j = (q.get('join') ?? '').toUpperCase(); if (/^[A-Z0-9]{4}$/.test(j)) { if ((q.has('level') || q.has('manual')) && !q.has('menu')) this.whenReady().then(() => this.join(j)).catch((e) => { console.warn('join:', e.message); G.toast?.(e.message, 'no'); }); else if (!location.hash) history.replaceState(null, '', `#${j}`); }
  }
  myName() { return cleanName(this.G.save?.data?.name ?? 'Somebody'); } myLook() { return cleanLook(this.G.save?.data?.look, this.G.avatars); }
  /** The address that brings a friend straight to this lobby, over the same kind of line. A TURN password never goes into it. */
  get invite() { if (!this.code) return null; const u = new URL(location.origin + location.pathname); for (const k of ['net', 'relay', 'broker']) if (this.q.get(k)) u.searchParams.set(k, this.q.get(k)); u.searchParams.set('join', this.code); return u.href; }
  /** Inside a click. false = this browser keeps its clipboard to itself. */
  async copyInvite() { const s = this.invite; if (!s) return false; try { await navigator.clipboard.writeText(s); return true; } catch { /* the old way, for pages without https */ } const t = document.createElement('textarea'); t.value = s; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); try { return document.execCommand('copy'); } catch { return false; } finally { t.remove(); } }
  async whenReady() { while (!window.LOST_READY) await new Promise((r) => setTimeout(r, 40)); }
  /** Pages in the background get no frames. While a lobby is open a worker keeps the world turning, about thirty times a second. */
  startClock() { try { const w = this.worker = new Worker(new URL('./tick.js', import.meta.url), { type: 'module' }); w.onmessage = () => { const G = this.G, t = now() - this.frameAt; if (!this.online || G.engine.manual || t < 250 && !(document.hidden && t > 25)) return; G.engine.last = now(); G.engine.frame(Math.min(.05, t / 1000), null, false); }; } catch { this.worker = null; } }

  // ------------------------------------------------------------ opening, joining, leaving
  async create() {
    if (this.busy) throw new Sorry('busy', 'One call at a time, please.'); if (this.online) this.leave(); this.busy = true;
    try {
      let link, code; for (let i = 0; ; i++) { code = [...crypto.getRandomValues(new Uint8Array(4))].map((x) => LETTERS[x % LETTERS.length]).join(''); try { link = await this.kind.host(code, this.hostEars()); break; } catch (e) { if (e.kind !== 'taken' || i > 4) throw e; } }
      this.link = link; this.code = code; this.count = 0; this.begin('p0', true); return code;
    } finally { this.busy = false; }
  }
  async join(code) {
    code = String(code ?? '').trim().toUpperCase(); if (!/^[A-Z0-9]{4}$/.test(code)) throw new Sorry('none', 'A code has four letters.'); if (this.busy) throw new Sorry('busy', 'One call at a time, please.'); if (this.G.game?.ride) throw new Sorry('moving', SAID.moving); if (this.online) this.leave(); this.busy = true;
    try { this.token = null; await this.ring(code); return code; } finally { this.busy = false; }
  }
  /** One attempt to get in, with our old token if we have been here before. */
  async ring(code) {
    let link = null, done = false; const back = this.online, hear = await new Promise((ok, no) => {
      const t = setTimeout(() => no(new Sorry('blocked', 'Somebody picked up but said nothing. Please try again.')), 12000), fail = (e) => { clearTimeout(t); link?.end(); no(e); };
      this.kind.join(code, { data: (_, b) => { if (done) { this.fromHost(b); return; } const m = b[0] === FAST ? null : unpack(b); if (!m) return; if (m[0] === 'no') fail(new Sorry(m[1]?.why, SAID[m[1]?.why] ?? 'The host declined the call.')); else if (m[0] === 'welcome') { clearTimeout(t); done = true; ok(m[1]); } }, lost: () => { if (done) this.hungUp(link); else fail(new Sorry('blocked', 'The line went dead while connecting. Please try again.')); } })
        .then((l) => { link = l; l.send('host', pack('hello', { v: VERSION, name: this.myName(), look: this.myLook(), token: this.token })); }, fail);
    }); if (back && !this.online) { link.end(); throw new Sorry('gone', 'The call was ended.'); } if (!hear || typeof hear.id !== 'string') { link.end(); throw new Sorry('blocked', 'The host answered in a language we do not have.'); }
    this.link = link; this.code = code; this.token = hear.token; this.heard = now(); if (!back) this.begin(str(hear.id, 8), false); else this.voice.start(); this.state = 'on'; for (const p of [...this.peers.values()]) if (!hear.peers?.some((x) => x?.id === p.id)) this.part(p.id, true);
    for (const x of Array.isArray(hear.peers) ? hear.peers.slice(0, MAX) : []) this.meet(x); this.sync.welcome(hear, back); this.G.events.emit('net:state', this.state);
  }
  begin(id, host) { this.sync.rename('me', id); this.online = true; this.isHost = host; this.id = id; this.state = 'on'; this.told = JSON.stringify([this.myName(), this.myLook()]); this.worker?.postMessage(33); this.sync.start(); this.voice.start(); this.G.events.emit('net:state', this.state); }
  /** Hang up. As a host this closes the lobby for everybody, who are told so. */
  leave(sudden = false) {
    if (!this.online) return; const link = this.link; if (this.isHost) this.all('end', {}); else this.toHost('bye', {}); if (sudden) link?.end(); else setTimeout(() => link?.end(), 250); this.alone();
  }
  /** Back to working by yourself, in the same place, with whatever is lying about. */
  alone(why) {
    if (!this.online) return; this.voice.stop(); this.link = null; this.links.clear(); const old = this.id; for (const id of [...this.peers.keys()]) this.part(id, true); this.online = false; this.isHost = true; this.id = 'me'; this.code = null; this.state = 'off'; this.token = null; this.worker?.postMessage(0); this.sync.rename(old, 'me'); this.sync.stop(); this.G.events.emit('net:state', this.state); if (why) this.G.toast?.(why, 'bell');
  }
  /** Guest: the line is dead. Keep ringing for a while, then carry on alone. */
  async hungUp(link) {
    if (!this.online || this.isHost || link !== this.link || this.state === 'back') return; this.state = 'back'; this.G.events.emit('net:state', this.state); this.G.toast?.('The line has gone quiet. Ringing back ...', 'bell'); const code = this.code, until = now() + RETURN - 5000; link?.end(); 
    while (this.online && this.code === code && now() < until) { try { await this.ring(code); this.G.toast?.('Connected again.', 'good'); return; } catch (x) { if (x.kind === 'full' || x.kind === 'version') break; } await new Promise((r) => setTimeout(r, 1200)); }
    if (this.online && this.code === code) this.alone('The host cannot be reached. The lobby is closed; you are playing alone now.');
  }

  // ------------------------------------------------------------ people
  meet(x) { const id = str(x?.id, 8); if (!id || id === this.id) return; let p = this.peers.get(id); const fresh = !p; if (!p) { p = new Peer(id); this.peers.set(id, p); } p.name = cleanName(x.name); p.look = cleanLook(x.look, this.G.avatars); if ('level' in x) p.level = x.level === null ? null : str(x.level, 24); if (typeof x.addr === 'string' && x.addr !== p.addr) { p.addr = x.addr.slice(0, 80); if (!fresh) { this.voice.gone(id); this.voice.met(p); } } if (fresh) { this.G.events.emit('net:join', p); this.voice.met(p); } return p; }
  part(id, quiet) { const p = this.peers.get(id); if (!p) return; this.sync.gone(id); this.voice.gone(id); this.peers.delete(id); this.G.events.emit('net:leave', p); if (!quiet) this.G.toast?.(`${p.name} has left.`, 'info'); }

  // ------------------------------------------------------------ the host's side
  hostEars() { return { open: (k) => this.links.set(k, { k, peer: null, since: now(), msgs: new Bucket(60, 240), bytes: new Bucket(120000, 400000), bad: 0 }), data: (k, b) => this.fromGuest(k, b), shut: (k) => this.quiet(k), again: () => { this.sync.epochUp(); }, lost: () => this.alone('The exchange has gone and did not come back. The lobby is closed.') }; }
  drop(l, why) { if (why) this.link?.send(l.k, pack('no', { why })); this.links.delete(l.k); setTimeout(() => this.link?.drop(l.k), 200); if (l.peer) this.farewell(l.peer.id); }
  farewell(id) { if (!this.peers.has(id)) return; this.part(id); this.all('left', { id }); }
  /** A guest's line died without a goodbye: keep the place warm for a while. */
  quiet(k) { const l = this.links.get(k); if (!l) return; this.links.delete(k); const p = l.peer; if (!p || p.link !== l) return; p.away = now(); p.link = null; p.level = null; p.track.clear(); this.sync.gone(p.id); this.all('at', { id: p.id, level: null }); }
  fromGuest(k, b) {
    const l = this.links.get(k); if (!l || !this.online) return; this.got += b.length; if (!l.msgs.take() || !l.bytes.take(b.length)) { if (++l.bad > 3000) this.drop(l, 'flood'); return; } const p = l.peer; l.heard = now();
    if (b[0] === FAST) { if (p) { try { this.sync.fast(b, p); } catch (e) { if (!(e instanceof RangeError)) console.error('net', e); l.bad += 10; } } return; }
    const m = unpack(b); if (!m) { l.bad += 10; return; } const [type, d] = m; if (type === 'hello') { if (!p) this.hello(l, d ?? {}); return; } if (!p) return;
    if (type === 'bye') { this.links.delete(k); this.link?.drop(k); this.farewell(p.id); } else if (type === 'ping') this.post(p, 'pong', num(d, 0, 1e12)); else if (type === 'me') { if (!d) return; this.meet({ id: p.id, name: d.name, look: d.look }); this.all('who', { id: p.id, name: p.name, look: p.look }, p.id); this.G.events.emit('net:join', p); }
    else this.hear(type, d, p.id);
  }
  hello(l, d) {
    if (d.v !== VERSION) return this.drop(l, 'version'); let p = typeof d.token === 'string' ? [...this.peers.values()].find((x) => x.token === d.token) : null; if (!p && this.peers.size >= MAX - 1) return this.drop(l, 'full'); const back = !!p; if (back) this.voice.gone(p.id);
    if (back) { if (p.link) { const o = p.link; this.links.delete(o.k); o.peer = null; this.link.drop(o.k); this.sync.gone(p.id); } } else { this.count = this.count % 250 + 1; while (this.peers.has(`p${this.count}`)) this.count = this.count % 250 + 1; }
    const id = back ? p.id : `p${this.count}`, others = [...this.peers.values()].filter((x) => x.id !== id); l.peer = p = this.peers.get(id) ?? new Peer(id); p.name = cleanName(d.name); p.look = cleanLook(d.look, this.G.avatars); p.link = l; p.away = 0; p.synced = false; p.addr = this.link.voice ? l.k : null; p.token ??= crypto.randomUUID?.() ?? `${Math.random()}${Math.random()}`; this.peers.set(id, p); p.clock = new Clock();
    const card = (x) => ({ id: x.id, name: x.name, look: x.look, level: x.level, addr: x.addr }); this.post(p, 'welcome', { id, token: p.token, peers: [{ id: this.id, name: this.myName(), look: this.myLook(), level: this.sync.level, addr: this.link.addr ?? null }, ...others.map(card)], ...this.sync.greeting() }); this.all('who', card(p), id);
    this.voice.met(p); if (!back) { this.G.events.emit('net:join', p); this.G.toast?.(`${p.name} has joined.`, 'good'); }
  }

  // ------------------------------------------------------------ the guest's side
  fromHost(b) {
    if (!this.online || this.isHost) return; this.got += b.length; this.heard = now(); const h = this.peers.get('p0'); if (b[0] === FAST) { if (h) { try { this.sync.fast(b, h); } catch (e) { if (!(e instanceof RangeError)) console.error('net', e); } } return; } const m = unpack(b); if (!m) return; const [type, d] = m;
    if (type === 'end' || type === 'no') { this.link?.end(); this.alone(type === 'end' ? 'The host has hung up. The lobby is closed; you are playing alone now.' : 'You have been disconnected.'); } else if (type === 'pong') { this.rtt = now() - num(d, 0, 1e12); } else if (type === 'who') { const known = this.peers.has(d?.id); const p = this.meet(d); if (p && known) this.G.events.emit('net:join', p); else if (p) this.G.toast?.(`${p.name} has joined.`, 'good'); } else if (type === 'left') this.part(str(d?.id, 8));
    else this.hear(type, d, 'p0');
  }

  // ------------------------------------------------------------ sending and receiving
  /** Messages for the systems of the game. A guest's always go to the host; the host's go to `to` or to everybody. */
  send(type, data, { to = null } = {}) { if (!this.online) return; const d = { type, data }; if (!this.isHost) this.toHost('msg', d); else if (to) { const p = this.peers.get(to); if (p) this.post(p, 'msg', d); } else this.all('msg', d); }
  on(type, fn) { if (!this.fns.has(type)) this.fns.set(type, new Set()); this.fns.get(type).add(fn); return () => this.fns.get(type)?.delete(fn); }
  hear(type, d, from) { try { if (type !== 'msg') return this.sync.hear(type, d, from); const t = str(d?.type, 24); for (const f of this.fns.get(t) ?? []) f(d.data, from); } catch (e) { console.error(`net ${type}`, e); } }
  raw(p, b, fast) { if (!p.link || !this.link) return; this.sent += b.length; this.link.send(p.link.k, b, fast); }
  post(p, type, data) { this.raw(p, pack(type, data)); }
  all(type, data, but = null) { const b = pack(type, data); for (const p of this.peers.values()) if (p.id !== but && p.link) this.raw(p, b); }
  toHost(type, data) { if (this.state === 'on') this.toHostRaw(pack(type, data)); } toHostRaw(b, fast) { if (this.state !== 'on' || !this.link) return; this.sent += b.length; this.link.send('host', b, fast); }
  sendMech(m) { if (this.online) this.sync.mech(m); } sendItemData(it) { if (this.online) this.sync.data(it); } announceItem(it) { if (this.online) this.sync.announce(it); } announceRemove(it) { if (this.online) this.sync.removed(it); }

  // ------------------------------------------------------------ voice, for the pages of the interface
  get voiceReady() { return this.voice.ready; } get mic() { return this.voice.on; } setMic(on) { return this.voice.set(on); } mute(id, on = true) { this.voice.mute(id, on); }

  update(dt) {
    const t = this.frameAt = now(); if (!this.online) return; this.sync.update(dt, t); this.voice.update(dt); if (t - this.beat < 2000) return; this.beat = t;
    if (this.isHost) { for (const l of this.links.values()) l.bad = Math.max(0, l.bad - 60); for (const p of [...this.peers.values()]) if (p.link && t - p.link.heard > SILENT) { const k = p.link.k; this.quiet(k); this.link.drop(k); } else if (!p.link && t - p.away > RETURN) this.farewell(p.id); for (const l of [...this.links.values()]) if (!l.peer && t - l.since > 10000) this.drop(l); this.all('beat', 0); }
    else if (this.state === 'on') { this.toHost('ping', t); if (t - this.heard > SILENT) this.hungUp(this.link); }
  }
}
export function install(G) { return new Net(G); }
