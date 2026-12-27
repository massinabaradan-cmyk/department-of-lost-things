// What a clerk can look like, as plain data: nothing here draws, so the save file, the network and the menus can all read it.
// A look is { body, belly, skin, eyes, tag } in colours and { hat, face, ears, tuft, tail, neck } in names.

/** Whole coats: { name, body: fur, belly: belly, whiskers and tail end, skin: face, ears, hands and feet, eyes, tag }. */
export const SCHEMES = new Map(Object.entries({
  chestnut: { name: 'Chestnut', body: 0x8f4a2c, belly: 0xe6b478, skin: 0xf4caa0, eyes: 0xc9781e, tag: 0xe8cfa0 },
  soot: { name: 'Soot', body: 0x453d58, belly: 0xa79db4, skin: 0xd2a8a4, eyes: 0xf0b428, tag: 0xe8cfa0 },
  sand: { name: 'Sand', body: 0xc99a5c, belly: 0xf6e6bc, skin: 0xeaa078, eyes: 0x5a3520, tag: 0xfff1d6 },
  snow: { name: 'Snow', body: 0xdde2ee, belly: 0xfaf4e6, skin: 0xe8716c, eyes: 0x6a4420, tag: 0xf2a7b5 },
  ginger: { name: 'Ginger', body: 0xdc6f26, belly: 0xf9dca4, skin: 0xf6d8bc, eyes: 0x2f8f58, tag: 0xe8cfa0 },
  olive: { name: 'Olive', body: 0x74793a, belly: 0xe0d690, skin: 0x7d5a68, eyes: 0xf29a20, tag: 0xe8cfa0 },
  mint: { name: 'Filing Mint', body: 0x6cc4a0, belly: 0xf6ebc6, skin: 0xffd2ae, eyes: 0x5b4b8a, tag: 0xe8cfa0 },
  violet: { name: 'Carbon Copy', body: 0x7553bc, belly: 0xf2a7b5, skin: 0xf6c8ba, eyes: 0xf0b428, tag: 0xe8cfa0 },
  coral: { name: 'Urgent Coral', body: 0xe65a48, belly: 0xffe2ae, skin: 0xffd6b4, eyes: 0x1f6474, tag: 0x9fd3b8 },
  pink: { name: 'Form Pink', body: 0xf088ac, belly: 0xfff0dc, skin: 0xa8648c, eyes: 0xffe07a, tag: 0xfff1d6 },
  teal: { name: 'After Hours', body: 0x1f8790, belly: 0xf2bc42, skin: 0xf6cca4, eyes: 0x8a2a4a, tag: 0xf2d0c0 },
  mustard: { name: 'Canteen Mustard', body: 0xdea21c, belly: 0x6b56a0, skin: 0xf8d8a4, eyes: 0x3a2a6a, tag: 0xf6e4c0 },
  lime: { name: 'Fire Exit', body: 0x98c83a, belly: 0xf8f0b4, skin: 0x8a4f86, eyes: 0xffd23a, tag: 0xe8cfa0 },
  blue: { name: 'Blueprint', body: 0x3f6fcc, belly: 0xdcecfa, skin: 0xf4c4ae, eyes: 0xe2664f, tag: 0xfff1d6 },
}));
export const EARS = new Map(Object.entries({ round: { name: 'Round' }, large: { name: 'Reception, Good' }, folded: { name: 'Dog-Eared' }, notched: { name: 'Punched' }, small: { name: 'Hard of Hearing' } }));
export const TUFTS = new Map(Object.entries({ slept: { name: 'As Slept On' }, parting: { name: 'Side Parting' }, fin: { name: 'Filing Fin' }, fringe: { name: 'Fringe Benefits' }, bun: { name: 'Knot, Reef' }, none: { name: 'Thinning' } }));
export const TAILS = new Map(Object.entries({ pale: { name: 'Pale End' }, plain: { name: 'Plain' }, ringed: { name: 'Ringed' }, inked: { name: 'Dipped in Ink' }, pompom: { name: 'Feather Duster' } }));
export const NECKS = new Map(Object.entries({ none: { name: 'Nothing' }, tie: { name: 'Interview Tie' }, bow: { name: 'Bow, Clip-On' }, scarf: { name: 'Lost Scarf' }, collar: { name: 'Collar and Bell' }, lanyard: { name: 'Expired Lanyard' } }));
export const PLAIN = { body: 0x6cc4a0, belly: 0xf6ebc6, skin: 0xffd2ae, eyes: 0x5b4b8a, tag: 0xe8cfa0, hat: 'none', face: 'none', ears: 'round', tuft: 'slept', tail: 'pale', neck: 'none' };
const colour = (c, d) => (typeof c === 'number' && Number.isFinite(c) ? Math.min(0xffffff, Math.max(0, Math.round(c))) : d), id = (x, M, d) => (typeof x === 'string' && M?.has(x) ? x : d);
/** Anything (an old save, a stranger on the network) made into a look that can be drawn. M: the maps HATS and FACES. */
export function cleanLook(l, M) {
  l = l && typeof l === 'object' ? l : {}; const o = {}; for (const k of ['body', 'belly', 'skin', 'eyes', 'tag']) o[k] = colour(l[k], PLAIN[k]);
  return Object.assign(o, { hat: id(l.hat, M?.HATS, 'none'), face: id(l.face, M?.FACES, 'none'), ears: id(l.ears, EARS, PLAIN.ears), tuft: id(l.tuft, TUFTS, PLAIN.tuft), tail: id(l.tail, TAILS, PLAIN.tail), neck: id(l.neck, NECKS, PLAIN.neck) });
}
/** A new clerk: a coat off the rail, and ears, hair and tail as they came. */
export function anyLook(r = Math.random) { const one = (M) => [...M.keys()][Math.floor(r() * M.size)], { name, ...s } = SCHEMES.get(one(SCHEMES)); return { ...PLAIN, ...s, ears: one(EARS), tuft: one(TUFTS), tail: one(TAILS) }; }
