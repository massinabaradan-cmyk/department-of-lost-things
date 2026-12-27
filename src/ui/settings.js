// Turns the clerk's settings into engine numbers. Called at start, on every save and by the pages that change them.
import { G } from '../core/g.js';
import { CFG } from '../core/config.js';
import { U } from '../render/psx.js';
import { setSoft } from '../render/textures.js';
import { setGore } from '../render/gore.js';
const LINES = [CFG.render.lines, 1080, 1440], SCALE = [CFG.render.xrScale, .9, 1.05], AFFINE = CFG.render.affine;
export const setting = (k, d) => G.save?.data?.settings?.[k] ?? d;
let last = '';
export function applySettings() {
  const s = { volume: .8, voice: 1, turn: 30, assist: false, wobble: 1, sharp: 0, gore: true, ...(G.save?.data?.settings ?? {}) }, key = JSON.stringify(s); if (key === last) return; last = key;
  setGore(s.gore); G.audio?.setMaster?.(s.volume); G.audio?.setVoice?.(s.voice); if (G.player) G.player.assist = s.assist; CFG.player.snapTurn = (s.turn || 30) * Math.PI / 180;
  const e = G.engine, real = true, set = LINES, lines = set[s.sharp] ?? set[0], wob = real ? 0 : s.wobble; setSoft(real); U.uReal.value = real ? 1 : 0; U.uSteps.value = real ? 255 : 22; U.uDither.value = real ? 1.6 : 1; e.canvas.style.imageRendering = real ? 'auto' : 'pixelated'; U.uAffine.value = AFFINE * wob; e.wobble = wob; if (e.lines !== lines) { e.lines = lines; e.resize(); } else e.applySnap();
  try { if (!G.xr) e.renderer.xr.setFramebufferScaleFactor(SCALE[s.sharp] ?? SCALE[0]); } catch { /* only between sessions */ }
}
