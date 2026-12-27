# Climbonkey

A round-based multiplayer horror game for headset browsers, mouse and keyboard. One of you is the monster. Everybody else is a small monkey who repairs machines, throws the breakers and runs.

**Play:** open the page, press PRACTISE WITH BOTS, or OPEN A LOBBY and send a friend the code. In a headset, open the same page in its browser and press the VR button.

| | Mouse and keyboard | Headset |
|---|---|---|
| Move | W A S D, Shift to run, Space to jump | swing your arms against the floor and the walls |
| Climb | walk into a wall with knots or nets and hold W | grip and pull |
| Machines | E, or hold the left button on wheels | your hands |
| As the Brute | left click swings, right click charges | hit with a closed fist, A or X charges |
| Menu | Escape | B or Y |
| Your list | Tab | your left wrist |

One map (the Glove Works), eight machines and breakers, one playable monster (the Brute). It is a horror game with cartoon-monkey gore; Settings can turn that into ink and stuffing. The Mimic, the Stalker and the Crawler are not built yet.

No build step: plain ES modules, three.js, Rapier and PeerJS are in `vendor/`. To run it here: `node tests/serve.mjs` or any static web server. More in [docs](docs/ARCHITECTURE.md).
