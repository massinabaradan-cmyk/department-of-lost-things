// Real recordings, laid over the recipes: a name in assets/sounds/pack.js plays its takes, everything else is made in code.
// If the pack does not arrive, the recipe with the same name still sounds.
import { SOUNDS, LEVELS, loudness } from './synth.js';
let LIST = null, DATA = '', dec = null;
const bytes = ([at, n]) => { const a = Math.floor(at / 3) * 3, t = atob(DATA.slice(a / 3 * 4, Math.ceil((at + n) / 3) * 4)), b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = t.charCodeAt(i + at - a); return b.buffer; };
export const recorded = (name) => LIST?.[name] ?? null;
export async function loadList() { try { ({ LIST, DATA } = await import('../../assets/sounds/pack.js')); for (const [n, r] of Object.entries(LIST)) { const D = SOUNDS.get(n); if (D) { D.vars = r.n; D.sec = r.sec ?? D.sec; D.loop = !!r.sec; } else console.warn('recording without a recipe:', n); } } catch { LIST = {}; } }
/** One take, as loud as its group should be. */
export async function take(name, i) {
  const D = SOUNDS.get(name), r = LIST[name]; dec ??= new OfflineAudioContext(1, 1, 32000); const b = await dec.decodeAudioData(bytes(r.at[i])), sr = b.sampleRate; let d = b.getChannelData(0); if (r.sec) d = d.slice(0, Math.min(d.length, Math.round(r.sec * sr))); else d = d.slice();
  const g = 10 ** ((LEVELS[D.group] + D.db - loudness(d, sr, D.loop)) / 20); for (let k = 0; k < d.length; k++) { const x = d[k] * g, a = Math.abs(x); d[k] = a < .7 ? x : Math.sign(x) * (.7 + .28 * Math.tanh((a - .7) / .28)); } return { data: d, sr };
}
