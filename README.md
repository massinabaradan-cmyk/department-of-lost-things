# Climbonkey

A round-based multiplayer horror game for headset browsers, mouse and keyboard. One of you is the monster. Everybody else is a small monkey who repairs machines, throws the breakers and runs.

**Play:** open the page, press PRACTISE WITH BOTS, or OPEN A LOBBY and send a friend the code. In a headset, open the same page in its browser and press the VR button.

| | Mouse and keyboard | Headset |
|---|---|---|
| Move | W A S D, Shift to run, Space to jump | swing your arms against the floor and the walls |
| Climb | walk into a wall with knots or nets and hold W | grip and pull |
| Machines | E, or hold the left button on wheels | your hands |
| As the Brute | left click swings, right click charges | hit with a closed fist, A or X charges |
| As Tall Paul | left click grabs, right click stands still as a sign (left click then pounces) or uses a staff door | a fast hand grabs, A or X stands still or uses a staff door |
| Menu | Escape | B or Y |
| Your list | Tab | your left wrist |

Two maps (Talltown, an abandoned amusement park, and the Glove Works) and two playable monsters (Tall Paul and the Troop), both former monkeys. A caught monkey becomes a ragdoll: throw it, slam it, tear it, or carry it to LOST CHILDREN to bring it back. Pick both in the break room. It is a horror game with cartoon-monkey gore; Settings can turn that into ink and stuffing. The Mimic and the Crawler are announced in the break room as not built yet. Most sounds are cut from CC0 recordings, listed in [CREDITS](assets/sounds/CREDITS.md).

No build step: plain ES modules, three.js, Rapier and PeerJS are in `vendor/`. To run it here: `node tests/serve.mjs` or any static web server. More in [docs](docs/ARCHITECTURE.md).
