// Microphones. Nobody is asked for theirs until they switch it on. Then this browser rings every colleague directly (PeerJS calls, one per
// direction) and audio.js puts each voice where its owner's head is. Only over WebRTC: tabs and relays carry no voices.
import { now } from './wire.js';
export class Voice {
  constructor(net) {
    this.net = net; this.stream = null; this.out = new Map(); this.in = new Map(); this.ear = 0;
    addEventListener('keydown', (e) => { if (e.code === 'KeyV' && !e.repeat && this.ready && !/^(INPUT|TEXTAREA)$/.test(e.target?.tagName)) this.set(!this.on).catch((x) => net.G.toast?.(x.message, 'no')); });
  }
  get ready() { return !!(this.net.online && this.net.link?.voice && navigator.mediaDevices?.getUserMedia); } get on() { return !!this.stream; }
  start() { this.net.link?.voice?.heard((c) => this.rung(c)); }
  stop() { this.set(false); for (const id of [...this.in.keys()]) this.gone(id); }
  async set(on) {
    const net = this.net, G = net.G; if (!on) { if (this.stream) for (const t of this.stream.getTracks()) t.stop(); this.stream = null; for (const c of this.out.values()) c.close(); this.out.clear(); G.audio?.connectVoice?.(net.id, null); G.events.emit('net:state', net.state); return false; }
    if (!this.ready) throw new Error(net.online && !net.link?.voice ? 'This kind of line does not carry voices.' : 'There is no line to speak on.'); if (this.stream) return true;
    let s; try { s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { throw new Error(e?.name === 'NotFoundError' ? 'No microphone was found.' : 'The browser did not allow the microphone.'); }
    if (!this.ready || this.stream) { for (const t of s.getTracks()) t.stop(); return this.on; } this.stream = s; G.audio?.unlock?.(); G.audio?.connectVoice?.(net.id, s); for (const p of net.peers.values()) this.call(p); G.events.emit('net:state', net.state); return true;
  }
  call(p) { if (!this.stream || !p.addr || this.out.has(p.id)) return; const c = this.net.link?.voice?.call(p.addr, this.stream); if (!c) return; this.out.set(p.id, c); const end = () => { if (this.out.get(p.id) === c) { this.out.delete(p.id); c.retry = setTimeout(() => { const q = this.net.peers.get(p.id); if (q) this.call(q); }, 3000); } }; c.on('close', end); c.on('error', end); }
  met(p) { this.call(p); }
  gone(id) { this.out.get(id)?.close(); this.out.delete(id); const c = this.in.get(id); this.in.delete(id); c?.close(); this.net.G.audio?.connectVoice?.(id, null); }
  /** Only people on the host's list get through. A call may arrive a moment before the list does. */
  async rung(c, tries = 0) {
    const p = [...this.net.peers.values()].find((x) => x.addr === c.peer); if (!p) { if (tries < 10 && this.net.online) setTimeout(() => this.rung(c, tries + 1), 500); else c.close(); return; }
    const old = this.in.get(p.id); this.in.set(p.id, c); old?.close(); c.on('stream', (s) => { if (this.in.get(p.id) !== c) return; c.sound = s; if (!p.muted) this.net.G.audio?.connectVoice?.(p.id, s); }); const end = () => { if (this.in.get(p.id) === c) { this.in.delete(p.id); this.net.G.audio?.connectVoice?.(p.id, null); } }; c.on('close', end); c.on('error', end); c.answer();
  }
  mute(id, on) { const p = this.net.peers.get(id); if (!p) return; p.muted = on; this.net.G.audio?.connectVoice?.(id, on ? null : this.in.get(id)?.sound ?? null); this.net.G.events.emit('net:state', this.net.state); }
  /** Creatures hear you too. */
  update() { if (!this.stream || now() - this.ear < 400) return; this.ear = now(); const G = this.net.G, l = G.audio?.level?.(this.net.id) ?? 0; if (l > .14 && G.playing) G.noise(G.player.head, Math.min(.8, l * .8), 'voice'); }
}
