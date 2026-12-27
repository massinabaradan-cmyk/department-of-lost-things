// What goes over the wire, and what is believed when it arrives. Two kinds of packet, told apart by their first byte:
//   '['  a message, JSON [type, data], on the reliable channel
//   1    fast state: sections of poses, items and creatures, on the channel that may lose things
import * as THREE from 'three';
export const VERSION = 1, FAST = 1, S = { POSE: 1, ITEMS: 2, CREATURES: 3 }, MAX_MESSAGE = 60000;
export const now = () => performance.now(), r4 = (x) => Math.round(x * 1e4) / 1e4, arr = (v) => v.w === undefined ? [r4(v.x), r4(v.y), r4(v.z)] : [r4(v.x), r4(v.y), r4(v.z), r4(v.w)];
const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });
export const pack = (type, data) => enc.encode(JSON.stringify([type, data ?? null]));
/** null for anything that is not a proper message */
export function unpack(b) { if (b.length > MAX_MESSAGE * 4) return null; try { const s = dec.decode(b); if (s.includes('__proto__')) return null; const m = JSON.parse(s); return Array.isArray(m) && typeof m[0] === 'string' && m[0].length < 24 ? m : null; } catch { return null; } }

// ------------------------------------------------------------ believing things
export const num = (x, lo, hi, d = 0) => typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d;
export const str = (x, n = 40) => typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').slice(0, n) : '';
export const vec = (a, m = 2000) => Array.isArray(a) && a.length === 3 && a.every((x) => Number.isFinite(x) && Math.abs(x) <= m) ? new THREE.Vector3(...a) : null;
export const quat = (a) => { if (!Array.isArray(a) || a.length !== 4 || !a.every((x) => Number.isFinite(x) && Math.abs(x) < 2)) return null; const q = new THREE.Quaternion(...a); return q.length() > .5 ? q.normalize() : null; };
export const plain = (o, max = 4000) => { if (!o || typeof o !== 'object' || Array.isArray(o)) return null; try { return JSON.stringify(o).length <= max ? o : null; } catch { return null; } };
export { cleanLook } from '../player/looks.js'; // always a new object: the avatar system notices a changed look by that
export const cleanName = (s) => str(s, 24).trim() || 'Somebody';
/** So many per second, with some to spare. */
export class Bucket { constructor(rate, burst) { this.rate = rate; this.burst = this.n = burst; this.t = now(); } take(k = 1) { const t = now(); this.n = Math.min(this.burst, this.n + (t - this.t) / 1000 * this.rate); this.t = t; if (this.n < k) return false; this.n -= k; return true; } }

// ------------------------------------------------------------ bytes
const clampI = (x, m) => Math.max(-m, Math.min(m, Math.round(x) || 0));
export class Writer {
  constructor(n = 4096) { this.b = new Uint8Array(n); this.d = new DataView(this.b.buffer); this.i = 0; }
  reset() { this.i = 0; return this; }
  room(n) { if (this.i + n <= this.b.length) return; const b = new Uint8Array(this.b.length * 2 + n); b.set(this.b); this.b = b; this.d = new DataView(b.buffer); }
  u8(x) { this.room(1); this.b[this.i++] = x; return this; } u32(x) { this.room(4); this.d.setUint32(this.i, x >>> 0, true); this.i += 4; return this; } i16(x) { this.room(2); this.d.setInt16(this.i, clampI(x, 32767), true); this.i += 2; return this; }
  /** millimetres, up to 8 km from the origin */
  mm(v) { this.room(9); for (const x of [v.x, v.y, v.z]) { const n = clampI(x * 1000, 8388607); this.b[this.i++] = n; this.b[this.i++] = n >> 8; this.b[this.i++] = n >> 16; } return this; }
  v16(v, k) { return this.i16(v.x * k).i16(v.y * k).i16(v.z * k); }
  /** smallest three, ten bits each: a sixth of a degree */
  q(q) { const a = [q.x, q.y, q.z, q.w]; let m = 0; for (let i = 1; i < 4; i++) if (Math.abs(a[i]) > Math.abs(a[m])) m = i; const s = a[m] < 0 ? -1 : 1; let u = m; for (let i = 0; i < 4; i++) if (i !== m) u = u * 1024 + Math.max(0, Math.min(1023, Math.round((a[i] * s * Math.SQRT2 + 1) * 511.5) || 0)); return this.u32(u); }
  bytes(b) { this.room(b.length); this.b.set(b, this.i); this.i += b.length; return this; }
  done() { return this.b.slice(0, this.i); }
}
/** Throws RangeError when the packet is shorter than it says. */
export class Reader {
  constructor(b) { this.b = b; this.d = new DataView(b.buffer, b.byteOffset, b.byteLength); this.i = 0; } get more() { return this.i < this.b.length; }
  u8() { return this.d.getUint8(this.i++); } u32() { const x = this.d.getUint32(this.i, true); this.i += 4; return x; } i16() { const x = this.d.getInt16(this.i, true); this.i += 2; return x; }
  mm() { const f = () => { const x = this.u8() | this.u8() << 8 | this.d.getInt8(this.i++) << 16; return x / 1000; }; return new THREE.Vector3(f(), f(), f()); }
  v16(k) { return new THREE.Vector3(this.i16() / k, this.i16() / k, this.i16() / k); }
  q() { let u = this.u32(); const v = [0, 0, 0]; for (let i = 2; i >= 0; i--) { v[i] = ((u % 1024) / 511.5 - 1) / Math.SQRT2; u = Math.floor(u / 1024); } const w = Math.sqrt(Math.max(0, 1 - v[0] ** 2 - v[1] ** 2 - v[2] ** 2)); v.splice(u & 3, 0, w); return new THREE.Quaternion(...v).normalize(); }
}
export function writePose(w, src, t, p) {
  w.u8(S.POSE).u8(src).u32(t).u8(p.grounded ? 1 : 0).mm(p.head).q(p.quat); const rel = new THREE.Vector3();
  for (const h of p.hands) w.v16(rel.subVectors(h.pos, p.head).clampLength(0, 8), 2000).q(h.quat).u8(num(h.closed ? 1 : h.grip, 0, 1) * 255); w.v16(p.vel, 200);
}
export function readPose(r) { const o = { src: r.u8(), t: r.u32(), grounded: !!(r.u8() & 1), p: r.mm(), q: r.q(), hands: [] }; for (let i = 0; i < 2; i++) { const p = r.v16(2000).clampLength(0, 3.2).add(o.p), q = r.q(); o.hands.push({ p, q, grip: r.u8() / 255 }); } o.v = r.v16(200).clampLength(0, 40); return o; }

// ------------------------------------------------------------ smoothing
/** How far another machine's clock is from ours, judged by its quickest packet; creeps so that it can recover when the route gets longer. */
export class Clock { constructor() { this.off = null; this.at = 0; } hear(t) { const n = now(), o = n - t; if (this.off === null || Math.abs(o - this.off) > 4000) this.off = o; else this.off = Math.min(o, this.off + (n - this.at) * .004); this.at = n; } get time() { return now() - (this.off ?? 0); } }
export const DELAY = 120, AHEAD = 90;
/** Remembers the last second of { t, p, q, v, ... } and answers what it was like a little while ago. */
export class Track {
  constructor() { this.s = []; }
  clear() { this.s.length = 0; } get last() { return this.s[this.s.length - 1]; }
  push(x) { const s = this.s; let i = s.length; while (i && s[i - 1].t > x.t) i--; if (i && s[i - 1].t === x.t) return; s.splice(i, 0, x); if (s.length > 24) s.shift(); }
  /** { a, b, k, ahead (seconds past the newest sample) } or null */
  at(t) { const s = this.s; if (!s.length) return null; const z = s[s.length - 1]; if (t >= z.t) return { a: z, b: z, k: 0, ahead: Math.min(AHEAD, t - z.t) / 1000 }; if (t <= s[0].t) return { a: s[0], b: s[0], k: 0, ahead: 0 }; let i = s.length - 1; while (s[i - 1].t > t) i--; const a = s[i - 1], b = s[i]; return { a, b, k: a.p.distanceTo(b.p) > 2.5 ? 1 : (t - a.t) / (b.t - a.t), ahead: 0 }; }
}
