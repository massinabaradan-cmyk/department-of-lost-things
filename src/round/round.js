// One round, from the lobby and back: who is the monster, what is still broken, who was caught, who got out. The host decides, everybody shows.
// Phases: lobby, count (5 s), prep (the monster is locked in), hunt (tasks), escape (breakers, shutter, run), results, lobby.
import * as THREE from 'three';
import { G } from '../core/g.js';
import { loadLevel } from '../levels/index.js';
import { Fade, Red } from '../game/fade.js';
import { bleed, puddle, gib, gory } from '../render/gore.js';
import { Geo } from '../render/geo.js';
import { Brute } from './brute.js';
import { Paul } from './paul.js';
import { TAKEDOWNS, kinds, hold } from './takedowns.js';
import { MONSTERS, pickMonster } from './monsters.js';
import { Bots } from './bots.js';
import { puff, updatePuffs, clearPuffs } from './puff.js';
export const TIME = { count: 5, prep: 14, hunt: 420, escape: 150, results: 16 }, GATE = 14, PLACES = { park: 'Talltown', plant: 'The Glove Works' }, BODY = { brute: Brute, paul: Paul }, LIVE = ['prep', 'hunt', 'escape'];
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = v3(0, 1, 0), clamp = THREE.MathUtils.clamp, arr = (p) => [p.x, p.y, p.z].map((x) => Math.round(x * 100) / 100), good = (p) => Array.isArray(p) && p.length === 3 && p.every((x) => Number.isFinite(x) && Math.abs(x) < 500);
const blank = () => ({ phase: 'lobby', place: 'lobby', seed: 1, trip: 0, t: 0, monster: null, type: 'paul', next: 'park', crew: [], out: [], free: [], done: [], broken: [], prog: {}, need: 3, gate: -1, names: {}, stat: { hits: 0, smash: 0, time: 0 }, tally: {}, result: null, last: null });
class Round {
  constructor() {
    this.state = blank(); this.seen = blank(); this.wish = {}; this.bots = []; this.ai = new Bots(this); this.fade = new Fade(); this.red = new Red(); this.falls = []; this.ride = false; this.ready = { swing: 0, charge: 0 }; this.act = { charge: 0, stun: 0, jaw: 0 }; this.shake = 0; this.heartT = 0; this.alarm = null; this.brutes = new Map(); const on = (t, f) => G.net?.on(t, f), host = () => !G.net?.online || G.net.isHost;
    on('wish', (d, from) => { if (host() && d) this.wish[from] = { role: ['monkey', 'monster', 'any'].includes(d.role) ? d.role : 'any', type: pickMonster(d.type) }; });
    on('start', () => { if (host()) this.start(); }); on('work', (d, from) => { if (host()) this.worked(String(d?.id).slice(0, 20), from); }); on('hit', (d, from) => { if (host()) this.hit(from, String(d?.v)); });
    on('smash', (d, from) => { if (host()) this.smashed(String(d?.id), from); }); on('flee', (d, from) => { if (host()) this.fled(from); }); on('oops', (d) => { if (!good(d)) return; if (host() && G.net?.online) G.net.send('oops', d); this.loud(d); }); on('down', (d) => { if (!host() && d && good(d.p) && Number.isFinite(d.yaw)) this.fall(d); });
    on('act', (d, from) => { if (!d || (from !== this.state.monster && !(from === 'p0'))) return; const w = String(d.id ?? from); if (w !== this.me) this.show(w, d); if (host()) G.net.send('act', { ...d, id: from }); });
    G.events.on('net:leave', (p) => { if (host()) this.left(p.id); }); G.events.on('net:join', (p) => { if (host()) { this.state.names[p.id] = p.name; this.say(); } }); G.events.on('net:state', () => { if (G.net?.online && !G.net.isHost) this.tellWish(); }); G.events.on('level:ready', () => this.arrived()); G.events.on('level:unload', () => { clearPuffs(); for (const f of this.falls) f.doll?.dispose(); this.falls = []; for (const b of this.brutes.values()) b.dispose(); this.brutes.clear(); });
  }
  get me() { return G.net?.id ?? 'me'; }
  get host() { return !G.net?.online || G.net.isHost; }
  get live() { return LIVE.includes(this.state.phase); }
  get playing() { return this.state.phase !== 'lobby' && this.state.phase !== 'count'; }
  get iAmMonster() { return this.playing && this.state.monster === this.me; }
  get ghosting() { const s = this.state; return this.playing && s.monster !== this.me && (!s.crew.includes(this.me) || this.lost(this.me)); }
  lost(id) { return this.state.out.includes(id) || this.state.free.includes(id); }
  alive() { return this.state.crew.filter((id) => !this.lost(id)); }
  /** Monkeys work, monsters and ghosts do not. */
  get canWork() { return !this.iAmMonster && !this.ghosting; }
  /** Bodies that are drawn some other way, or not at all. */
  hides(id) { return this.playing && (id === this.state.monster || this.lost(id) || !this.state.crew.includes(id)); }
  person(id) { return G.players().find((p) => (p.local ? this.me : p.id) === id); }
  name(id) { return id === this.me ? G.save?.data?.name ?? 'You' : this.state.names[id] ?? 'Somebody'; }

  // ------------------------------------------------------------ what the net and the host say
  snapshot() { return this.state; }
  say() { G.events.emit('game:state', this.state); this.changed(); }
  apply(s) { const t = this.state; this.state = { ...blank(), ...s }; if (Math.abs(t.t - s.t) < 1 && t.phase === s.phase) this.state.t = t.t; if ((s.place !== G.levelId || s.trip !== (this.at ?? 0)) && !this.ride) this.travel(); this.changed(); }
  rename(a, b) { const f = (x) => (x === a ? b : x), s = this.state; for (const k of ['crew', 'out', 'free']) s[k] = s[k].map(f); s.monster = f(s.monster); if (this.wish[a]) { this.wish[b] = this.wish[a]; delete this.wish[a]; } }
  /** The host is gone, or we have hung up: back to an empty lobby of our own. */
  alone() { const was = this.state; this.state = { ...blank(), trip: was.trip + 1, last: was.last }; this.bots = []; this.travel(); this.changed(); }
  left(id) { const s = this.state; if (!this.live) return; if (s.monster === id) return this.end('monkeys', 'The monster has left'); s.crew = s.crew.filter((x) => x !== id); s.out = s.out.filter((x) => x !== id); s.free = s.free.filter((x) => x !== id); this.say(); }
  tellWish() { const d = G.save?.data; const w = { role: this.role ?? 'any', type: pickMonster(d?.monster) }; this.wish[this.me] = w; if (G.net?.online && !G.net.isHost) G.net.send('wish', w); }
  setRole(r) { this.role = r; this.tellWish(); G.events.emit('round:role', r); }
  /** Where to next? Only the host picks. */
  turnMap() { if (!this.host) { G.toast?.('Whoever opened the lobby picks the place.', 'no'); return; } const L = Object.keys(PLACES); this.state.next = L[(L.indexOf(this.state.next) + 1) % L.length]; this.say(); }
  get nextPlace() { return PLACES[this.state.next] ?? ''; }
  ask(type, d = {}) { if (this.host) return false; G.net.send(type, d); return true; }

  // ------------------------------------------------------------ the host runs the round
  start() {
    if (this.ask('start')) return; const s = this.state; if (s.phase !== 'lobby' || this.ride) return; const peers = G.net?.online ? [...G.net.peers.keys()] : []; if (G.net?.online && !peers.length) { G.toast?.('Nobody else is here yet. Send the code to a friend, or leave the lobby to practise against bots.', 'warn'); return; }
    this.tellWish(); s.phase = 'count'; s.t = TIME.count; this.say();
  }
  cast() {
    const s = this.state, online = G.net?.online, ids = [this.me, ...(online ? G.net.peers.keys() : [])], W = (id) => this.wish[id] ?? { role: 'any', type: 'paul' }, pick = (l) => l[Math.floor(Math.random() * l.length)]; this.bots = []; Object.assign(s, blank(), { trip: s.trip + 1, phase: 'prep', place: PLACES[s.next] ? s.next : 'park', next: s.next, seed: this.seed ?? 1 + Math.floor(Math.random() * 1e6), t: TIME.prep, last: s.last });
    if (online) { const by = (r) => ids.filter((id) => W(id).role === r), l = by('monster'), a = by('any'); s.monster = pick(l.length ? l : a.length ? a : ids); s.crew = ids.filter((id) => id !== s.monster); } else { const beast = W(this.me).role === 'monster'; this.bots = this.ai.cast(beast); s.monster = beast ? this.me : 'b0'; s.crew = [...(beast ? [] : [this.me]), ...this.bots.filter((b) => b.id !== 'b0').map((b) => b.id)]; }
    s.type = W(s.monster).type; if (s.monster === 'b0') s.type = Math.random() < .75 ? 'paul' : 'brute'; for (const b of this.bots) if (b.beast) b.become(s.type, MONSTERS[s.type]); s.names = Object.fromEntries([...ids.map((id) => [id, id === this.me ? G.save?.data?.name ?? 'You' : G.net.peers.get(id)?.name]), ...this.bots.map((b) => [b.id, b.name])]); s.need = Math.min(6, 3 + (s.crew.length > 2 ? 1 : 0) + (s.crew.length > 4 ? 1 : 0) + (s.crew.length > 6 ? 1 : 0)); this.settled = false; this.say(); this.travel();
  }
  /** Go where the state says we are. */
  async travel() {
    if (this.ride) return; this.ride = true; const go = async () => { const s = this.state; this.at = s.trip; const spawn = Math.max(0, s.crew.indexOf(this.me)); await loadLevel(s.place, { seed: s.seed, spawn }).catch((e) => console.error(e)); this.ride = false; if (this.state.trip !== this.at || this.state.place !== G.levelId) this.travel(); else this.fade.to(0, .5); };
    if (G.engine.manual || !G.level) { this.fade.to(1, .01); return go(); } this.fade.to(1, .35, go);
  }
  arrived() { this.dress(); if (this.mapUp) { if (this.iAmMonster) { const c = G.level.marks.cage[0]; G.player.teleport(c.pos, c.yaw); } this.ai.place(); if (this.ghosting) this.haunt(); this.lastKind = null; G.toast?.(this.iAmMonster ? `You are ${MONSTERS[this.state.type].name}. The cage opens soon.` : this.ghosting ? 'A round is running. You watch until the next one.' : `You are a monkey. Repair ${this.state.need} machines, then run.`, this.iAmMonster ? 'warn' : 'good'); if (this.iAmMonster) G.audio?.play(this.M.sound.breath, {}); } }
  /** Is the map of this round standing? */
  get mapUp() { return this.state.place !== 'lobby' && G.levelId === this.state.place; }
  get M() { return MONSTERS[this.state.type] ?? MONSTERS.paul; }
  get words() { return { open: 'Throw both breakers to open the loading bay.', guard: 'They are leaving. Guard the breakers or the loading bay.', gate: 'The loading bay is opening.', back: 'The shutter came down again', ...G.level?.words }; }
  /** Is the monster pretending to be scenery? Then nothing may give it away. */
  get posing() { const a = this.acts?.get(this.state.monster); return !!a && a.k === 'pose' && G.time < a.until; }
  /** The body I should have right now. */
  dress() { const p = G.player, s = this.iAmMonster ? MONSTERS[this.state.type].size : 1; if (p.size !== s) { const feet = p.head.clone(); feet.y -= .62 * p.size - .02; p.setSize(s); p.teleport(feet, p.yaw); } G.interact.idle = this.iAmMonster || this.ghosting; p.speedMul = 1; if (!this.ghosting) p.ghost = null; }
  worked(id, who) {
    if (this.host === false) return; const s = this.state, t = G.level?.tasks?.find((x) => x.id === id), p = this.person(who); if (!t || !p || !s.crew.includes(who) || this.lost(who) || p.head.distanceTo(t.pos) > 5.5) return; if (t.final ? s.phase !== 'escape' : s.phase !== 'hunt' && s.phase !== 'prep') return; if (s.done.includes(id)) return;
    const n = (s.prog[id] ?? 0) + 1; s.prog = { ...s.prog, [id]: n }; if (n >= (t.steps ?? 1)) { s.done.push(id); s.tally = { ...s.tally, [who]: (s.tally[who] ?? 0) + 1 }; if (!t.final && s.done.length >= s.need) { s.phase = 'escape'; s.t = TIME.escape; } if (t.final && G.level.tasks.filter((x) => x.final).every((x) => s.done.includes(x.id))) s.gate = 0; } this.say();
  }
  /** I did a step of a task. */
  work(id) { if (!this.canWork || !this.live) return; if (!this.ask('work', { id })) this.worked(id, this.me); }
  /** Something went wrong, loudly. The monster gets a direction. */
  oops(pos) { const p = arr(pos); G.noise(pos, 1, 'task'); if (G.net?.online) G.net.send('oops', p); if (this.host) this.loud(p); }
  loud(p) { this.alarm = { pos: v3(...p), t: 6 }; }
  hit(by, v) {
    const s = this.state; if (s.monster !== by || s.phase !== 'hunt' && s.phase !== 'escape' || !s.crew.includes(v) || this.lost(v) || G.time < (this.busyUntil ?? 0)) return; const a = this.person(by), b = this.person(v); if (!a || !b || a.head.distanceTo(b.head) > 5) return; const L = kinds(s.type), k = L.filter((x) => x !== this.lastKind)[Math.floor(Math.random() * Math.max(1, L.length - 1))] ?? L[0], K = TAKEDOWNS[k]; this.lastKind = k; this.busyUntil = G.time + K.down + .4;
    s.out.push(v); s.stat.hits++; const p = a.head.clone(); p.y -= this.M.eye; const yaw = Math.atan2(a.head.x - b.head.x, a.head.z - b.head.z), d = { v, m: by, k, p: arr(p), yaw: Math.round(yaw * 1000) / 1000 }; if (K.away) { const from = p.clone().setY(p.y + .8), h = G.physics.sweep(from, from.clone().add(v3(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(8)), .2); d.far = Math.round(clamp(h ? h.pos.distanceTo(from) - .1 : 8, 1.4, 8) * 100) / 100; } if (G.net?.online) G.net.send('down', d); this.fall(d); this.say();
  }
  smashed(id, who) { const s = this.state, b = G.level?.barricades?.find((x) => x.id === id), p = this.person(who); if (!b || who !== s.monster || s.broken.includes(id) || !p || p.head.distanceTo(b.pos) > 5) return; s.broken.push(id); s.stat.smash++; this.say(); }
  fled(who) { const s = this.state, z = G.level?.exit, p = this.person(who); if (s.phase !== 'escape' || s.gate < 1 || !z || !p || !s.crew.includes(who) || this.lost(who) || !(G.level.exits ?? [z]).some((e) => p.head.distanceTo(e) < 11)) return; s.free.push(who); this.say(); }
  end(win, why) {
    const s = this.state; if (!this.live) return; s.phase = 'results'; s.t = TIME.results; s.stat.time = Math.round(s.stat.time); s.result = { win, why, out: s.out.length, free: s.free.length, crew: s.crew.length, tasks: s.done.filter((d) => !G.level?.tasks?.find((t) => t.id === d)?.final).length, need: s.need, hits: s.stat.hits, smash: s.stat.smash, time: s.stat.time, monster: this.name(s.monster), type: s.type, list: s.crew.map((id) => [this.name(id), s.free.includes(id) ? 'out' : s.out.includes(id) ? 'caught' : 'left behind', s.tally[id] ?? 0]) }; s.last = s.result; this.say();
  }
  hostUpdate(dt) {
    const s = this.state; if (s.phase === 'lobby' || this.ride) return; if (s.phase === 'prep' && !this.settled) { this.wait = (this.wait ?? 0) + dt; if (G.net?.online && this.wait < 25 && [...G.net.peers.values()].some((p) => p.level !== s.place)) { s.t = TIME.prep; return; } this.wait = 0; this.settled = true; this.say(); }
    if (this.live) s.stat.time += dt; if (s.gate >= 0 && s.gate < GATE) { const g = s.gate; s.gate = Math.min(GATE, g + dt); if (g < 1 && s.gate >= 1 || s.gate === GATE) this.say(); }
    if (this.live && s.phase !== 'prep' && !this.alive().length && !this.falls.some((f) => f.t < f.K.down)) return this.end(s.free.length && s.free.length >= s.out.length ? 'monkeys' : 'monster', s.free.length ? `${s.free.length} got out, ${s.out.length} did not` : 'Nobody got out');
    if (s.t > 0) return; if (s.phase === 'count') this.cast(); else if (s.phase === 'prep') { s.phase = 'hunt'; s.t = TIME.hunt; this.say(); } else if (s.phase === 'hunt' || s.phase === 'escape') this.end(s.free.length > s.crew.length - s.free.length ? 'monkeys' : 'monster', s.phase === 'hunt' ? 'The night shift ran out' : this.words.back); else if (s.phase === 'results') { this.bots = []; this.state = { ...blank(), trip: s.trip + 1, last: s.last, names: s.names, next: s.next }; this.say(); this.travel(); }
  }

  // ------------------------------------------------------------ what everybody sees of a change
  changed() {
    const a = this.seen, b = this.state, play = (n, o = {}) => G.audio?.play(n, o); this.seen = { phase: b.phase, done: [...b.done], out: [...b.out], free: [...b.free], broken: [...b.broken], gate: b.gate, trip: b.trip, prog: b.prog }; if (a.trip !== b.trip) { a.done = a.out = a.free = a.broken = []; this.alarm = null; }
    if (a.phase !== b.phase) {
      if (b.phase === 'hunt') { play('round_horn'); G.toast?.(this.iAmMonster ? 'The cage is open. Hunt.' : 'It is out.', 'warn'); } if (b.phase === 'escape') { play('siren'); G.toast?.(this.iAmMonster ? this.words.guard : `Enough machines run. ${this.words.open}`, 'warn'); }
      if (b.phase === 'results') { play(b.result?.win === (this.iAmMonster ? 'monster' : 'monkeys') ? 'task_done' : 'caught_far'); this.record(); } if (b.phase === 'count') play('bell');
    }
    if (this.mapUp) for (const d of b.done) if (!a.done.includes(d)) { play('task_done'); const t = G.level?.tasks?.find((x) => x.id === d); if (t && a.trip === b.trip) G.toast?.(t.final ? `${t.name}: thrown` : `${t.name} works again. ${Math.min(b.need, b.done.length)} of ${b.need}`, this.iAmMonster ? 'warn' : 'good'); }
    if (b.gate >= 1 && !(a.gate >= 1)) { play('siren'); G.toast?.(this.iAmMonster ? this.words.gate : `${this.words.gate} Run.`, 'warn'); }
    for (const d of b.free) if (!a.free.includes(d)) { G.toast?.(d === this.me ? 'You got out.' : `${this.name(d)} got out.`, this.iAmMonster ? 'warn' : 'good'); if (d === this.me) this.haunt(); }
    for (const id of b.broken) if (!a.broken.includes(id)) { const q = G.level?.barricades?.find((x) => x.id === id); if (q) { q.smash(); play('planks_break', { pos: q.pos }); puff(q.pos, { n: 16, colors: [0xc98a4a, 0x8a5a30, 0xe0b070], size: .16, speed: 4 }); this.jolt(q.pos, .7); } }
    if (G.level && !this.ride && a.trip === b.trip && b.place === G.levelId) this.dress();
  }
  record() { const d = G.save?.data, r = this.state.result; if (!d?.stats || !r || this.recorded === this.state.trip) return; this.recorded = this.state.trip; const s = this.state, mine = s.crew.includes(this.me); if (!mine && s.monster !== this.me) return; d.stats.rounds++; if (mine) { d.stats[s.free.includes(this.me) ? 'escaped' : 'caught']++; d.stats.tasks += s.tally[this.me] ?? 0; } else { d.stats.asMonster++; d.stats.takedowns += r.hits; } if ((r.win === 'monster') === !mine) d.stats.wins++; G.save.commit(); }
  // ------------------------------------------------------------ a takedown, on every machine
  fall(d) {
    const p = this.person(d.v), mine = d.v === this.me, f = { ...d, K: TAKEDOWNS[d.k] ?? TAKEDOWNS.slam, t: 0, feet: v3(...d.p), mine, eye: this.M.eye }; const look = mine ? G.save?.data?.look : p?.look; f.head = p?.head?.clone() ?? f.feet.clone(); f.pose = { head: f.head.clone(), quat: new THREE.Quaternion(), vel: v3(), grounded: false, hands: [0, 1].map(() => ({ pos: v3(), quat: new THREE.Quaternion(), grip: 0 })) }; f.doll = G.avatars?.make({ look, name: this.name(d.v), pose: f.pose }); if (f.doll) { G.scene.add(f.doll.object); f.doll.object.visible = !(mine && !G.xr); }
    f.hands = [0, 1].map(() => ({ pos: v3(), quat: new THREE.Quaternion() })); this.falls.push(f); const fr = this.acts?.get(d.m); if (fr) fr.until = 0; if (d.m === this.me) this.pose = null; if (d.m === this.me) { G.player.frozen = true; G.player.vel.set(0, 0, 0); G.player.dash = null; }
    if (mine) { for (const i of [0, 1]) if (G.interact.hold[i]) G.interact.release(i, true); G.interact.idle = true; G.player.ghost = (dt) => this.taken(f, dt); if (G.xr) this.fade.to(1, .1, () => this.fade.to(0, .5)); } else if (!this.iAmMonster) G.toast?.(`${this.name(d.v)} was caught.`, 'warn');
  }
  /** Eyes of the caught: on a screen you are lifted and slammed; in a headset you stand beside it, because nobody should shake your head for you. */
  taken(f, dt) {
    const p = G.player; if (G.xr || f.t > f.K.slam) { const side = v3(2.4, 1.15, -2.3).applyAxisAngle(UP, f.yaw), at = f.feet.clone().add(side), hit = G.physics.sweep(f.feet.clone().setY(f.feet.y + 1.1), at, .2); if (hit) at.copy(hit.pos); this.stand(at, f.feet.clone().addScaledVector(v3(0, 0, -1).applyAxisAngle(UP, f.yaw), 1).setY(f.feet.y + .6), !f.put); f.put = true; if (f.t > f.K.down + 1.2) this.haunt(); return; }
    const near = clamp(f.t / .3, 0, 1); p.head.copy(f.pose.head).addScaledVector(v3(0, 0, -1).applyAxisAngle(UP, f.yaw), .55 * near); p.head.y -= .35 * near; p.origin.copy(p.head); const to = v3(0, f.eye + .05, -.35).applyAxisAngle(UP, f.yaw).add(f.feet).sub(p.head), k = 1 - Math.exp(-14 * dt), yaw = Math.atan2(-to.x, -to.z), d = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)); p.yaw += d * k; p.pitch += (clamp(Math.atan2(to.y, Math.hypot(to.x, to.z)), -1.3, 1.3) - p.pitch) * k;
  }
  /** Put the eyes at a point, looking at another. A headset is only placed once and turns by itself. */
  stand(at, look, first = true) { const p = G.player, d = look.clone().sub(at), yaw = Math.atan2(-d.x, -d.z); if (G.xr) { if (first) p.teleport([at.x, at.y - .6, at.z], yaw); else { p.head.copy(p.tracked().applyAxisAngle(UP, p.yaw).add(p.origin)); } return; } p.head.copy(at); p.origin.copy(at); if (first) { p.yaw = yaw; p.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); } }
  /** From now on: follow the others about. Click (or the trigger) for the next one. */
  haunt() {
    G.interact.idle = true; if (G.player.size !== 1) G.player.setSize(1); let i = 0, put = null, was = 0; const p = G.player; p.pitch = -.2; p.ghost = () => {
      const l = [...this.alive().filter((x) => x !== this.me), this.state.monster].map((id) => [id, this.person(id)]).filter(([id, q]) => q?.head && id !== this.me), I = G.input, press = G.xr ? Math.max(I.hands[0].trigger, I.hands[1].trigger) > .6 : I.mouse.lp; if (press && !was) { i++; put = null; } was = press; if (!l.length) { if (!put && G.level?.marks.watch) { put = true; const w = G.level.marks.watch[0]; this.stand(w.pos.clone().setY(w.pos.y + 1), w.pos.clone().add(v3(-Math.sin(w.yaw), .6, -Math.cos(w.yaw)))); } if (I.locked && !G.xr) turn(); this.watching = null; return; }
      const [id, q] = l[i % l.length]; this.watching = id; if (G.xr) { if (!put || p.head.distanceTo(q.head) > 6.5) { const at = q.head.clone().add(v3(0, .7, 2).applyAxisAngle(UP, E.setFromQuaternion(q.quat, 'YXZ').y)), h = G.physics.sweep(q.head, at, .2); this.stand(h ? h.pos : at, q.head); put = at; this.fade.v = 1; this.fade.to(0, .3); } else this.stand(p.head, q.head, false); return; }
      turn(); const back = p.forward(v3()).multiplyScalar(-(id === this.state.monster ? 3.4 : 2.3)), from = q.head.clone().setY(q.head.y + .25), at = from.clone().add(back), h = G.physics.sweep(from, at, .15); p.head.lerp(h ? h.pos : at, put ? .35 : 1); put = true; p.origin.copy(p.head);
    }; const turn = () => { const M = G.input.mouse; p.yaw -= M.dx * .0022; p.pitch = clamp(p.pitch - M.dy * .0022, -1.4, .9); p.headQuat.setFromEuler(E.set(p.pitch, p.yaw, 0, 'YXZ')); };
  }
  jolt(pos, k) { const d = pos ? G.player.head.distanceTo(pos) : 0; this.shake = Math.max(this.shake, k * clamp(1.3 - d / 12, 0, 1)); if (G.xr && d < 6) for (const i of [0, 1]) G.input.haptic(i, k, 60); }
  updateFalls(dt) {
    for (const f of [...this.falls]) {
      const was = f.t; f.t += dt; const K = f.K, SLAM = K.slam, DOWN = K.down; for (const [w, n, j] of K.cues) if ((was < w || !was && !w) && f.t >= w) { G.audio?.play(n, { pos: f.pose.head.clone() }); if (j) this.jolt(f.pose.head, j); if (j > .25 && w < SLAM) bleed(f.pose.head, { n: 7, spread: 1.4, floor: f.feet.y }); } const T = hold(K, f.t, f.feet, f.yaw, f.hands, f), P = f.pose, at = v3(...T.p).applyAxisAngle(UP, f.yaw).add(f.feet); if (f.t < .22) at.lerp(f.head, 1 - f.t / .22); P.head.copy(at); P.quat.setFromEuler(E.set(T.pitch - .2, f.yaw + Math.PI, T.roll ?? 0, 'YXZ')); const w = f.t < SLAM ? 1 : 0; P.hands.forEach((h, i) => { const s = i ? 1 : -1; h.pos.set(s * (.5 + .1 * Math.sin(f.t * 31 + i)), .2 + .25 * Math.sin(f.t * 27 + i * 2) * w, .1).applyAxisAngle(UP, f.yaw).add(at); h.quat.copy(P.quat); });
      if (was < SLAM && f.t >= SLAM) { const c = at.clone().setY(f.feet.y + .15); if (gory()) puff(c, { n: 8, colors: [0x8a8078, 0x6a625c], size: .1, speed: 2.6 }); else puff(c, { n: 26, colors: [0xfff4dc, 0xffe6f0, 0xf6e4bc], size: .15, speed: 4.2 }); if (!gory()) puff(c, { n: 9, colors: [0xffe14a], size: .12, speed: 5.5, glow: 1, star: true }); this.jolt(c, 1); this.burst(f, c); if (f.mine) { this.red.hit(); G.player.head.copy(at); if (!G.xr) { this.fade.v = 1; this.fade.to(1, .4, () => this.fade.to(0, .35)); f.dark = f.t; } f.put = false; if (f.doll) f.doll.object.visible = true; } }
      if (f.doll) { if (f.t < SLAM) { f.doll.update(P, dt); if (T.s) { f.doll.object.scale.set(...T.s); f.doll.object.position.y -= 0; } } else if (K.after) { f.doll.update(P, dt); f.doll.object.scale.set(...K.after); f.doll.shadow.visible = false; } else { const q = Math.min(1, (f.t - SLAM) * 9), sq = f.t < SLAM + .5 ? .1 + .12 * Math.abs(Math.sin((f.t - SLAM) * 16)) * (1 - (f.t - SLAM) * 2) : .1; f.doll.object.scale.set(1 + .75 * q, 1 - (1 - sq) * q, 1 + .75 * q); f.doll.object.position.y = f.feet.y + .06; f.doll.shadow.visible = false; } }
      if (f.dark && f.t - f.dark > .35) { f.dark = 0; this.fade.to(0, .35); }
      if (was < DOWN && f.t >= DOWN && f.m === this.me) { G.player.frozen = false; this.ready.swing = G.time + .3; } if (f.t > 14) { f.doll?.dispose(); this.falls.splice(this.falls.indexOf(f), 1); }
    }
  }
  /** What a slam leaves: a pool that spreads, spray, and parts that fly and stay. With gore off the same shapes are ink and stuffing. */
  burst(f, c) {
    const up = v3(0, 2.4, 0), look = f.doll?.look ?? {}, tint = Number.isFinite(look.body) ? look.body : 0xffffff; bleed(c, { n: 30, dir: up, spread: 2.6, size: 1.35, floor: f.feet.y }); puddle(f.feet, { size: 2.3, sec: 5 }); const side = v3(Math.sin(f.yaw + 1), 0, Math.cos(f.yaw + 1)); puddle(f.feet.clone().addScaledVector(side, .9), { size: 1.2, sec: 2, kind: 'spray' }); G.audio?.play('gore_taken', { pos: c }); G.audio?.play('gore_squelch', { pos: c });
    const at = c.clone().setY(c.y + .25); [['ribcage', .42], ['hand', .24], ['hand', .22], ['organ', .24], ['eyeball', .13], ['spine', .34]].forEach(([kind, size], i) => { const g = new Geo(); gib(g, kind, [0, 0, 0], size, kind === 'hand' ? { tint } : {}); const o = g.build({}), a = i * 1.05 + f.yaw, sp = 1.3 + (i * .37) % 1.2; o.position.copy(at); G.level.group.add(o); const vel = v3(Math.sin(a) * sp, 2.6 + (i % 3) * .7, Math.cos(a) * sp), spin = 5 + i; let rest = false; G.level.tick((_, dt) => { if (rest) return; vel.y -= 9.8 * dt; const to = o.position.clone().addScaledVector(vel, dt), hit = G.physics.sweep(o.position, to, .06); if (hit) { if (hit.normal && Math.abs(hit.normal.y) < .5) { vel.x *= -.3; vel.z *= -.3; } else { rest = true; o.position.y = Math.max(f.feet.y + size * .18, o.position.y); bleed(o.position, { n: 2, spread: .3, floor: f.feet.y }); return; } } else o.position.copy(to); if (o.position.y < f.feet.y + size * .18) { o.position.y = f.feet.y + size * .18; rest = true; bleed(o.position, { n: 2, spread: .3, floor: f.feet.y }); return; } o.rotation.x += spin * dt; o.rotation.z += spin * .6 * dt; }); });
  }
  // ------------------------------------------------------------ being the monster
  /** Tell the others what the hands alone do not show. */
  tellAct(d) { this.show(this.me, d); if (G.net?.online) G.net.send('act', { ...d, id: this.me }); }
  tellAct2(id, k, s) { this.show(id, { k, s }); }
  show(id, d) { const a = this.acts ??= new Map(); const k = ['stun', 'charge', 'pose', 'none', 'door'].includes(d.k) ? d.k : 'none', was = a.get(id); a.set(id, { k, until: G.time + clamp(+d.s || 0, 0, 900) }); const p = this.person(id), M = this.M.sound; if (!p) return; if (k === 'stun' || k === 'charge') G.audio?.play(M[k], { pos: p.head.clone(), follow: p.head }); else if (k === 'pose' || was?.k === 'pose') G.audio?.play('paul_fold', { pos: p.head.clone(), vol: k === 'pose' ? .3 : .8 }); else if (k === 'door') G.audio?.play('hatch', { pos: p.head.clone() }); }
  others() { return this.alive().map((x) => this.person(x)).filter((q) => q?.head); }
  prey(from, dir, reach, r) { let best = null; for (const [id, p] of [...G.others()]) { if (!this.state.crew.includes(id) || this.lost(id)) continue; const d = p.head.clone().sub(from); const l = d.length(), y = Math.abs(d.y); if (l > reach || y > 2.6 || !G.physics.clear(from, p.head)) continue; d.y = 0; if (dir && l > .9 && d.normalize().dot(dir) < r) continue; if (!best || l < best.l) best = { id, l }; } return best?.id ?? null; }
  strike(v) { if (!this.ask('hit', { v })) this.hit(this.me, v); }
  hunt(dt) {
    const p = G.player, M = MONSTERS[this.state.type], I = G.input, s = this.state, free = s.phase === 'hunt' || s.phase === 'escape', T = G.time, flat = p.forward(v3()).setY(0).normalize(), C = this.charge; for (const h of p.hands) h.punch = false; p.speedMul = I.down('ShiftLeft') ? M.run / 5.2 : M.walk / 3.3; if (s.phase === 'escape') p.speedMul *= 1.08; if (!free || p.frozen) { this.swing = null; return; }
    const paul = s.type === 'paul', press2 = G.xr ? I.hands[0].a || I.hands[1].a : I.mouse.rp, edge = press2 && !this.was2; this.was2 = press2;
    if (paul && !C && T >= (this.dizzy ?? 0)) { // a sign, or a door, or a sign that jumps
      if (this.pose) { this.pose.t += dt; p.speedMul = 0; const go = G.xr ? p.hands.some((h) => h.speed - p.vel.length() > 3) : I.mouse.lp; if (go && this.pose.t > .3) { const ok = this.pose.t > M.pounce.ready; this.pose = null; this.tellAct({ k: ok ? 'charge' : 'none', s: M.pounce.sec }); if (ok) { this.charge = { t: 0, pounce: true }; p.dash = { x: flat.x * M.pounce.speed, z: flat.z * M.pounce.speed, t: M.pounce.sec }; } } else if (edge) { this.pose = null; this.tellAct({ k: 'none', s: 0 }); } return; }
      if (edge) { const H = G.level.marks.hatch ?? [], i = H.findIndex((h) => h.pos.distanceTo(p.head) < 2.6); if (i >= 0) { if (T > (this.ready.door ?? 0)) { this.ready.door = T + M.door.cool; const away = this.others(), to = H.map((h, k) => [h, k, Math.min(99, ...away.map((q) => q.head.distanceTo(h.pos)))]).filter(([, k, d]) => k !== i && d > 7).sort((a, b) => a[2] - b[2])[0]?.[0] ?? H[(i + 1) % H.length]; this.tellAct({ k: 'door', s: 0 }); this.fade.to(1, .12, () => { p.teleport(to.pos, to.yaw + Math.PI); this.tellAct({ k: 'door', s: 0 }); this.fade.to(0, .35); }); } else G.toast?.('The passages need a moment.', 'no'); } else { this.pose = { t: 0 }; this.swing = null; this.tellAct({ k: 'pose', s: 600 }); G.toast?.('You are a sign. Look around, do not move. Left click: pounce.', 'good'); } return; }
    }
    if (C) { // running it down
      C.t += dt; const v = this.prey(p.head, flat, C.pounce ? 2.6 : 1.9, .3); if (!C.pounce) for (const b of G.level.barricades) if (!s.broken.includes(b.id) && b.pos.distanceTo(p.head) < 2.6 && !b.asked) { b.asked = true; if (!this.ask('smash', { id: b.id })) this.smashed(b.id, this.me); }
      const speed = Math.hypot(p.realVel.x, p.realVel.z); if (v) { this.charge = null; p.dash = null; this.strike(v); } else if (C.t > .18 && speed < M.charge.speed * .3 && !C.pounce && !G.level.barricades.some((b) => b.asked && b.pos.distanceTo(p.head) < 2.8)) { this.charge = null; p.dash = null; this.dizzy = T + M.charge.stun; this.jolt(null, .8); this.tellAct({ k: 'stun', s: M.charge.stun }); } else if (C.t > M.charge.sec + (C.pounce ? .12 : 0)) this.charge = null; return;
    }
    if (T < (this.dizzy ?? 0)) { p.speedMul = .15; return; }
    const want = press2; if (want && !paul && T > this.ready.charge) { this.ready.charge = T + M.charge.cool; this.charge = { t: 0 }; p.dash = { x: flat.x * M.charge.speed, z: flat.z * M.charge.speed, t: M.charge.sec }; this.tellAct({ k: 'charge', s: M.charge.sec }); return; }
    if (G.xr) { for (const h of p.hands) if (h.grip > .5 && T > this.ready.swing && h.speed - p.vel.length() > 3.2) { const v = this.prey(h.pos, null, paul ? 1.2 : .85, 0); if (v) { this.ready.swing = T + M.swing.cool; G.input.haptic(h.i, 1, 80); this.strike(v); } } return; }
    if (I.mouse.lp && T > this.ready.swing) { this.ready.swing = T + M.swing.cool; this.swing = { t: 0, i: (this.swingI = 1 - (this.swingI ?? 0)) }; G.audio?.play(M.sound.swing, { pos: p.head.clone() }); }
    const S = this.swing; if (!S) return; S.t += dt; const h = p.hands[S.i], q = S.i ? 1 : -1, w = M.swing.wind, k = S.t < w ? S.t / w : 1 - Math.min(1, (S.t - w) / .16), at = v3(q * (.95 * k - .25 * (1 - k)), .55 * k - .5 * (1 - k), -.55 - (1 - k) * (paul ? 2.1 : 1.25) * (S.t < w ? .2 : 1)); h.reach = at.applyQuaternion(p.headQuat).add(p.head); h.reachT = 0;
    if (S.t > w + .08 && !S.hit) { S.hit = true; const v = this.prey(p.head, flat, M.swing.reach, .45); if (v) this.strike(v); else this.jolt(null, .18); } if (S.t > w + .4) { h.reach = null; this.swing = null; }
  }
  drawMonster(dt) {
    const s = this.state, id = s.monster; if (!this.playing || !G.level || s.place !== G.levelId || !G.playing) { for (const b of this.brutes.values()) b.object.visible = false; return; } const mine = id === this.me, p = this.person(id); let B = this.brutes.get(id); if (B && B.type !== s.type) { B.dispose(); B = null; } if (!B) { B = new (BODY[s.type] ?? Paul)({ first: mine }); B.type = s.type; G.scene.add(B.object); this.brutes.set(id, B); }
    if (!p?.head) { B.object.visible = false; return; } B.object.visible = true; const f = this.falls.find((x) => x.m === id && x.t < x.K.down), a = this.acts?.get(id), on = a && G.time < a.until, A = this.act; A.charge = on && a.k === 'charge' ? 1 : 0; A.stun = on && a.k === 'stun' ? 1 : 0; A.pose = on && a.k === 'pose' && !f ? 1 : 0; A.jaw = f ? f.K.jaw?.(f.t) ?? 0 : p.jaw ?? 0; const sp0 = Math.hypot(p.vel?.x ?? 0, p.vel?.z ?? 0); this.calm = sp0 > .3 ? 0 : (this.calm ?? 0) + dt; A.tall = f ? f.K.tall?.(f.t) ?? 0 : p.tall ?? clamp((this.calm - 1) * .5, 0, .8); A.lean = p.lean ?? 0; let q = p; if (f) { q = this.held ??= {}; q.head = f.feet.clone().setY(f.feet.y + f.eye); q.quat = mine ? p.quat : new THREE.Quaternion().setFromEuler(E.set(f.K.look?.(f.t) ?? 0, f.yaw, 0, 'YXZ')); q.vel = v3(); q.hands = f.hands; if (mine) q.head.copy(p.head); }
    B.update(q, dt, A); const near = B.object.position.distanceTo(G.player.head); if (B.stepped && !f) { G.audio?.play(this.M.sound.step, { pos: B.object.position.clone(), vol: mine ? .35 : p.soft ? .3 : 1 }); if (!mine && near < 9 && s.type === 'brute') this.shake = Math.max(this.shake, .22 * (1 - near / 9)); } this.breathT = (this.breathT ?? 1) - dt; if (this.breathT < 0 && !f && !A.pose) { this.breathT = 3 + Math.random() * 2; if (!mine) G.audio?.play(this.M.sound.breath, { pos: B.mouth.clone(), follow: B.object }); }
    if (!mine && this.canWork && this.live && !A.pose) { this.heartT -= dt; if (near < 13 && this.heartT < 0) { this.heartT = .45 + near * .07; G.audio?.play('heartbeat', { vol: clamp(1.1 - near / 13, .1, .9) }); } }
    if (s.type === 'brute' && (this.charge || A.charge)) { this.dustT = (this.dustT ?? 0) - dt; if (this.dustT < 0) { this.dustT = .09; puff(B.object.position.clone().setY(B.object.position.y + .1), { n: 3, colors: [0xd8c8b0, 0xb8a898], size: .16, speed: 1.4 }); } }
  }
  // ------------------------------------------------------------ every frame
  update(dt) {
    this.fade.update(dt); this.red.update(dt); const s = this.state; if (!G.level || !G.playing || G.paused) return; if (s.phase !== 'lobby' && !this.ride && !(s.phase === 'prep' && !this.settled && this.host)) s.t = Math.max(0, s.t - dt); if (!this.host && s.gate >= 0) s.gate = Math.min(GATE, s.gate + dt); if (this.host) this.hostUpdate(dt); if (this.alarm && (this.alarm.t -= dt) <= 0) this.alarm = null;
    if (!this.host || !G.net?.online) this.ai.update(dt); if (this.iAmMonster && !this.ride) this.hunt(dt); else { this.charge = this.swing = this.pose = null; }
    if (this.live && this.canWork && s.gate >= 1 && G.level.exit && !this.asked && G.level.free?.(G.player.head)) { this.asked = true; setTimeout(() => { this.asked = false; }, 700); if (!this.ask('flee')) this.fled(this.me); }
    if (s.type === 'paul' && this.live && s.phase !== 'prep' && !this.iAmMonster && G.level.decoys?.length && (this.voiceT = (this.voiceT ?? 20) - dt) < 0) { this.voiceT = 13 + Math.random() * 26; const L = G.level.decoys.map((d) => d.pos ?? d).filter((q) => { const d = q.distanceTo(G.player.head); return d > 7 && d < 32; }), q = L[Math.floor(Math.random() * L.length)]; if (q) G.audio?.play(Math.random() < .3 ? 'paul_laugh' : 'paul_creak', { pos: q.clone().setY(q.y + 1.5), vol: .8 }); } // any of the signs could have been him
    this.updateFalls(dt); this.drawMonster(dt); updatePuffs(dt); this.shake = Math.max(0, this.shake - dt * 1.9); const j = this.shake * this.shake * .09; G.player.roll = G.xr ? 0 : j * Math.sin(G.time * 63); G.player.jolt = G.xr ? 0 : j * Math.sin(G.time * 51 + 1);
  }
}
const E = new THREE.Euler();
export function install() { return new Round(); }
