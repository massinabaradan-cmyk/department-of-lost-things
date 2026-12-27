// One world on several machines. The host's copy counts, except for things a guest holds, throws or kicks: whoever does that simulates the
// thing until it lies still, and tells the rest. Everybody has built the same place from the same seed, so only what changes is sent.
import * as THREE from 'three';
import { CFG } from '../core/config.js';
import { hash } from '../core/events.js';
import { ITEMS, spawnItem } from '../items/index.js';
import { LEVELS, loadLevel } from '../levels/index.js';
import { S, FAST, DELAY, Writer, Reader, writePose, readPose, now, num, str, vec, quat, plain, arr, r4, Track } from './wire.js';
const C = CFG.net, BATCH = 60, PHASES = ['lobby', 'count', 'prep', 'hunt', 'escape', 'results'], num8 = (id) => +String(id).slice(1) || 0, local = (id) => /^i\d+$/.test(id);
export class Sync {
  constructor(net) {
    this.net = net; this.G = net.G; this.epoch = 0; this.level = null; this.there = null; this.synced = false; this.byHash = new Map(); this.mechs = new Map(); this.dirtyMechs = new Set(); this.beasts = new Map(); this.w = new Writer(); this.at = { pose: 0, item: 0, beast: 0, game: 0, poll: 0, ask: 0, noise: 0 }; this.holds = [null, null]; this.muted = false; this.turn = 0; this.fwd = [];
    const on = (n, f) => this.G.events.on(n, f); on('item:add', (it) => this.adopt(it)); on('level:unload', () => { this.level = null; this.synced = false; this.byHash.clear(); this.mechs.clear(); this.dirtyMechs.clear(); this.beasts.clear(); this.holds = [null, null]; this.fwd.length = 0; if (this.net.online) this.tellLevel(); });
    on('level:ready', () => { if (this.net.online) this.arrive(); }); on('game:state', () => { this.gameNews = true; }); on('save:change', () => { this.gameNews = true; });
    on('noise', (n) => { const N = this.net; if (!N.online || N.isHost || !this.synced || now() - this.at.noise < 150) return; this.at.noise = now(); N.toHost('noise', { p: arr(n.pos), l: r4(num(n.loud, 0, 1, .5)), v: n.by === 'voice' }); });
    net.on('creature-tell', (d, from) => { if (!net.isHost) return; const c = this.G.creatures?.list.get(d?.id), p = net.peers.get(from); if (c && p?.head && p.head.distanceTo(c.pos) < 8) c.told?.(str(d.what, 24), d.data, from); });
  }
  get items() { return this.G.interact.items; }
  /** Really at work, not looking at the room behind the front desk. */
  inPlay() { const G = this.G; return !!(G.playing && G.level && !(G.menu?.open && G.menu.mode === 'front')); }

  // ------------------------------------------------------------ coming and going
  start() { this.level = null; this.synced = false; this.holds = [null, null]; this.game = null; for (const it of this.items.values()) this.adopt(it); if (this.net.isHost && this.inPlay()) this.arrive(); }
  stop() { const guest = !!this.there; this.synced = false; this.there = null; this.game = null; this.beasts.clear(); for (const it of this.items.values()) { it.net = null; it.remote = null; it.owner = null; this.G.interact.setRemoteHolders(it, []); it.body.setGravityScale(1, true); } for (const m of this.G.interact.mechs.values()) m.netV = undefined; if (guest) this.adoptBeasts(); const g = this.G.game; if (g) { try { g.alone(); } catch (e) { console.error(e); } } }
  /** The host has gone and its creatures are ours now. We only ever saw what they did, never what they had in mind: they start their day again. */
  adoptBeasts() { const K = this.G.creatures; if (!K || !this.G.level) return; for (const c of [...K.list.values()]) { const { type, pos, ...o } = c.opts; try { K.remove(c); K.spawn(type, pos, o); } catch (e) { console.error(e); } } }
  /** Tools are laid out per clerk, by id: ours changes when we go online and back. */
  rename(a, b) { const g = this.G.game; for (const d of [...[...this.items.values()].map((i) => i.data), ...(g?.state.cargo ?? []).map((c) => c.data), ...(g?.out ?? []).map((c) => c.data)]) if (d?.clerk === a) d.clerk = b; for (const it of this.items.values()) if (it.owner === a) it.owner = b; this.G.game?.rename(a, b); }
  greeting() { return { lv: this.net.isHost && this.level ? this.where() : null, game: this.snapshot() }; }
  where() { return { level: this.level, seed: this.G.level.seed, trip: this.trip(), e: this.epoch }; }
  trip() { return this.G.game?.state?.trip ?? 0; }
  welcome(h, again) {
    this.synced = false; this.there = this.place(h.lv); 
    if (h.game) this.game = h.game; if (this.inPlay()) this.level = this.G.levelId; this.tellLevel(); if (again) return; this.newcomer = true;
    // joined from a terminal: the room is built anew, so that nothing of our solitary shift is left lying in it
    if (this.inPlay()) { this.takeGame(true); }
  }
  place(l) { return l && Object.hasOwn(LEVELS, l.level) ? { level: l.level, seed: num(l.seed, -1e10, 1e10, 1), trip: num(l.trip, 0, 1e9), e: num(l.e, 0, 255) } : null; }
  tellLevel() { const N = this.net; if (N.isHost) { N.all('at', { id: N.id, level: this.level }); if (!this.level) N.all('lv', null); } else N.toHost('at', { level: this.level }); }
  arrive() { if (!this.inPlay()) return; this.level = this.G.levelId; for (const m of this.G.interact.mechs.values()) this.mechs.set(m.id, { v: m.value, n: m.count, was: m.value }); if (this.net.isHost) this.epochUp(); this.tellLevel(); }
  /** Host: whatever the guests know is out of date; they ask for the whole room again. */
  epochUp() { for (const p of this.net.peers.values()) p.synced = false; this.epoch = this.epoch % 255 + 1; if (this.level) this.net.all('lv', this.where()); }
  /** Somebody has gone, or let go of the telephone: what they held falls. */
  gone(id) { if (!this.net.isHost) return; const p = this.net.peers.get(id); if (p) p.synced = false; for (const it of this.items.values()) { const n = it.net; if (!n) continue; if (n.holders.some((h) => h[0] === id) || n.o === id) { n.holders = n.holders.filter((h) => h[0] !== id); this.rule(it); } } }

  // ------------------------------------------------------------ every frame
  update(dt, t) {
    const N = this.net, G = this.G, A = this.at; if (N.isHost && !this.level && this.inPlay()) this.arrive(); if (!N.isHost && !this.level && this.inPlay()) { this.level = G.levelId; for (const m of G.interact.mechs.values()) if (!this.mechs.has(m.id)) this.mechs.set(m.id, { v: m.value, n: m.count, was: m.value }); this.tellLevel(); if (this.newcomer) { this.newcomer = false; const l = G.level.spawns, at = l[num8(N.id) % (l.length || 1)]; if (at && !G.game?.ride) G.player.teleport(at.pos, at.yaw); } } // not on top of each other
    for (const p of N.peers.values()) this.pose(p); if (!N.isHost) this.guest(t); if (!this.level) return; this.carried = new Set(); for (const c of G.creatures?.list.values() ?? []) if (c.data.c) this.carried.add(c.data.c);
    const live = N.isHost || this.synced; if (live) { this.hands(); this.owners(t); } if (t - A.poll > 200) { A.poll = t; if (live) this.settle(); } if (this.dirtyMechs.size && t - (A.mech ?? 0) > 60 && live) { A.mech = t; this.sendMechs(); } if (this.dataNews?.size && live) this.sendData();
    if (N.isHost && this.gameNews && t - A.game > 150 || N.isHost && t - A.game > 5000) { A.game = t; this.gameNews = false; const s = this.snapshot(), k = JSON.stringify({ ...s, time: 0, countdown: s?.countdown > 0 }); if (k !== this.gameSaid || t - (A.clock ?? 0) > 4900) { this.gameSaid = k; A.clock = t; if (s) N.all('game', s); } }
    if (t - A.pose >= 1000 / C.poseHz - 3) { A.pose = t; this.sendFast(t); }
  }
  guest(t) {
    const G = this.G, h = this.there, A = this.at; if (this.game && this.inPlay()) this.takeGame(true); if (!h || !this.inPlay() || !this.level) { A.lost = 0; return; } const same = h.level === G.levelId && h.seed === G.level.seed && (!G.game || this.trip() === h.trip);
    if (same) { A.lost = 0; if (!this.synced && t - A.ask > 2500) { A.ask = t; this.ready(); } } else if (!G.game?.ride && !G.waking) { this.synced = false; A.lost ||= t; if (t - A.lost > 4000) { A.lost = 0; loadLevel(h.level, { seed: h.seed }).catch((e) => console.error(e)); } }
  }

  // ------------------------------------------------------------ the shift
  snapshot() { try { return this.G.game?.snapshot() ?? null; } catch (e) { console.error(e); return null; } }
  /** travel = false: only take the facts, because another room is about to be loaded. */
  takeGame(travel) { const s = this.game, g = this.G.game; this.game = null; if (!g || !plain(s, 60000) || !PHASES.includes(s.phase) || !Object.hasOwn(LEVELS, s.place) || !Number.isFinite(s.seed) || !['out', 'free', 'done', 'broken', 'crew'].every((k) => Array.isArray(s[k])) || !Number.isInteger(s.trip)) return; const p = this.G.playing; if (!travel) this.G.playing = false; try { g.apply(s); } finally { this.G.playing = p; } if (!travel) this.game = s; }

  // ------------------------------------------------------------ messages
  hear(type, d, from) {
    const N = this.net, host = N.isHost, p = N.peers.get(from); if (type === 'at') { const q = host ? p : N.peers.get(str(d?.id, 8)); if (!q) return; const l = d.level === null ? null : str(d.level, 24); if (l !== q.level) { q.level = l; q.track.clear(); } if (host) { if (!l) this.gone(from); N.all('at', { id: from, level: l }, from); } return; }
    if (host) { if (type === 'ready') return this.guestReady(p, d); if (type === 'noise') { const at = vec(d?.p); if (at && p.synced && p.head && at.distanceTo(p.head) < 30 && now() - (p.noiseT ?? 0) > 100) { p.noiseT = now(); this.G.events.emit('noise', { pos: at, loud: num(d.l, 0, 1), by: d.v ? 'voice' : from }); } return; } if (!p.synced || d?.e !== this.epoch) return; }
    else { if (type === 'lv') { this.there = this.place(d); this.synced = false; this.at.ask = 0; return; } if (type === 'game') { this.game = d; return; } if (type === 'world') return this.world(d); if (!this.synced || d?.e !== this.there?.e) return; }
    const f = this[`on_${type}`]; if (f && d && typeof d === 'object') f.call(this, d, from, p);
  }
  /** Say something about the room: a guest to the host, the host to every guest who is in it. */
  tell(type, d, but = null) { const N = this.net; if (!N.isHost) { if (this.synced) N.toHost(type, { e: this.there.e, ...d }); return; } for (const p of N.peers.values()) if (p.synced && p.id !== but) N.post(p, type, { e: this.epoch, ...d }); }

  // ------------------------------------------------------------ handing over the whole room
  card(it) { const c = [it.id, it.defId, arr(it.pos), arr(it.quat), it.data]; const n = it.net; if (n && (n.o || n.holders.length)) c.push(n.o, n.holders); return c; }
  shares(it) { return it.net && it.defId && !local(it.id); }
  ready() { const me = this.net.id, mine = [...this.items.values()].filter((it) => this.shares(it) && (it.id.startsWith(`tool:${me}:`) || it.id.startsWith(`${me}#`))).slice(0, 80).map((it) => this.card(it).slice(0, 5)); this.net.toHost('ready', { e: this.there.e, mine }); }
  guestReady(p, d) {
    if (!this.level || d?.e !== this.epoch || now() - (p.readyT ?? -1e4) < 1000) return; p.readyT = now(); for (const c of Array.isArray(d.mine) ? d.mine.slice(0, 80) : []) this.accept(c, p.id);
    p.synced = true; const list = [...this.items.values()].filter((it) => this.shares(it)).map((it) => this.card(it)), N = this.net, mechs = [...this.G.interact.mechs.values()].filter((m) => m.count || Math.abs(m.value) > .003).map((m) => [m.id, r4(m.value), m.count]), beasts = [...this.beasts.values()].map((b) => this.beastCard(b));
    let i = 0; do { N.post(p, 'world', { e: this.epoch, first: i === 0, items: list.slice(i, i + BATCH), ...(i + BATCH >= list.length ? { last: true, mechs, beasts } : {}) }); i += BATCH; } while (i < list.length);
  }
  world(d) {
    if (!this.level || !this.there || d?.e !== this.there.e || !Array.isArray(d.items) || this.synced) return; if (d.first) this.seen = new Set(); if (!this.seen) return;
    for (const c of d.items) { const it = this.put(c); if (!it) continue; this.seen.add(it.id); const n = it.net; n.rest = { p: it.pos.clone(), q: it.quat.clone() }; n.track.clear(); this.applyHold(it, typeof c[5] === 'string' ? c[5] : null, this.holders(c[6])); }
    if (!d.last) return; for (const it of [...this.items.values()]) if (this.shares(it) && !this.seen.has(it.id)) this.G.interact.removeItem(it, true); this.seen = null; this.synced = true; this.holds = [null, null];
    for (const m of Array.isArray(d.mechs) ? d.mechs : []) this.setMech(m, true); this.beasts.clear(); this.on_beasts({ l: d.beasts, all: true });
  }
  /** Make or move an item from its card. */
  put(c) {
    if (!Array.isArray(c) || typeof c[0] !== 'string' || c[0].length > 80 || local(c[0]) || !ITEMS.has(c[1])) return null; const p = vec(c[2]), q = quat(c[3]), data = plain(c[4]) ?? {}; if (!p || !q) return null; let it = this.items.get(c[0]);
    if (it && it.defId !== c[1]) { this.G.interact.removeItem(it, true); it = null; } if (!it) it = spawnItem(c[1], p, { id: c[0], quat: q, data }); else { this.setData(it, data); if (!it.holders.some((h) => h.local)) { it.setPose(p, q); it.body.setLinvel(ZERO, true); it.body.setAngvel(ZERO, true); } } if (it && !it.net) this.adopt(it); return it;
  }
  /** Host: something a guest has put into the world. Only under the guest's own name, and not without end. */
  accept(c, from) { const id = Array.isArray(c) ? c[0] : null; if (typeof id !== 'string' || !(id.startsWith(`tool:${from}:`) || id.startsWith(`${from}#`)) || this.items.has(id)) return; let n = 0; for (const k of this.items.keys()) if (k.startsWith(`tool:${from}:`) || k.startsWith(`${from}#`)) n++; if (n >= 80 || this.items.size > 400) return; const it = this.put(c); if (it) this.tell('item', { c: this.card(it) }, from); return it; }

  // ------------------------------------------------------------ things
  adopt(it) { if (!it.net) it.net = { h: hash(it.id), o: it.owner, holders: [], rest: null, track: new Track(), src: null, live: 0, still: 0, on: false, p: new THREE.Vector3(1e9, 0, 0), q: new THREE.Quaternion(), t: 0 }; this.byHash.set(it.net.h, it.id); it.remote = (dt) => this.drive(it, dt); }
  announce(it) { this.adopt(it); if (this.net.isHost || this.synced) (this.fresh ??= new Set()).add(it); }
  removed(it) { if (this.shares(it)) this.tell('del', { i: it.id }); }
  data(it) { if (this.shares(it) && !this.muted) (this.dataNews ??= new Set()).add(it); }
  sendData() { for (const it of this.dataNews) if (this.items.get(it.id) === it) this.tell('data', { i: it.id, d: it.data }); this.dataNews.clear(); }
  setData(it, d) { for (const k in it.data) if (!(k in d)) delete it.data[k]; Object.assign(it.data, d); }
  on_data(d, from) { const it = this.items.get(d.i), x = plain(d.d); if (!it || !x) return; if (this.net.isHost) { const n = it.net; if (n.holders.length && !n.holders.some((h) => h[0] === from) && n.o !== from) return; if (x.clerk !== it.data.clerk) { if (it.data.clerk === undefined) delete x.clerk; else x.clerk = it.data.clerk; } } this.setData(it, x); if (this.net.isHost) this.tell('data', { i: it.id, d: it.data }, from); }
  on_item(d, from) { if (this.net.isHost) { const it = this.accept(d.c, from), v = vec(d.v, 30); if (it && v) it.body.setLinvel(v, true); } else { const it = this.put(d.c); if (it) it.net.rest = { p: it.pos.clone(), q: it.quat.clone() }; } }
  on_del(d, from) { const it = this.items.get(d.i); if (!it) return; if (this.net.isHost) { if (it.net?.holders.some((h) => h[0] !== from) || it.def?.kind === 'lost') return; this.tell('del', { i: it.id }, from); } this.G.interact.removeItem(it, true); }

  // ---- hands. The table n.holders = [[player, hand, p, q]] is the host's; n.o is who simulates.
  /** What are my hands doing, and is it what I told everybody? */
  hands() {
    const I = this.G.interact, me = this.net.id; for (const i of [0, 1]) { const t = I.hold[i], it = t && !t.isMech && this.shares(t) ? t : null, old = this.holds[i]; if (it === old) continue; this.holds[i] = it;
      if (old && this.items.get(old.id) === old) { const mine = old.owner === me, v = old.body.linvel(), w = old.body.angvel(), m = { i: old.id, h: i, ...(mine ? { p: arr(old.pos), q: arr(old.quat), v: arr(v), w: arr(w) } : {}) }; if (this.net.isHost) this.letGo(old, me, i, m); else { old.net.holders = old.net.holders.filter((h) => !(h[0] === me && h[1] === i)); this.tell('drop', m); } }
      if (it) { const r = it.holders.find((h) => h.local && h.i === i); if (!r) { this.holds[i] = null; continue; } const p = arr(r.p), q = arr(r.q); if (it.net.o && it.net.o !== me && it.net.holders.some((h) => h[0] === it.net.o)) it.owner = it.net.o; if (this.net.isHost) this.take(it, me, i, p, q); else { it.net.claimT = now(); this.tell('grab', { i: it.id, h: i, p, q }); } } }
  }
  take(it, who, h, p, q) { const n = it.net; n.holders = n.holders.filter((x) => !(x[0] === who && x[1] === h)); n.holders.push([who, h, p, q]); this.rule(it, who); }
  letGo(it, who, h, m) { const n = it.net; n.holders = n.holders.filter((x) => !(x[0] === who && x[1] === h)); this.rule(it, null, m); }
  /** Host: who simulates it now? The first to have taken hold; after a throw, the thrower until it lies still. */
  rule(it, prefer = null, m = null) { const n = it.net, has = (id) => n.holders.some((h) => h[0] === id); let o = n.o; if (n.holders.length ? !has(o) : o && o !== this.net.id && !this.net.peers.get(o)?.synced) o = n.holders.length ? prefer && has(prefer) ? prefer : n.holders[0][0] : null; if (!n.holders.length && o === this.net.id) o = null; this.applyHold(it, o, n.holders); this.tell('hold', { i: it.id, o, hs: n.holders, ...(m?.v ? { p: m.p, q: m.q, v: m.v } : {}) }); }
  holders(l) { return (Array.isArray(l) ? l.slice(0, 16) : []).filter((h) => Array.isArray(h) && typeof h[0] === 'string' && (h[1] === 0 || h[1] === 1) && vec(h[2], 6) && quat(h[3])); }
  applyHold(it, o, hs) {
    const n = it.net, me = this.net.id, was = it.mine, old = it.holders; n.o = o; n.holders = hs; it.owner = o; if ((o ?? 'p0') !== n.src) { n.src = o ?? 'p0'; n.track.clear(); }
    const list = []; for (const [id, h, p, q] of hs) { if (id === me) continue; const peer = this.net.peers.get(id); if (!peer) continue; const k = old.find((x) => !x.local && x.player === id && x.i === h); list.push(k ?? { local: false, player: id, i: h, p: vec(p, 6), q: quat(q), hp: peer.hands[h].pos, hq: peer.hands[h].quat, ease: 0, reach: 0 }); }
    this.G.interact.setRemoteHolders(it, list); if (it.mine && !was) { it.body.setGravityScale(1, true); it.body.wakeUp(); it.body.setLinvel(it.vel, true); n.on = true; n.still = 0; }
  }
  on_grab(d, from, p) { const it = this.items.get(d.i), a = vec(d.p, 6), q = quat(d.q), h = d.h === 1 ? 1 : d.h === 0 ? 0 : -1; if (!it?.net || !a || !q || h < 0) return; if (p.head && p.head.distanceTo(it.pos) > 6) { this.tell('hold', { i: it.id, o: it.net.o, hs: it.net.holders }); return; } this.take(it, from, h, arr(a), arr(q)); }
  on_drop(d, from) { const it = this.items.get(d.i); if (!it?.net) return; const n = it.net, p = vec(d.p), q = quat(d.q), v = vec(d.v, 60), w = vec(d.w, 60), sim = n.o === from; if (sim && p && q && v) { n.track.push({ t: this.net.peers.get(from).clock.time, p, q, v }); it.vel.copy(v); } this.letGo(it, from, d.h === 1 ? 1 : 0, sim && p && q && v ? { p: arr(p), q: arr(q), v: arr(v) } : null); if (it.mine && v && sim && !n.holders.length) { it.setPose(p, q); it.body.setLinvel(v, true); if (w) it.body.setAngvel(w, true); } }
  on_hold(d) { const it = this.items.get(d.i); if (!it?.net) return; const hs = this.holders(d.hs), o = typeof d.o === 'string' ? d.o : null, v = vec(d.v, 60); this.applyHold(it, o, hs); it.net.claimT = 0; if (v && it.mine && !it.holders.some((h) => h.local)) it.body.setLinvel(v, true); if (!hs.length && o === null && it.net.rest === null) it.net.rest = { p: it.pos.clone(), q: it.quat.clone() }; }
  /** A guest has bumped into something, or a tool wants to fly by itself. */
  on_claim(d, from, p) { const it = this.items.get(d.i), n = it?.net; if (!n || n.holders.some((h) => h[0] !== from) || n.o && n.o !== from || this.carried?.has(it.id) || p.head && p.head.distanceTo(it.pos) > 8) { if (n) this.net.post(p, 'hold', { e: this.epoch, i: it.id, o: n.o, hs: n.holders }); return; } n.on = false; this.applyHold(it, from, n.holders); this.tell('hold', { i: it.id, o: from, hs: n.holders }); }
  on_rest(d, from) { const it = this.items.get(d.i), n = it?.net, p = vec(d.p), q = quat(d.q); if (!n || !p || !q || this.net.isHost && (n.o !== from || n.holders.length)) return; if (it.holders.some((h) => h.local)) return; const near = it.pos.distanceTo(p) < .6 && n.track.last; n.rest = { p, q }; if (!this.net.isHost) { n.o = null; it.owner = null; n.ending = near ? now() + DELAY : 0; if (!near) this.lay(it); } else { this.applyHold(it, null, []); this.lay(it); n.on = false; n.p.copy(p); n.q.copy(q); this.tell('rest', { i: it.id, p: arr(p), q: arr(q) }, from); } if (!near) n.track.clear(); }
  /** Put it exactly where it came to rest. */
  lay(it) { const n = it.net; it.setPose(n.rest.p, n.rest.q); it.body.setLinvel(ZERO, false); it.body.setAngvel(ZERO, false); it.body.sleep(); it.vel.set(0, 0, 0); n.track.clear(); n.ending = 0; n.off = 0; }
  /** What somebody else simulates: follow it, a moment late. Called by interact for everything that is not mine. */
  drive(it) {
    const n = it.net, N = this.net; if (!n || !N.online || !this.shares(it) || !N.isHost && !this.synced) return; if (this.carried?.has(it.id)) { it.body.setTranslation(it.object.position, true); it.body.setLinvel(ZERO, true); it.pos.copy(it.object.position); it.quat.copy(it.object.quaternion); n.track.clear(); n.rest = { p: it.pos.clone(), q: it.quat.clone() }; return; }
    const src = N.peers.get(n.src ?? 'p0'); if (n.ending && now() > n.ending) { this.lay(it); return; } const s = src && n.track.at(src.clock.time - DELAY);
    if (s && now() - n.live < 1500) { n.pv ??= new THREE.Vector3(); n.pv.lerpVectors(s.a.p, s.b.p, s.k); if (s.ahead) { n.pv.addScaledVector(s.a.v, s.ahead); if (!it.held) n.pv.y -= 4.9 * s.ahead * s.ahead; } it.quat.slerpQuaternions(s.a.q, s.b.q, s.k); it.vel.lerpVectors(s.a.v, s.b.v, s.k); it.body.setTranslation(n.pv, true); it.body.setRotation(it.quat, true); it.body.setLinvel(it.vel, true); it.pos.copy(n.pv); return; }
    if (!n.rest || n.o || it.held) return; const off = it.pos.distanceTo(n.rest.p); if (off < .015 && Math.abs(it.quat.dot(n.rest.q)) > .9995) { n.off = 0; return; } const P = this.G.player, near = P.head.distanceTo(it.pos) < 1.3 || P.hands.some((h) => h.pos.distanceTo(it.pos) < .5);
    if (near && it.vel.length() > .15 && now() - (n.claimT ?? 0) > 400) { n.claimT = now(); it.owner = N.id; it.body.wakeUp(); this.tell('claim', { i: it.id }); return; } n.off ||= now(); if (now() - n.off > 500) this.lay(it);
  }
  /** Things whose owner was changed by somebody else than us: a creature took it, a spring threw it. */
  owners() {
    const N = this.net, me = N.id; if (this.fresh?.size) { for (const it of this.fresh) if (this.items.get(it.id) === it) this.tell('item', { c: this.card(it), v: arr(it.body.linvel()) }); this.fresh.clear(); }
    for (const it of this.items.values()) { const n = it.net; if (!n || it.owner === n.o || !this.shares(it)) continue; if (N.isHost) { if (it.owner === null) { n.holders = n.holders.filter((h) => h[0] === me && it.holders.some((x) => x.local && x.i === h[1])); this.applyHold(it, null, n.holders); } else if (n.o && n.o !== me) { it.owner = n.o; continue; } else n.o = it.owner; this.tell('hold', { i: it.id, o: n.o, hs: n.holders }); } else if (it.owner === me && !it.held && now() - (n.claimT ?? 0) > 400) { n.claimT = now(); this.tell('claim', { i: it.id }); } }
  }
  /** Sections with the things I simulate that have moved, longest unsent first. */
  moving(w, t) {
    const N = this.net, me = N.id, out = []; for (const it of this.items.values()) {
      const n = it.net; if (!n || !it.mine || !this.shares(it) || this.carried?.has(it.id)) { if (n) n.on = false; continue; } if (!N.isHost && n.o !== me) continue; const b = it.body, moved = n.p.distanceToSquared(it.pos) > 6e-6 || Math.abs(n.q.dot(it.quat)) < .99999; if (b.isSleeping() && !n.on && !moved) continue; const w3 = b.angvel(), calm = it.vel.lengthSq() < .0025 && w3.x * w3.x + w3.y * w3.y + w3.z * w3.z < .02;
      if (!it.held && (b.isSleeping() || calm)) { if (n.on || moved && n.p.distanceTo(it.pos) > .006) { n.still ||= t; if (b.isSleeping() || t - n.still > 350) { n.on = false; n.still = 0; n.p.copy(it.pos); n.q.copy(it.quat); this.tell('rest', { i: it.id, p: arr(it.pos), q: arr(it.quat) }); if (it.owner === me) { it.owner = n.o = null; if (!N.isHost) n.rest = { p: it.pos.clone(), q: it.quat.clone() }; } continue; } } else continue; } else { n.still = 0; if (!n.on && !moved) continue; n.on = true; }
      if (!moved && t - n.t < 300) continue; out.push(it); }
    if (!out.length) return; out.sort((a, b) => a.net.t - b.net.t); if (out.length > 40) out.length = 40; w.u8(S.ITEMS).u8(num8(me)).u8(N.isHost ? this.epoch : this.there.e).u32(t).u8(out.length); for (const it of out) { const n = it.net; n.t = t; n.p.copy(it.pos); n.q.copy(it.quat); w.u32(n.h).mm(it.pos).q(it.quat).v16(it.vel, 500); }
  }
  itemsIn(r, from) {
    const N = this.net, src = r.u8(), e = r.u8(), t = r.u32(), n = r.u8(), id = N.isHost ? from.id : `p${src}`, peer = N.peers.get(id), ok = peer && (N.isHost ? from.synced && e === this.epoch : this.synced && e === this.there?.e); if (peer) peer.clock.hear(t); let good = 0; const f = N.isHost && ok ? new Writer(n * 23 + 8) : null; f?.u8(S.ITEMS).u8(num8(id)).u8(e).u32(t).u8(0);
    for (let i = 0; i < n; i++) { const h = r.u32(), p = r.mm(), q = r.q(), v = r.v16(500); if (!ok) continue; const it = this.items.get(this.byHash.get(h)), m = it?.net; if (!m || (m.o ?? 'p0') !== id || it.mine) continue; if (m.src !== id) { m.src = id; m.track.clear(); } m.track.push({ t, p, q, v }); m.live = now(); m.ending = 0; if (f) { good++; f.u32(h).mm(p).q(q).v16(v, 500); } }
    if (good) { f.b[7] = good; this.fwd.push({ id, b: f.done() }); }
  }

  // ------------------------------------------------------------ fast packets
  sendFast(t) {
    const N = this.net, G = this.G, w = this.w.reset().u8(FAST); t = Math.floor(t); const P = this.me ??= {}; P.head = G.player.head; P.quat = G.player.headQuat; P.hands = G.player.hands; P.vel = G.player.realVel ?? G.player.vel; P.grounded = G.player.grounded; writePose(w, num8(N.id), t, P);
    if (!N.isHost) { if (this.synced) this.moving(w, t); N.toHostRaw(w.done(), true); return; }
    this.beastly(w, t); const base = w.i; this.moving(w, t); const mine = w.done(); for (const p of N.peers.values()) { if (!p.link) continue; const o = new Writer(mine.length + 1024); o.bytes(p.synced ? mine : mine.subarray(0, base)); for (const q of N.peers.values()) if (q !== p && q.raw && q.level) o.bytes(q.raw); if (p.synced) for (const f of this.fwd) if (f.id !== p.id) o.bytes(f.b); N.raw(p, o.done(), true); } for (const q of N.peers.values()) q.raw = null; this.fwd.length = 0;
  }
  fast(b, from) {
    const r = new Reader(b), N = this.net; r.u8(); while (r.more) { const k = r.u8(); if (k === S.POSE) { const at = r.i - 1, o = readPose(r), id = N.isHost ? from.id : `p${o.src}`, p = N.peers.get(id); if (!p) continue; p.clock.hear(o.t); p.track.push(o); if (N.isHost) { p.raw = b.slice(at, r.i); p.raw[1] = num8(id); } } else if (k === S.ITEMS) this.itemsIn(r, from); else if (k === S.CREATURES && !N.isHost) this.beastsIn(r); else throw new RangeError('unknown section'); }
  }
  pose(p) {
    if (!p.level) return; const t = p.clock.time - DELAY, s = p.track.at(t); if (!s) return; const { a, b, k, ahead } = s; p.place.lerpVectors(a.p, b.p, k).addScaledVector(a.v, ahead); p.quat.slerpQuaternions(a.q, b.q, k); p.vel.lerpVectors(a.v, b.v, k); p.grounded = (k > .5 ? b : a).grounded; p.hands.forEach((h, i) => { const x = a.hands[i], y = b.hands[i]; h.pos.lerpVectors(x.p, y.p, k).addScaledVector(a.v, ahead); h.quat.slerpQuaternions(x.q, y.q, k); h.grip = x.grip + (y.grip - x.grip) * k; }); p.head = p.place;
  }

  // ------------------------------------------------------------ doors, levers, buttons
  mech(m) { if (this.muted || m.netV !== undefined && !m.hand || m.auto !== undefined && now() < (m.quiet ?? 0)) return; if (this.mechs.has(m.id)) this.dirtyMechs.add(m); }
  sendMechs() { const l = [...this.dirtyMechs].slice(0, 40).map((m) => { const r = this.mechs.get(m.id); r.v = m.value; r.n = m.count; return [m.id, r4(m.value), m.count]; }); this.dirtyMechs.clear(); if (l.length) this.tell('mech', { l }); }
  /** Whatever has stopped somewhere else than we last said: send where. Closing springs and tapped levers never say so themselves. */
  settle() { for (const m of this.G.interact.mechs.values()) { const r = this.mechs.get(m.id); if (!r || m.pok || m.arm && m.spring) continue; const still = Math.abs(m.value - r.was) < .002; r.was = m.value; if (still && m.netV === undefined && Math.abs(m.value - r.v) > .006 && !m.hand) { r.v = m.value; this.tell('mech', { l: [[m.id, r4(m.value), m.count, 1]] }); } } }
  on_mech(d, from) { const l = (Array.isArray(d.l) ? d.l.slice(0, 40) : []).filter((x) => Array.isArray(x) && typeof x[0] === 'string' && Number.isFinite(x[1]) && Math.abs(x[1]) < 8 && Number.isInteger(x[2]) && x[2] >= 0 && x[2] < 1e6); if (this.net.isHost && l.length) this.tell('mech', { l }, from); for (const x of l) this.setMech(x, false); }
  setMech([id, v, n, final], first) {
    const m = this.G.interact.mechs.get(id), r = this.mechs.get(id); if (!m || !r) return; r.v = v; r.n = n; const t0 = this.G.time, press = n !== m.count; if (!press && (m.hand || !final && !first && m.auto !== undefined && now() < (m.quiet ?? 0))) return;
    this.muted = true; try {
      if (press && first && n > m.count && n - m.count < 24) { m.sound = () => {}; while (m.count < n) m.setState({ v, n: m.count + 1 }); delete m.sound; } else m.setState({ v, n });
      // whatever this set in motion runs by itself on every machine: do not report it back
      if (press) for (const o of this.G.interact.mechs.values()) if (o !== m && o.lastTouch === t0) o.quiet = now() + 3000; if (!m.arm || !m.spring) { if (!m.arm && !press) m.auto = undefined; m.vel = 0; if (m.hand || m.pok) m.netV = undefined; } else m.netV = undefined;
    } finally { this.muted = false; }
  }

  // ------------------------------------------------------------ creatures: the host's think, ours are told
  beastCard(b) { return [b.i, b.t, b.p, b.y, b.s, b.v, b.h, b.d]; }
  beastly(w, t) {
    const G = this.G; if (!G.creatures || t - this.at.beast < 1000 / C.creatureHz - 5) return; this.at.beast = t; const list = G.creatures.snapshot(), news = [], move = [], gone = new Set(this.beasts.keys());
    for (const s of list) { gone.delete(s.i); const o = this.beasts.get(s.i), k = JSON.stringify([s.s, s.h, s.d]); if (!o || o.k !== k) news.push(this.beastCard(s)); if (!o || o.p.some((x, i) => x !== s.p[i]) || o.y !== s.y || o.v !== s.v || t - o.at > 2000) { move.push(s); s.at = t; } else s.at = o.at; s.k = k; s.hash = o?.hash ?? hash(s.i); this.beasts.set(s.i, s); } for (const i of gone) this.beasts.delete(i);
    if (news.length || gone.size) this.tell('beasts', { l: news, gone: [...gone] }); if (move.length > 60) move.length = 60; if (move.length) { w.u8(S.CREATURES).u8(this.epoch).u32(t).u8(move.length); for (const s of move) w.u32(s.hash).mm({ x: s.p[0], y: s.p[1], z: s.p[2] }).i16(s.y % (Math.PI * 2) * 5000).u8(num(s.v * 20, 0, 255)); }
  }
  on_beasts(d) {
    if (this.net.isHost) return; for (const c of Array.isArray(d.l) ? d.l.slice(0, 200) : []) { if (!Array.isArray(c) || !vec(c[2]) || typeof c[0] !== 'string' || typeof c[1] !== 'string') continue; const old = this.beasts.get(c[0]); this.beasts.set(c[0], { i: c[0], t: c[1], p: old?.p ?? c[2], y: old?.y ?? num(c[3], -1e4, 1e4), s: str(c[4], 24), v: old?.v ?? num(c[5], 0, 20), h: c[6] ? 1 : 0, d: plain(c[7]) ?? {}, hash: hash(c[0]), at: old?.at ?? 0 }); }
    for (const i of Array.isArray(d.gone) ? d.gone : []) this.beasts.delete(i); this.applyBeasts();
  }
  beastsIn(r) { const e = r.u8(), t = r.u32(), n = r.u8(), by = new Map([...this.beasts.values()].map((b) => [b.hash, b])); let any = false; for (let i = 0; i < n; i++) { const h = r.u32(), p = r.mm(), y = r.i16() / 5000, v = r.u8() / 20, b = by.get(h); if (!b || !this.synced || e !== this.there?.e || t < b.at) continue; b.p = arr(p); b.y = y; b.v = v; b.at = t; any = true; } if (any) this.applyBeasts(); }
  applyBeasts() { const K = this.G.creatures; if (!K || !this.level) return; K.apply([...this.beasts.values()]); for (const i of [...this.beasts.keys()]) if (!K.list.has(i)) this.beasts.delete(i); }
}
const ZERO = { x: 0, y: 0, z: 0 };
