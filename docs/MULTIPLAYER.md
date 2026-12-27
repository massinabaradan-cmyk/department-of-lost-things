# Playing together

Up to eight clerks can work the same shift, in headsets and at keyboards, mixed as you like. Nobody needs an account.

## How to play together
1. One person opens the game and presses **OPEN A LOBBY**. That person is the **host**. The game shows a code of four letters.
2. Press **Escape**, then **COPY INVITE**, and send the link to your friends. (Or read out the four letters. The LOBBIES terminal in Headquarters shows
   the code too, and has a COPY LINK button.)
3. A friend opens the link and presses **JOIN**. Without the link: open the game, type the four letters, press **JOIN**.
4. In a headset: join from the front page first, then press **ENTER VR** in the Escape menu. If you are already in VR, use the LOBBIES terminal.

**Talking.** Nobody hears you until you switch your microphone on: press **V**, or use the Escape menu or the LOBBIES terminal. The browser asks once for
permission. Voices come from where a person stands and fade with distance. Creatures hear you as well. Press a name at the terminal to hush somebody.

**Joining late** is fine: you arrive in the room where the others are, as it is at that moment.

**Leaving.** When a guest leaves, what they carried falls. When the **host** leaves, the lobby closes for everybody; each guest gets a message and can
finish the shift alone. If a guest's line drops, the game rings back for about twenty seconds and gives the guest the same place back.

| Message | What to do |
|---|---|
| Nobody answers under ABCD | Check the letters. The host may have closed the lobby. A code dies with its lobby. |
| That lobby is full | Eight is the limit. |
| That lobby runs another edition of the game | Both reload the page. |
| Your two networks will not connect directly | See "When it does not connect". |
| The exchange cannot be reached | You are offline, or the PeerJS service is down or blocked. A relay of your own avoids it. |

## How it works
- The browsers talk **directly** to each other (WebRTC). A free public service, the PeerJS broker, only introduces them: it learns the code and your
  internet address, not what happens in the game. As with every direct connection, the players' browsers learn each other's internet address.
- Everybody is connected to the **host**, not to each other. The host's computer decides about creatures, money, targets and loose things. Whoever holds
  or throws a thing moves it on their own machine, so it feels immediate. Other people are shown about an eighth of a second late, so that they move smoothly.
- Everybody builds the same place from the same number, so only changes are sent. Microphones go directly between the players who speak and hear.
- The host checks what guests send: wrong, oversized or endless messages are ignored, and who keeps flooding is disconnected. This protects against
  accidents and simple mischief, not against a determined cheat, and the host is trusted completely. Play with people you know.

## Limits
- **Host duty.** The host should have the best computer and connection and must keep the page open. In a tab that is in the background the game keeps
  running, but slower; on a phone or headset that is put to sleep it stops. There is no handing over to a new host.
- **Traffic** (measured, without microphones, everybody running): a guest sends about 1 and receives about 5 kilobytes a second. The host sends about 15
  with four players and about 40 with eight. A microphone adds roughly 5 kilobytes a second for each listener.
- Quests, money and catalogue stay in each player's own browser. Everybody is paid the full amount.

## When it does not connect
Most home networks allow direct connections. Some do not: many mobile networks, offices, schools and hotels, and some homes. Then the code is found but the call
does not go through. Try another network first. Otherwise there are two ways round it:

**A relay** passes all packets on, so any network works that can open web pages. It carries the game but **no voices**; use a phone call or a chat program for those.
Add it to the address of the game:

    https://YOUR-GAME/?relay=wss://YOUR-RELAY

Then OPEN A LOBBY as usual. The invite link contains the relay, so friends need nothing else.

**A TURN server** does the same for WebRTC and carries voices. If you rent one: `?turn=turn:HOST:3478,USER,PASSWORD`. It is enough if one of the two sides has it.
The password is never copied into the invite link.

## Setting up the free relay in a browser
The relay is the small program in `server/`. Cloudflare can run it on its free plan. You need a GitHub account with this project in it, and a Cloudflare
account (no card). Names of buttons may change a little.

1. Sign in at **dash.cloudflare.com** and open **Workers & Pages** (under Compute).
2. **Create**, then **Import a repository**. Connect GitHub and choose this project.
3. Fill in: project name `lost-things-relay`; build command: empty; deploy command `npx wrangler deploy`; root directory (under advanced settings) `server`.
4. **Deploy**. After a minute you get an address like `https://lost-things-relay.YOUR-NAME.workers.dev`. Open it: it must say "The switchboard is open."
5. The game address is now `https://YOUR-GAME/?relay=wss://lost-things-relay.YOUR-NAME.workers.dev` (note **wss**, not https).

Instead of Cloudflare, any computer or host with Node 20 will do: in `server/` run `npm install` and `npm start`. It listens on `PORT` (8787). A game page
opened over https can only use a relay with https in front of it (`wss://`). Free hosts that fall asleep need waking: open the relay's address once before you play.

## Costs
- **Direct play: nothing.** The PeerJS broker and the STUN servers are free public services, without any promise that they will always be there.
- **Relay on Cloudflare: nothing on the free plan.** When the daily allowance is used up the relay stops until the next day; it does not send a bill. As a rough
  calculation (100 000 requests a day, twenty incoming packets counted as one): about 15 hours a day for two players, 5 hours for four, 2 hours for eight, all
  lobbies together. Look up Cloudflare's current numbers for Durable Objects before you rely on this.
- **TURN** usually costs money, by the gigabyte.

## Options in the address
| Option | Meaning |
|---|---|
| `?join=CODE` | an invitation: the code is filled in |
| `?relay=wss://...` | play over a relay |
| `?net=tabs` | tabs of one browser on one computer, for trying things out |
| `?broker=https://...` | a PeerJS broker of your own (`npx peerjs --port 9000`) |
| `?turn=url,user,password` | a TURN server |

## For developers
`src/net/net.js` lobbies and people, `links.js` the three kinds of line, `wire.js` packets and checks, `sync.js` the shared world, `voice.js` microphones, `tick.js` keeps a
background tab alive, `server/relay.mjs` (Node) and `server/worker.js` (Cloudflare) the relay. Raise `VERSION` in `wire.js` whenever packets change.

`node tests/net.test.mjs [desk|tabs|relay|worker|webrtc]` plays a whole shift with up to four real browser pages. `desk` clicks through the front page and the invite link;
`worker` runs the Cloudflare program in a small stand-in; `webrtc` uses a PeerJS broker on this machine and a pretend microphone. It needs the packages
`playwright-core`, `ws` and `peer` in the folder named by `LOST_DEPS`.
