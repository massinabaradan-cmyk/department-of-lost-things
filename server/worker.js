// The same switchboard as relay.mjs for Cloudflare Workers: one Durable Object per lobby code. It sleeps between packets and keeps its
// facts on the sockets themselves, so an idle lobby costs nothing. Deploy with wrangler.toml, see docs/MULTIPLAYER.md.
const GUESTS = 7, GRACE = 20000, FRAME = 262144;
export default { async fetch(q, env) {
  const code = new URL(q.url).pathname.slice(1); if (q.headers.get('Upgrade') !== 'websocket') return new Response('The switchboard is open.\n'); if (!/^[A-Z0-9]{4}$/.test(code)) return new Response('bad code', { status: 400 }); return env.LOBBY.get(env.LOBBY.idFromName(code)).fetch(q);
} };
export class Lobby {
  constructor(state) { this.state = state; }
  live(tag) { return this.state.getWebSockets(tag).filter((w) => w.readyState === 1 && !w.deserializeAttachment()?.gone); }
  note(w, m) { try { w?.send(JSON.stringify(m)); } catch { /* it has gone */ } }
  async fetch(q) {
    const [mine, w] = Object.values(new WebSocketPair()), key = new URL(q.url).searchParams.get('host'), S = this.state.storage, owner = await S.get('key'), guests = this.live('guest'), ids = guests.map((g) => g.deserializeAttachment().id), why = key ? owner && owner !== key ? 'taken' : '' : !owner ? 'none' : guests.length >= GUESTS ? 'full' : '';
    if (why) { w.accept(); this.note(w, { t: 'no', why }); w.close(1000, why); return new Response(null, { status: 101, webSocket: mine }); }
    if (key) { for (const h of this.live('host')) { h.serializeAttachment({ gone: true }); h.close(1000, 'replaced'); } this.state.acceptWebSocket(w, ['host']); w.serializeAttachment({ host: true }); await S.put('key', key); await S.deleteAlarm(); this.note(w, { t: 'open', ids }); }
    else { let id = 1; while (ids.includes(id)) id++; this.state.acceptWebSocket(w, ['guest', `g${id}`]); w.serializeAttachment({ id }); this.note(w, { t: 'open', id }); this.note(this.live('host')[0], { t: 'join', id }); }
    return new Response(null, { status: 101, webSocket: mine });
  }
  async webSocketMessage(w, d) {
    const me = w.deserializeAttachment(); if (!me || me.gone) return;
    if (typeof d !== 'string') { if (!d.byteLength || d.byteLength > FRAME) return; const b = new Uint8Array(d), to = me.host ? this.live(`g${b[0]}`)[0] : this.live('host')[0]; if (!me.host) b[0] = me.id; try { to?.send(b); } catch { /* it has gone */ } return; }
    if (!me.host) return; let m; try { m = JSON.parse(d); } catch { return; } if (m?.t === 'drop') this.part(this.live(`g${m.id}`)[0]); else if (m?.t === 'end') await this.shut();
  }
  part(w) { if (!w) return; const { id } = w.deserializeAttachment(); w.serializeAttachment({ id, gone: true }); w.close(1000, 'bye'); this.note(this.live('host')[0], { t: 'leave', id }); }
  async webSocketClose(w) { const me = w.deserializeAttachment(); if (!me || me.gone) return; if (me.host) { w.serializeAttachment({ gone: true }); try { w.close(1000, 'bye'); } catch { /* closed already */ } await this.state.storage.setAlarm(Date.now() + GRACE); } else this.part(w); }
  async webSocketError(w) { await this.webSocketClose(w); }
  /** The host did not come back. */
  async alarm() { if (!this.live('host').length) await this.shut(); }
  async shut() { for (const w of this.live('guest')) { w.serializeAttachment({ gone: true }); w.close(1000, 'over'); } await this.state.storage.deleteAlarm(); await this.state.storage.deleteAll(); }
}
