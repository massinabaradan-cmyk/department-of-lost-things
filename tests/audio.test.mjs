// Sound: every recipe rendered and measured in Node, then one short run of the real game counting voices.
//   node tests/audio.test.mjs                    everything, and a sheet of spectrograms in /tmp/shots/audio.png
//   node tests/audio.test.mjs --node             measurements only (4 s)
//   node tests/audio.test.mjs --wav drop_wood    writes /tmp/shots/drop_wood-0.wav ... to listen to
import fs from 'node:fs'; import { SOUNDS, LEVELS, render, steps, loudness, wav } from '../src/audio/synth.js'; import '../src/audio/bank/index.js';
const args = process.argv.slice(2), OUT = '/tmp/shots'; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  FAIL', m); } return c; }; fs.mkdirSync(OUT, { recursive: true });
if (args[0] === '--wav') { for (const n of args.slice(1)) for (let i = 0; i < SOUNDS.get(n).vars; i++) { const r = render(n, i); fs.writeFileSync(`${OUT}/${n}-${i}.wav`, wav(r.data, r.sr)); } process.exit(); }

/** Spectral centre in Hz and seconds until 95 % of the energy has passed. */
function shape({ data: d, sr }) { let e = 0, de = 0, sum = 0; for (let i = 1; i < d.length; i++) { e += d[i] ** 2; de += (d[i] - d[i - 1]) ** 2; } let i = 0; while (i < d.length && sum < e * .95) sum += d[i++] ** 2; return { hz: sr / Math.PI * Math.asin(Math.min(1, Math.sqrt(de / e) / 2)), t: i / sr }; }
let takes = 0, ms = 0, bytes = 0; const S = {};
for (const [n, D] of SOUNDS) {
  const all = []; for (let i = 0; i < D.vars; i++) { const t0 = performance.now(), r = render(n, i); ms += performance.now() - t0; takes++; bytes += r.data.length * 4; all.push(r); }
  for (const [i, r] of all.entries()) {
    const id = `${n}/${i}`, d = r.data; let pk = 0, nan = 0, dc = 0; for (const x of d) { if (!Number.isFinite(x)) nan++; pk = Math.max(pk, Math.abs(x)); dc += x; } ok(!nan, `${id}: ${nan} bad samples`); ok(pk < .995, `${id}: clips at ${pk.toFixed(3)}`); ok(Math.abs(dc / d.length) < .01, `${id}: off centre`);
    const want = LEVELS[D.group] + D.db, l = loudness(d, r.sr, r.loop); ok(Math.abs(l - want) < 2, `${id}: ${l.toFixed(1)} dB, wanted ${want}`); const sec = d.length / r.sr;
    if (D.loop) { ok(Math.abs(sec - D.sec) < .001 && sec >= 8 && (sec <= 16 || D.group === 'music'), `${id}: loop of ${sec.toFixed(1)} s`);
      // the step across the seam, and its change of direction, must be nothing special
      const N = d.length, at = (k) => d[(k + N) % N], bend = []; for (let k = 3; k < N - 3; k++) bend.push(Math.abs(at(k - 1) - 2 * at(k) + at(k + 1))); bend.sort((a, b) => a - b); const lim = bend[Math.floor(bend.length * .9995)] * 1.25 + .001; for (let k = -2; k <= 2; k++) { const b = Math.abs(at(k - 1) - 2 * at(k) + at(k + 1)); ok(b < lim, `${id}: seam clicks, ${b.toFixed(4)} over ${lim.toFixed(4)}`); }
      const w = Math.round(r.sr * .25), rms = (a) => { let s = 0; for (let k = 0; k < w; k++) s += at(a + k) ** 2; return 10 * Math.log10(s / w + 1e-9); }; const win = []; for (let k = 0; k < N; k += w) win.push(rms(k)); const jump = win.map((x, k) => Math.abs(x - win[(k + 1) % win.length])).sort((a, b) => a - b); ok(Math.abs(rms(-w) - rms(0)) <= jump.at(-1) + .5 , `${id}: level jumps at the seam`);
    } else { ok(sec > .03 && sec < 3.7, `${id}: ${sec.toFixed(2)} s long`); ok(Math.abs(d.at(-1)) < .01, `${id}: cut off`); } }
  if (D.vars > 1) { const a = all[0].data, b = all[1].data; let s = 0, e = 0; for (let k = 0; k < Math.min(a.length, b.length); k++) { s += (a[k] - b[k]) ** 2; e += a[k] ** 2; } ok(s / e > .1, `${n}: takes are the same`); }
  const m = all.map(shape); S[n] = { hz: m.reduce((s, x) => s + x.hz, 0) / m.length, t: m.reduce((s, x) => s + x.t, 0) / m.length };
}
for (const kind of ['hand', 'drop']) { const L = Object.entries(S).filter(([n]) => n.startsWith(kind + '_')); console.log(`${kind}: ` + L.map(([n, s]) => `${n.slice(5)} ${s.hz | 0}Hz ${(s.t * 1000) | 0}ms`).join(', ')); for (const [i, [a, A]] of L.entries()) for (const [b, B] of L.slice(i + 1)) ok(Math.abs(Math.log2(A.hz / B.hz)) > .22 || Math.abs(Math.log2(A.t / B.t)) > .4, `${a} and ${b} are too alike`); }
let worst = ['', 0]; for (const [n, D] of SOUNDS) if (D.loop) { const g = steps(n); for (;;) { const t0 = performance.now(), r = g.next(), t = performance.now() - t0; if (t > worst[1]) worst = [n, t]; if (r.done) break; } }
console.log(`${SOUNDS.size} sounds, ${takes} takes, ${(bytes / 1e6).toFixed(1)} MB, ${ms | 0} ms to render all; longest slice without a worker ${worst[1].toFixed(0)} ms (${worst[0]})`);

if (!args.includes('--node')) {
  const { open } = await import('./browser.mjs'), g = await open({ query: 'manual&level=training', width: 640, height: 400 });
  try {
    const run = await g.ev(async () => {
      const { G } = LOST, A = G.audio, wait = (t) => new Promise((r) => setTimeout(r, t)), seen = [], out = {}, V = (x, y, z) => new LOST.THREE.Vector3(x, y, z); if (!A) return { dead: true };
      A.unlock(); out.worker = !!A.worker; const play = A.play.bind(A); A.play = (n, o) => { seen.push(n); return play(n, o); }; const beat = async (n = 6) => { for (let i = 0; i < n; i++) { LOST.step(2); await wait(12); } };
      for (let i = 0; i < 400 && (A.jobs.length || A.waiting.size); i++) { LOST.step(1); await wait(20); } out.buffers = A.buffers.size; out.left = A.jobs.length; out.state = A.ctx.state;
      // every event the game sends
      const hand = G.player.hands[0], P = G.player.head.clone(); let noises = 0; G.events.on('noise', () => noises++);
      for (const s of ['soft', 'wood', 'metal', 'glass', 'dirt', 'tile', 'stone', 'water', 'paper', 'default', 'nonsense']) { hand.heard = -9; G.events.emit('hand:contact', { hand, surface: s, speed: 4, pos: P }); } hand.heard = -9; const n0 = seen.length; G.events.emit('hand:contact', { hand, surface: 'wood', speed: .1, pos: P }); out.softSilent = seen.length === n0;
      G.events.emit('hand:climb', { hand, surface: 'metal' }); G.events.emit('player:launch', { speed: 5 }); G.events.emit('player:land', { speed: 7, surface: 'wood' }); G.events.emit('player:bounce', { pos: P }); await beat(); out.noises = noises; out.first = A.voices.size;
      // something is really dropped
      const hits = []; G.events.on('item:hit', (e) => hits.push([e.item.defId, +e.speed.toFixed(1), e.surface])); const at = (it, p) => { it.body.setLinvel({ x: 0, y: 0, z: 0 }, true); it.setPose(p); }; await beat(30); hits.length = 0; const its = [...G.interact.items.values()]; its.forEach((it, i) => at(it, V(P.x - 2 + i, 2.2, P.z - 2))); await beat(60); out.hits = hits.slice(0, 12); out.nhits = hits.length; const h1 = hits.length; await beat(40); out.settled = hits.length - h1;
      // more than there is room for: never above the limit, and lamps come back
      const many = []; for (let i = 0; i < 40; i++) many.push(A.play('hum_light', { pos: V(P.x + Math.cos(i) * (i / 12), P.y, P.z + Math.sin(i) * (i / 12)), loop: true, vol: .5, range: 8 })); for (let i = 0; i < 150 && !A.buffers.has('hum_light/0'); i++) { LOST.step(1); await wait(20); } await beat(20); for (let i = 0; i < 30; i++) A.play('hand_wood', { pos: P.clone().add(V(i * .1, 0, 0)) }); await beat(3); out.crowd = A.voices.size; many.forEach((h) => h.stop(.02)); await beat(5); out.after = A.voices.size;
      // zones, unknown names, movement, muffling
      const warn = console.warn; let warns = 0; console.warn = () => warns++; A.play('no_such_thing'); A.play('no_such_thing').stop(); console.warn = warn; out.warns = warns;
      G.level.sounds.push({ name: 'amb_mall', vol: .5, pos: null }); G.events.emit('level:ready', G.level); const Z = { amb: 'amb_tunnel' }; await beat(4); G.events.emit('zone:enter', Z); for (let i = 0; i < 160; i++) { LOST.step(1); if (i % 10 === 0) await wait(20); } out.inZone = [...A.beds].filter(([, b]) => b.at > .3).map(([n]) => n).join(); G.events.emit('zone:leave', Z); for (let i = 0; i < 160; i++) { LOST.step(1); if (i % 10 === 0) await wait(20); } out.outZone = [...A.beds].filter(([, b]) => b.at > .3).map(([n]) => n).join();
      const far = A.play('auntie_hum', { pos: P.clone().add(V(0, 0, -26)), loop: true, range: 60 }), near = A.play('auntie_hum', { follow: { pos: P.clone().add(V(0, 0, -1)) }, loop: true }); for (let i = 0; i < 150 && !near.V; i++) { LOST.step(1); await wait(20); } await beat(40); out.muffled = [far.clear, near.clear, Math.round(far.V?.lp.frequency.value ?? 0), Math.round(near.V?.lp.frequency.value ?? 0)]; out.room = { size: +A.room.size.toFixed(2), wet: A.wet.map((w) => +w.gain.value.toFixed(2)) };
      // a voice from another player
      const osc = A.ctx.createOscillator(), dst = A.ctx.createMediaStreamDestination(); osc.connect(dst); osc.start(); A.connectVoice('them', dst.stream); await beat(20); await wait(150); LOST.step(3); out.talk = +A.level('them').toFixed(2); A.connectVoice('them', null); out.gone = A.level('them'); osc.stop();
      let t = performance.now(); for (let i = 0; i < 300; i++) A.update(1 / 72); out.msPerFrame = +((performance.now() - t) / 300).toFixed(3); A.stopLevel(); await beat(10); out.end = [A.voices.size, A.handles.size]; out.stats = A.stats; out.names = new Set(seen).size; return out;
    });
    console.log(JSON.stringify(run)); ok(!run.dead, 'audio system is missing'); ok(run.worker && run.left === 0 && run.buffers > 100, 'worker renders the first sounds'); ok(run.softSilent, 'gentle touches are silent'); ok(run.noises >= 11, 'loud hands make noise'); ok(run.first > 5, 'events make voices'); ok(run.nhits >= 5, 'dropped things are heard'); ok(run.settled === 0, `things at rest stay quiet (${run.settled})`); ok(run.crowd <= 28 && run.crowd > 15, `voices ${run.crowd}`); ok(run.warns === 1, 'unknown names warn once'); ok(run.inZone === 'amb_tunnel' && run.outZone === 'amb_mall', `zone beds: ${run.inZone} / ${run.outZone}`); ok(run.muffled[0] === 0 && run.muffled[1] === 1 && run.muffled[2] < run.muffled[3], 'walls muffle'); ok(run.talk > .2 && run.gone === 0, 'voice level'); ok(run.end[0] === 0, `stopLevel leaves ${run.end}`); ok(!g.logs.some((l) => /pageerror|\[error\]/.test(l)), 'no errors in the console');
    // the sheet: 0..11 kHz upwards, bright = loud
    const list = [...SOUNDS.keys()], cols = 12, W = 118, H = 78; await g.page.setViewportSize({ width: cols * W, height: Math.ceil(list.length / cols) * H });
    await g.ev(async ({ cols, W, H }) => {
      const { SOUNDS, render } = await import('/src/audio/synth.js'); await import('/src/audio/bank/index.js'); const names = [...SOUNDS.keys()], c = document.createElement('canvas'); c.width = cols * W; c.height = Math.ceil(names.length / cols) * H; c.style.cssText = 'position:fixed;inset:0;z-index:99999;width:auto;height:auto'; const x = c.getContext('2d'); x.fillStyle = '#1e1b2e'; x.fillRect(0, 0, c.width, c.height); x.font = '10px monospace';
      const N = 512, cos = Array.from({ length: N }, (_, i) => Math.cos(2 * Math.PI * i / N)), sin = cos.map((_, i) => Math.sin(2 * Math.PI * i / N)); names.forEach((n, k) => { const r = render(n, 0), w = W - 4, h = H - 16, X = (k % cols) * W + 2, Y = Math.floor(k / cols) * H + 13, im = x.createImageData(w, h); for (let p = 0; p < w; p++) { const at = Math.floor(p / w * Math.max(1, r.data.length - N * .5)); for (let q = 0; q < h; q++) { const f = ((q + .5) / h) ** 2 * 11025, b = f / r.sr * N; let re = 0, m = 0; if (f < r.sr / 2) for (let i = 0; i < N; i += 1) { const s = (r.data[at + i] ?? 0) * (.5 - .5 * cos[i]), j = Math.round(b * i) % N; re += s * cos[j]; m += s * sin[j]; } const db = 20 * Math.log10(Math.hypot(re, m) + 1e-6), u = Math.max(0, Math.min(1, (db + 42) / 60)), o = ((h - 1 - q) * w + p) * 4; im.data[o] = 30 + 225 * u ** .8; im.data[o + 1] = 27 + 205 * u ** 1.8; im.data[o + 2] = 46 + 90 * Math.sin(u * 3.1); im.data[o + 3] = 255; } } x.putImageData(im, X, Y); x.fillStyle = SOUNDS.get(n).loop ? '#9fd3b8' : '#e8cfa0'; x.fillText(`${n.slice(0, 14)} ${(r.data.length / r.sr).toFixed(1)}`, X, Y - 3); }); document.body.append(c);
    }, { cols, W, H }); await g.page.screenshot({ path: `${OUT}/audio.png` });
  } finally { await g.close(); }
}
console.log(bad ? `${bad} problems` : 'audio ok'); process.exit(bad ? 1 : 0);
