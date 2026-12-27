// Lettering for the page, the view on a monitor and the boards in a headset.
/** Capital height, line to line, and tail, in dots. */
export const CAP = 7, LINE = 10, TAIL = 2;
const css = (c) => typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c;
// The page and the view write with a real typeface (Plain, render/fonts.js) in the measures of the old dot letters: capitals CAP high.
const probe = document.createElement('canvas').getContext('2d'), FACE = (px, bold) => `${bold ? 600 : 500} ${px}px Plain, "Arial Narrow", sans-serif`, shape = (o) => { const ky = o.sy ?? o.sx ?? 1, kx = o.sx ?? 1; return [10.4 * ky, Math.min(1.12, Math.max(.8, .6 + .4 * kx / ky))]; };
/** How many real pixels one dot gets on canvases made with canvas2d. */
export const FINE = 4;
/** Set the size of a canvas in dots and get its context, scaled so that everything is still counted in dots. cv.w, cv.h: the size in dots. */
export function canvas2d(cv, w, h) { cv.w = w; cv.h = h; cv.width = Math.ceil(w * FINE); cv.height = Math.ceil(h * FINE); const c = cv.getContext('2d'); c.setTransform(FINE, 0, 0, FINE, 0, 0); return c; }
/** A panel with soft corners. */
export function panel(c, x, y, w, h, color, r = 2.5) { c.fillStyle = css(color); c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
/** o: { bold, sx, sy }: width in dots */
export function measure(s, o = {}) { const [px, k] = shape(o); probe.font = FACE(px, o.bold); return Math.ceil(probe.measureText(String(s)).width * k); }
/** Draw at the top left of the capitals. Extra o: { color, align: 'left'|'center'|'right' }. Returns the width. */
export function draw(c, s, x, y, o = {}) {
  const [px, k] = shape(o), w = measure(s, o); c.save(); c.translate(o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x, y + CAP * (o.sy ?? o.sx ?? 1)); c.scale(k, 1); c.font = FACE(px, o.bold); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = css(o.color ?? 0x1e1b2e); c.fillText(String(s), 0, 0); c.restore(); return w;
}
/** Break text into lines no wider than w pixels. Line breaks in the text are kept; words too long for a line are cut. */
export function wrap(s, w, o = {}) {
  const out = []; for (const para of String(s).split('\n')) { let line = ''; for (let word of para.split(' ')) { const t = line ? line + ' ' + word : word; if (measure(t, o) <= w) { line = t; continue; } if (line) out.push(line); while (measure(word, o) > w && word.length > 1) { let n = word.length - 1; while (n > 1 && measure(word.slice(0, n) + '-', o) > w) n--; out.push(word.slice(0, n) + '-'); word = word.slice(n); } line = word; } out.push(line); } return out;
}
/** Shorten to fit, with a full stop where the rest was. */
export function fit(s, w, o = {}) { s = String(s); if (measure(s, o) <= w) return s; while (s.length > 1 && measure(s.trimEnd() + '..', o) > w) s = s.slice(0, -1); return s.trimEnd() + '..'; }
