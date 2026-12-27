// The monsters a player can choose from, as plain data. `built: false` is said openly in the lobby.
export const MONSTERS = {
  brute: { name: 'The Brute', built: true, tagline: 'Pressure. You hear it before you see it.', about: 'A stuffed strongman that outgrew the toy line. It cannot sneak. It does not need to.',
    abilities: ['HEAVY SWING  left click, or a fast fist in VR', 'CHARGE  right click, or A / X in VR: smashes barricades'], strengths: 'Fast in a straight line. Walls of planks mean nothing.', weaknesses: 'Loud. Too big for monkey holes. A wall ends a charge badly.',
    size: 2, eye: 1.24, height: 1.1, walk: 3.7, run: 4.8, swing: { wind: .3, reach: 2.4, cool: 1.15 }, charge: { speed: 9, sec: 1.2, cool: 9, stun: 1.5 }, sound: { step: 'brute_step', breath: 'brute_breath', swing: 'brute_swing', charge: 'brute_charge', stun: 'brute_stun' } },
  mimic: { name: 'The Mimic', built: false, tagline: 'Deception. One of you is not one of you.', about: 'Will copy monkeys and furniture, then strike when somebody stands too close.' },
  paul: { name: 'Tall Paul', built: true, tagline: 'You must be this tall. You are not.', about: 'The figure that kept small children off the big rides. The park is full of signs of him. One of them is not a sign.',
    abilities: ['LONG ARM  left click, or a fast hand in VR', 'STAND STILL  right click, or A / X: you are a sign, and nobody hears a heartbeat', 'POUNCE  left click out of standing still', 'STAFF DOORS  right click at a yellow-striped door: come out of another one'], strengths: 'Reach. Patience. He looks just like the scenery, from the front.', weaknesses: 'Slower than the Brute, cannot break planks, and his back gives him away.',
    size: 2.7, eye: 1.674, height: 1.55, walk: 3.5, run: 4.5, swing: { wind: .42, reach: 3.2, cool: 1.5 }, pounce: { speed: 9, sec: .45, ready: 1.2 }, door: { cool: 9 }, charge: { speed: 9, sec: .45, cool: 0, stun: 1.2 }, sound: { step: 'paul_step', breath: 'paul_creak', swing: 'paul_grab', charge: 'paul_scream', stun: 'paul_stun' } },
  crawler: { name: 'The Crawler', built: false, tagline: 'Agility. Check the ceiling.', about: 'Will run on walls and ceilings and drop from above.' },
};
export const pickMonster = (id) => (MONSTERS[id]?.built ? id : 'paul');
