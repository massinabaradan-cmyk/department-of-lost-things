// The Department's switchboard: passes packets between the host of a lobby and its guests, and understands none of them.
//   npm install && npm start            listens on PORT (8787)
// One room per four-letter code. ws://here/CODE?host=KEY opens it, ws://here/CODE joins it. The first byte of a binary frame says
// who it is for (from the host) or who sent it (to the host); text frames are the server's own notes, see src/net/links.js.
import http from 'node:http'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const GUESTS = 7, FRAME = 262144, RATE = 200, BYTES = 400000, GRACE = 20000, ROOMS = 500;
export function relay(port = 0, { WebSocketServer = createRequire(import.meta.url)('ws').WebSocketServer } = {}) {
  const rooms = new Map(), web = http.createServer((q, r) => r.writeHead(200, { 'content-type': 'text/plain' }).end(`The switchboard is open. ${rooms.size} lobbies.\n`)), wss = new WebSocketServer({ server: web, maxPayload: FRAME, perMessageDeflate: false });
  const note = (w, m) => { if (w?.readyState === 1) w.send(JSON.stringify(m)); }, no = (w, why) => { note(w, { t: 'no', why }); w.close(); };
  const shut = (code, room) => { clearTimeout(room.t); if (rooms.get(code) === room) rooms.delete(code); for (const g of room.guests.values()) g.close(); };
  wss.on('connection', (w, q) => {
    const u = new URL(q.url, 'http://x'), code = u.pathname.slice(1), key = u.searchParams.get('host'); let room = rooms.get(code), id = 0; w.alive = true; w.on('pong', () => { w.alive = true; }); w.on('error', () => {}); if (!/^[A-Z0-9]{4}$/.test(code)) return no(w, 'bad');
    if (key) { if (room && room.key !== key) return no(w, 'taken'); if (!room) { if (rooms.size >= ROOMS) return no(w, 'busy'); rooms.set(code, room = { key, guests: new Map(), n: 0, host: null }); } clearTimeout(room.t); const old = room.host; room.host = w; old?.close(); note(w, { t: 'open', ids: [...room.guests.keys()] }); }
    else { if (!room) return no(w, 'none'); if (room.guests.size >= GUESTS) return no(w, 'full'); do id = room.n = room.n % 250 + 1; while (room.guests.has(id)); room.guests.set(id, w); note(w, { t: 'open', id }); note(room.host, { t: 'join', id }); }
    let n = RATE * 2, b = BYTES * 2, t = Date.now();
    w.on('message', (d, bin) => {
      const now = Date.now(), dt = (now - t) / 1000, k = key ? GUESTS : 1; t = now; n = Math.min(RATE * 2 * k, n + dt * RATE * k) - 1; b = Math.min(BYTES * 2 * k, b + dt * BYTES * k) - d.length; if (n < 0 || b < 0) return;   // too much: dropped
      if (bin) { if (!d.length) return; const to = key ? room.guests.get(d[0]) : room.host; if (!key) d[0] = id; if (to?.readyState === 1 && to.bufferedAmount < 2e6) to.send(d, { binary: true }); return; }
      if (!key || room.host !== w) return; let m; try { m = JSON.parse(d); } catch { return; } if (m?.t === 'drop') room.guests.get(m.id)?.close(); else if (m?.t === 'end') shut(code, room);
    });
    w.on('close', () => { if (key) { if (room.host === w) { room.host = null; room.t = setTimeout(() => shut(code, room), GRACE); } } else if (room.guests.delete(id)) note(room.host, { t: 'leave', id }); });
  });
  const beat = setInterval(() => { for (const w of wss.clients) { if (!w.alive) { w.terminate(); continue; } w.alive = false; w.ping(); } }, 25000);
  return new Promise((ok) => web.listen(port, () => ok({ port: web.address().port, rooms, close() { clearInterval(beat); for (const r of rooms.values()) clearTimeout(r.t); for (const w of wss.clients) w.terminate(); web.close(); } })));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) relay(+(process.env.PORT ?? 8787)).then((s) => console.log(`switchboard on port ${s.port}`));
