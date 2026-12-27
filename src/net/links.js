// Three ways to reach the others, one shape. host(code, on) and join(code, on) resolve to a link:
//   { send(to, bytes, fast), drop(who), end(), voice? }      on = { open(who), data(who, bytes), shut(who), again(), lost() }
// A guest knows the host as 'host'. Fast packets may get lost or be late; the rest arrives, in order.
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), rand = () => [...crypto.getRandomValues(new Uint8Array(10))].map((x) => (x % 36).toString(36)).join('');
/** An error with a sentence for the player. kind: taken, none, blocked, full, version ... */
export class Sorry extends Error { constructor(kind, text) { super(text); this.kind = kind; } }
const NONE = (code) => new Sorry('none', `Nobody answers under ${code}. Check the four letters.`), TAKEN = () => new Sorry('taken', 'All lines are engaged. Please try again.');
const bytes = (d) => d instanceof Uint8Array ? d : new Uint8Array(d);

// ------------------------------------------------------------ tabs of one browser
export function tabs() {
  const open = (code) => { if (!globalThis.BroadcastChannel) throw new Sorry('blocked', 'This browser cannot talk between tabs.'); return new BroadcastChannel(`lost-things:${code}`); };
  return { name: 'tabs',
    async host(code, on) {
      const c = open(code), seen = new Set(); let taken = false; c.onmessage = ({ data: m }) => { if (m.k === 'here') taken = true; }; c.postMessage({ k: 'who' }); await wait(180); if (taken) { c.close(); throw TAKEN(); }
      const put = (to, k, b) => c.postMessage({ to, from: 'host', k, b }); c.onmessage = ({ data: m }) => { if (m.k === 'who') c.postMessage({ k: 'here' }); else if (m.to !== 'host') return; else if (m.k === 'ring') { if (!seen.has(m.from)) { seen.add(m.from); put(m.from, 'ok'); on.open(m.from); } } else if (!seen.has(m.from)) return; else if (m.k === 'data') on.data(m.from, bytes(m.b)); else if (m.k === 'shut') { seen.delete(m.from); on.shut(m.from); } };
      return { send: (to, b) => put(to, 'data', b), drop: (w) => { if (seen.delete(w)) put(w, 'shut'); }, end: () => { for (const w of seen) put(w, 'shut'); c.close(); } };
    },
    async join(code, on) {
      const c = open(code), me = rand(); const ok = await new Promise((r) => { c.onmessage = ({ data: m }) => { if (m.to === me && m.k === 'ok') r(true); }; c.postMessage({ to: 'host', from: me, k: 'ring' }); setTimeout(() => r(false), 1500); }); if (!ok) { c.close(); throw NONE(code); }
      c.onmessage = ({ data: m }) => { if (m.to !== me) return; if (m.k === 'data') on.data('host', bytes(m.b)); else if (m.k === 'shut') { c.close(); on.lost(); } }; const put = (k, b) => { try { c.postMessage({ to: 'host', from: me, k, b }); } catch { /* closed */ } }; return { send: (_, b) => put('data', b), drop() {}, end: () => { put('shut'); c.close(); } };
    } };
}

// ------------------------------------------------------------ a relay server (server/relay.mjs or server/worker.js)
// Frames: text = JSON from the server { t: 'open' | 'join' | 'leave' | 'no', id, why, ids }; binary = [number of the other end, ...payload].
export function relay(url) {
  const DEAD = () => new Sorry('blocked', 'The relay does not answer. Check its address, or the network you are on.');
  const dial = (code, q, first) => new Promise((ok, no) => { let w; try { w = new WebSocket(`${url.replace(/\/+$/, '')}/${code}${q}`); } catch { no(DEAD()); return; } w.binaryType = 'arraybuffer'; const t = setTimeout(() => { no(DEAD()); w.close(); }, 12000); w.onclose = w.onerror = () => { clearTimeout(t); no(DEAD()); }; w.onmessage = ({ data }) => { clearTimeout(t); let m; try { m = JSON.parse(data); } catch { m = {}; } if (m.t === 'open') { first?.(m); ok(w); } else { w.onclose = null; w.close(); no(m.why === 'none' ? NONE(code) : m.why === 'taken' ? TAKEN() : m.why === 'full' ? new Sorry('full', 'That lobby is full. Eight clerks is the limit.') : new Sorry('blocked', 'The relay refused the call. Please try again later.')); } }; });
  const put = (w, id, b, fast) => { if (w?.readyState !== 1 || fast && w.bufferedAmount > 65536) return; const f = new Uint8Array(b.length + 1); f[0] = id; f.set(b, 1); w.send(f); };
  return { name: 'relay',
    async host(code, on) {
      const key = rand() + rand(), known = new Set(); let w, over = false; const back = (m) => { const now = new Set(m.ids ?? []); for (const id of known) if (!now.has(id)) { known.delete(id); on.shut(id); } for (const id of now) if (!known.has(id)) { known.add(id); on.open(id); } };
      const wire = (s) => { w = s; s.onerror = null; s.onmessage = ({ data }) => { if (typeof data !== 'string') { const b = new Uint8Array(data); if (known.has(b[0])) on.data(b[0], b.subarray(1)); return; } const m = JSON.parse(data); if (m.t === 'join') { known.add(m.id); on.open(m.id); } else if (m.t === 'leave' && known.delete(m.id)) on.shut(m.id); }; s.onclose = async () => { for (let i = 0; i < 12 && !over; i++) { await wait(400 + i * 250); if (over) return; try { let m; const n = await dial(code, `?host=${key}`, (x) => { m = x; }); if (over) { n.close(); return; } wire(n); back(m); on.again(); return; } catch { /* once more */ } } if (!over) on.lost(); }; };
      wire(await dial(code, `?host=${key}`)); return { send: (to, b, fast) => put(w, to, b, fast), drop: (id) => { if (known.delete(id) && w.readyState === 1) w.send(JSON.stringify({ t: 'drop', id })); }, end: () => { over = true; if (w.readyState === 1) w.send(JSON.stringify({ t: 'end' })); w.close(); } };
    },
    async join(code, on) { const w = await dial(code, ''); let over = false; w.onerror = null; w.onmessage = ({ data }) => { if (typeof data !== 'string') on.data('host', new Uint8Array(data).subarray(1)); }; w.onclose = () => { if (!over) on.lost(); }; return { send: (_, b, fast) => put(w, 0, b, fast), drop() {}, end: () => { over = true; w.close(); } }; } };
}

// ------------------------------------------------------------ browser to browser: WebRTC, introduced by a PeerJS broker
const NAME = 'dept-lost-things-1-';
export function peerjs({ broker, turn } = {}) {
  let lib = null; const load = async () => { if (!globalThis.RTCPeerConnection) throw new Sorry('blocked', 'This browser has WebRTC switched off, so it cannot call anybody.'); lib ??= import('../../vendor/peerjs.min.js'); await lib; return globalThis.Peer; };
  const options = () => { const ice = [...(globalThis.peerjs.util.defaultConfig?.iceServers ?? []), { urls: 'stun:stun.cloudflare.com:3478' }]; if (turn) { const [urls, username, credential] = turn.split(','); ice.push({ urls, username, credential }); } const o = { debug: 0, config: { iceServers: ice } }; if (broker) { const u = new URL(/^\w+:\/\//.test(broker) ? broker : `${location.protocol}//${broker}`); Object.assign(o, { host: u.hostname, port: +(u.port || (u.protocol === 'https:' ? 443 : 80)), path: u.pathname, secure: u.protocol === 'https:' }); if (/^(localhost|127\.)/.test(u.hostname)) o.config.iceServers = []; } return o; };
  const NET = () => new Sorry('blocked', 'The exchange cannot be reached. Check the internet connection, or try another network.');
  const start = async (id) => { const Peer = await load(); return new Promise((ok, no) => { const p = new Peer(id, options()), t = setTimeout(() => { no(NET()); p.destroy(); }, 15000); p.once('open', () => { clearTimeout(t); p.off('error', bad); ok(p); }); const bad = (e) => { clearTimeout(t); no(e.type === 'unavailable-id' ? TAKEN() : e.type === 'browser-incompatible' ? new Sorry('blocked', 'This browser cannot make calls (no WebRTC).') : NET()); p.destroy(); }; p.on('error', bad); }); };
  // the broker is only needed for introductions; keep the line to it open so that latecomers and voices can still ring
  const keep = (p) => { p.on('error', () => {}); let n = 0; p.on('open', () => { n = 0; }); p.on('disconnected', () => { if (!p.destroyed) setTimeout(() => { if (!p.destroyed && p.disconnected) p.reconnect(); }, Math.min(30000, 1000 * 2 ** n++)); }); };
  /** One connection, two channels: PeerJS makes the reliable one, ours next to it gives up at once instead of asking again. */
  const wire = (conn, data) => { const f = conn.peerConnection.createDataChannel('fast', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 }); f.binaryType = 'arraybuffer'; f.onmessage = (e) => { if (e.data instanceof ArrayBuffer) data(new Uint8Array(e.data)); }; conn.on('data', (d) => { if (d instanceof ArrayBuffer) data(new Uint8Array(d)); }); return (b, fast) => { if (fast && f.readyState === 'open') { if (f.bufferedAmount < 65536) f.send(b); } else if (conn.open && !(fast && conn.dataChannel.bufferedAmount > 65536)) conn.send(b.slice().buffer); }; };
  const say = (p) => ({ call: (addr, stream) => p.call(addr, stream), heard: (fn) => p.on('call', fn) });
  return { name: 'peerjs',
    async host(code, on) {
      const p = await start(NAME + code), all = new Map(); keep(p); p.on('connection', (c) => { if (all.size > 11 || all.has(c.peer)) { c.on('open', () => c.close()); return; } const rec = { c, put: null }; all.set(c.peer, rec); const late = setTimeout(() => { if (!rec.put) { all.delete(c.peer); c.close(); } }, 20000); c.on('open', () => { clearTimeout(late); rec.put = wire(c, (b) => on.data(c.peer, b)); on.open(c.peer); }); c.on('error', () => {}); c.on('close', () => { clearTimeout(late); if (all.get(c.peer) === rec) { all.delete(c.peer); if (rec.put) on.shut(c.peer); } }); });
      return { send: (to, b, fast) => all.get(to)?.put?.(b, fast), drop: (w) => { const r = all.get(w); all.delete(w); r?.c.close(); }, end: () => p.destroy(), voice: say(p), addr: p.id };
    },
    async join(code, on) {
      const p = await start(`${NAME}g-${rand()}`); keep(p); const conn = p.connect(NAME + code, { reliable: true, serialization: 'raw' });
      try { await new Promise((ok, no) => { const t = setTimeout(() => no(new Sorry('blocked', `${code} was found, but your two networks will not connect directly. Try another network, or a relay.`)), 20000), end = (f) => (x) => { clearTimeout(t); f(x); }; conn.once('open', end(ok)); conn.once('error', end(() => no(new Sorry('blocked', 'The call broke off while connecting. Try again, or try another network.')))); p.on('error', end((e) => no(e.type === 'peer-unavailable' ? NONE(code) : NET()))); }); } catch (e) { p.destroy(); throw e; }
      let over = false; const put = wire(conn, (b) => on.data('host', b)); conn.on('error', () => {}); conn.on('close', () => { if (over) return; over = true; p.destroy(); on.lost(); }); return { send: (_, b, fast) => put(b, fast), drop() {}, end: () => { over = true; p.destroy(); }, voice: say(p), addr: p.id };
    } };
}
