// Sounds nobody asks for by name: hands on things, bodies landing, objects hitting the floor. Listens to events and watches velocities.
import * as THREE from 'three';
import { HITS } from '../physics/physics.js';
const clamp = THREE.MathUtils.clamp, HAND = new Set(['soft', 'wood', 'metal', 'glass', 'dirt', 'tile', 'stone', 'water', 'paper']);
/** Whatever an item says it is made of -> the drop it makes. */
const DROP = { plastic: 'plastic', wood: 'wood', metal: 'metal', glass: 'glass', paper: 'paper', soft: 'soft', cloth: 'soft', rubber: 'plastic', tile: 'glass', ceramic: 'glass', stone: 'wood', cardboard: 'paper' }, HEAVY = 12;
export class Foley {
  constructor(A, G) {
    this.A = A; this.G = G; this.seen = new WeakMap(); this.n = new THREE.Vector3(); this.d = new THREE.Vector3(); const on = (k, f) => G.events.on(k, f), P = (n, o) => A.play(n, o);
    on('hand:contact', ({ hand, surface, speed, pos }) => {
      if (speed < .3 || A.now - (hand?.heard ?? -9) < .055) return; if (hand) hand.heard = A.now; const k = clamp((speed - .3) / 3.6, 0, 1);
      P(this.hand(surface), { pos, vol: .1 + .9 * k ** .8, rate: .93 + Math.random() * .12 + k * .05 }); if (speed > 3.2) G.noise?.(pos, clamp((speed - 2) / 9, .1, .6), G.net?.id ?? 'me');
    });
    on('hand:climb', ({ hand, surface }) => { P('climb_grab', { pos: hand.pos, vol: .7, rate: .92 + Math.random() * .16 }); P(this.hand(surface), { pos: hand.pos, vol: .3 }); });
    on('player:launch', ({ speed }) => { if (speed > 2) P('launch', { vol: clamp((speed - 1.4) / 6, .08, .8), rate: .9 + speed * .02 + Math.random() * .06 }); });
    on('player:land', ({ speed, surface }) => { const k = clamp((speed - 3) / 7, .1, 1), pos = this.feet(); P('land', { pos, vol: k, rate: 1.06 - k * .12 }); P(this.hand(surface), { pos, vol: k * .7, rate: .8 }); if (speed > 4.5) G.noise?.(pos, clamp(speed / 14, .2, .9), G.net?.id ?? 'me'); });
    on('player:bounce', () => P('bounce', { pos: this.feet(), vol: .8, rate: .94 + Math.random() * .12 }));
    on('item:grab', ({ item, pos }) => { const m = item.mass ?? 1; P(m < 3 ? 'grab_light' : 'grab_heavy', { pos: pos ?? item.pos, vol: clamp(.45 + m * .03, 0, 1), rate: m < 3 ? 1.12 - m * .08 : 1.05 - Math.min(.25, m * .006) }); });
    on('item:release', ({ item, speed }) => { if (speed > 2.2) P('throw', { pos: item.pos, vol: clamp((speed - 1.5) / 8, .1, .9), rate: clamp(1.25 - item.mass * .04, .7, 1.25) }); });
    on('item:hit', (e) => this.drop(e));
    on('level:ready', (L) => A.startLevel(L)); on('zone:enter', (z) => { if (z.amb) { A.zones.push(z); A.bed(); } }); on('zone:leave', (z) => { const i = A.zones.indexOf(z); if (i >= 0) { A.zones.splice(i, 1); A.bed(); } });
    on('save:change', () => A.volumes());
  }
  hand(s) { return `hand_${HAND.has(s) ? s : 'default'}`; }
  feet() { const p = this.G.player.head.clone(); p.y -= .5; return p; }
  reset() { this.seen = new WeakMap(); }
  drop({ item, speed, surface, pos }) {
    const m = item.mass ?? 1, k = clamp((speed - .4) / 6, 0, 1), soft = surface === 'soft', big = m >= HEAVY, vol = clamp(.12 + k ** .8 * (.7 + Math.min(.5, m * .06)), 0, 1.1) * (soft ? .5 : 1), rate = clamp(1.15 - Math.log2(1 + m) * .07, .65, 1.2) * (.95 + Math.random() * .1);
    this.A.play(`drop_${DROP[item.surface] ?? 'plastic'}`, { pos, vol, rate: soft ? rate * .85 : rate }); if (big) this.A.play('drop_heavy', { pos, vol: clamp(.3 + k, 0, 1), rate: clamp(1.15 - m * .004, .75, 1.1) }); if (speed > 1.6) this.A.play(this.hand(surface), { pos, vol: vol * .5, rate: .85 });
    if (speed > 1.2) this.G.noise?.(pos, clamp(speed / 9 * (.55 + Math.min(.6, m * .05)) * (soft ? .4 : 1), .05, 1), item);
  }
  /** A thing whose velocity changed at once, by more than gravity or a hand would do, has hit something. */
  update(dt) {
    this.A.fadeBeds(dt); const G = this.G, items = G.interact?.items; if (!items || !G.playing || dt <= 0) return;
    for (const it of items.values()) {
      let s = this.seen.get(it); if (!s) { this.seen.set(it, s = { v: it.vel.clone(), p: it.pos.clone(), t: this.A.now + .4, held: false }); continue; }   // things settle into place in silence
      const held = it.held; if (it.vel.lengthSq() + s.v.lengthSq() > .09) {
        const n = this.n.copy(it.vel).sub(s.v); if (!held) n.y += 9.81 * dt; const dv = n.length(), jumped = it.pos.distanceToSquared(s.p) > (Math.max(s.v.length(), it.vel.length()) * dt + .4) ** 2;
        if (dv > (held ? 3.2 : .7) && this.A.now > s.t && held === s.held && !jumped && G.time - (it.thrownAt ?? -9) > .06) { n.divideScalar(dv); const into = -s.v.dot(n), speed = held ? into : Math.max(into, dv * .5);
          if (speed > .55) { s.t = this.A.now + .09; const h = this.touching(it, n, held); if (!held || h) G.events.emit('item:hit', { item: it, speed, surface: h?.info.item?.surface ?? h?.info.surface ?? 'default', pos: it.pos.clone() }); } }
      }
      s.v.copy(it.vel); s.p.copy(it.pos); s.held = held;
    }
  }
  /** What is on the far side of the blow. */
  touching(it, n, near) { const own = it.colliders, d = this.d.copy(n).negate(); return this.G.physics.ray(it.pos, d, near ? .6 : 1.6, HITS.castSolid, (c) => !own?.some((o) => o.handle === c.handle)); }
}
