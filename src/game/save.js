// One clerk's personnel file, kept in this browser. Works (without memory) where storage is refused.
import { hash } from '../core/events.js';
import { anyLook, PLAIN } from '../player/looks.js';
const VERSION = 1;
const FIRST = ['Bongo', 'Pickle', 'Mango', 'Tofu', 'Biscuit', 'Noodle', 'Waffle', 'Button', 'Turnip', 'Pepper', 'Ziggy', 'Gizmo', 'Peanut', 'Momo', 'Radish', 'Dumpling'];
const LAST = ['Swingfoot', 'Longarm', 'Stitch', 'Tumble', 'Fluff', 'Knuckles', 'Rafter', 'Patches', 'Ladder', 'Bananas', 'Tailspin', 'Grabby', 'Wobble', 'Climber'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const friendlyName = () => `${pick(FIRST)} ${pick(LAST)}`;
export function defaults() {
  return {
    v: VERSION, name: friendlyName(), look: anyLook(), monster: 'brute',
    stats: { rounds: 0, escaped: 0, caught: 0, tasks: 0, asMonster: 0, takedowns: 0, wins: 0 },
    settings: { volume: .8, voice: 1, turn: 30, assist: false },
  };
}
const plain = (o) => o && typeof o === 'object' && !Array.isArray(o);
/** Older or damaged files are filled in from the defaults, key by key. What we do not know is kept, not judged. */
function heal(raw, def) { const out = { ...raw }; for (const k in def) { const a = raw[k], d = def[k]; out[k] = plain(d) ? (plain(a) ? heal(a, d) : d) : typeof a === typeof d && (typeof a !== 'number' || Number.isFinite(a)) ? a : typeof d === 'number' && a !== null && a !== '' && Number.isFinite(+a) ? +a : d; } return out; }
/** version -> what to change to reach the next one */
const STEPS = { 0: (d) => { // first drafts counted finds as plain numbers
  for (const k of ['catalogue', 'sightings']) for (const id in d[k] ?? {}) if (typeof d[k][id] === 'number') d[k][id] = { n: d[k][id], first: '' }; } };
export function migrate(raw) { if (!plain(raw)) return defaults(); const d = JSON.parse(JSON.stringify(raw)); for (let v = Number.isInteger(d.v) ? d.v : 0; v < VERSION; v++) STEPS[v]?.(d); d.v = VERSION; if (plain(d.look)) d.look = { ...PLAIN, ...d.look }; const s = heal(d, defaults()); s.name = String(s.name).trim().slice(0, 24) || friendlyName(); return s; }
const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), unb64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
class Save {
  constructor(G) {
    this.G = G; this.key = 'climbonkey:' + (new URLSearchParams(location.search).get('save') ?? 'me'); this.stored = true; let raw = null;
    try { raw = JSON.parse(localStorage.getItem(this.key)); } catch { this.stored = false; } this.fresh = !raw; this.data = raw ? migrate(raw) : defaults();
    addEventListener('pagehide', () => this.flush()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.flush(); }); if (this.fresh) this.flush();
  }
  /** Call after changing data. Listeners hear about it now, the disk a moment later. */
  commit() { this.G.events.emit('save:change', this.data); clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 400); }
  flush() { clearTimeout(this.timer); try { localStorage.setItem(this.key, JSON.stringify(this.data)); this.stored = true; } catch { this.stored = false; } return this.stored; }
  /** The whole file as one line of text, to carry to another browser. */
  export() { const s = b64(JSON.stringify(this.data)); return `MONKE.${s}.${hash(s).toString(36)}`; }
  import(code) { try { const [tag, s, sum] = String(code).replace(/\s+/g, '').split('.'); if (tag !== 'MONKE' || hash(s).toString(36) !== sum) return false; this.data = migrate(JSON.parse(unb64(s))); this.commit(); this.flush(); return true; } catch { return false; } }
  reset() { this.data = defaults(); this.commit(); this.flush(); }
}
export function install(G) { return new Save(G); }
