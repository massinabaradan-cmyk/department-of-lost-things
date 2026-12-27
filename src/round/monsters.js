// The monsters a player can choose from, as plain data. `built: false` is said openly in the lobby.
export const MONSTERS = {
  brute: { name: 'The Brute', built: true, tagline: 'Pressure. You hear it before you see it.', about: 'A stuffed strongman that outgrew the toy line. It cannot sneak. It does not need to.',
    abilities: ['HEAVY SWING  left click, or a fast fist in VR', 'CHARGE  right click, or A / X in VR: smashes barricades'], strengths: 'Fast in a straight line. Walls of planks mean nothing.', weaknesses: 'Loud. Too big for monkey holes. A wall ends a charge badly.',
    size: 2, walk: 3.7, run: 4.8, swing: { wind: .3, reach: 2.4, cool: 1.15 }, charge: { speed: 9, sec: 1.2, cool: 9, stun: 1.5 } },
  mimic: { name: 'The Mimic', built: false, tagline: 'Deception. One of you is not one of you.', about: 'Will copy monkeys and furniture, then strike when somebody stands too close.' },
  stalker: { name: 'The Stalker', built: false, tagline: 'Fear. It only moves when nobody looks.', about: 'Will be quiet, thin and patient, with a silent approach.' },
  crawler: { name: 'The Crawler', built: false, tagline: 'Agility. Check the ceiling.', about: 'Will run on walls and ceilings and drop from above.' },
};
export const pickMonster = (id) => (MONSTERS[id]?.built ? id : 'brute');
