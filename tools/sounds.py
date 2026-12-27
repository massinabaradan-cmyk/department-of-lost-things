#!/usr/bin/env python3
"""Cuts and layers the game's recorded sounds from CC0 recordings into assets/sounds/.
Source: the npm package game-sound-effects (Kenney, OpenGameArt and Freesound/FSD50K authors, all CC0 1.0; see assets/sounds/CREDITS.md).
Use: tools/sounds.py <folder with the package's public/sounds>"""
import subprocess, sys, os, json, glob
import numpy as np
SRC, OUT, SR = sys.argv[1], os.path.join(os.path.dirname(__file__), '..', 'assets', 'sounds'), 32000
rng, cache, used = np.random.default_rng(7), {}, set()
D = dict(i='impact-sounds/', r='rpg-audio/', o='opengameart/', f='freesound/', c='casino-audio/', d='digital-audio/', j='music-jingles/', u='interface-sounds/')
def load(k):
    if k not in cache:
        p = os.path.join(SRC, D[k[0]] + k[2:] + '.mp3'); assert os.path.exists(p), p; used.add(D[k[0]] + k[2:])
        cache[k] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(float)
    return cache[k]
def fam(k):  # all files of a family: 'i:footstep_wood' -> five of them
    n = sorted(glob.glob(os.path.join(SRC, D[k[0]] + k[2:]) + '[-_0-9]*.mp3')) or sorted(glob.glob(os.path.join(SRC, D[k[0]] + k[2:]) + '.mp3')); return [k[:2] + os.path.basename(x)[:-4] for x in n]
def lay(k, gain=1, at=0, rate=1, a=0, b=None, rev=False, fade=.01, lp=None, hp=None):
    x = load(k); x = x[int(a * SR):int(b * SR) if b else None].copy(); x /= max(1e-6, np.abs(x).max()); x = x[::-1] if rev else x
    if rate != 1: x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    if lp or hp:
        F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); F *= (1 / np.sqrt(1 + (f / lp) ** 6) if lp else 1) * (1 - 1 / np.sqrt(1 + (f / hp) ** 6) if hp else 1); x = np.fft.irfft(F, len(x)); x /= max(1e-6, np.abs(x).max())
    n = min(len(x) // 2, int(fade * SR)); x[-n:] *= np.linspace(1, 0, n); m = min(64, len(x) // 4); x[:m] *= np.linspace(0, 1, m); return at, x * gain
def mix(*L, sec=None):
    n = int(sec * SR) if sec else max(int(at * SR) + len(x) for at, x in L); y = np.zeros(n)
    for at, x in L: s = int(at * SR); x = x[:max(0, n - s)]; y[s:s + len(x)] += x
    return y
def loop(sec, *L):  # what runs over the end comes in at the start
    n = int(sec * SR); y = np.zeros(n)
    for at, x in L:
        for q in range(0, len(x), n): p = x[q:q + n]; np.add.at(y, (int(at * SR) + np.arange(len(p))) % n, p)
    return y
def bed(k, sec, x=1.0, **o):  # a recording made to meet itself: cross-faded copies
    _, s = lay(k, fade=.001, **o); n = int(sec * SR); f = int(x * SR); s = s if len(s) > f * 3 else np.tile(s, 3); step = len(s) - f; L = []; c = max(1, round(n / step)); st = n / c; w = np.ones(len(s)); w[:f] = np.sin(np.linspace(0, np.pi / 2, f)); w[-f:] = np.cos(np.linspace(0, np.pi / 2, f)); m = int(st + f); s = (s * w)[:m]; s[-f:] *= np.cos(np.linspace(0, np.pi / 2, f))
    return [(i * st / SR, s) for i in range(c)]
T, LOOPS = {}, set()
def each(name, k, **o): T[name] = [mix(lay(x, **o)) for x in fam(k)][:5]
def var(name, n, f): T[name] = [f(i) for i in range(n)]
near = lambda x, by=.05: x * (1 + rng.uniform(-by, by)); pick = lambda k: (lambda l: l[rng.integers(len(l))])(fam(k))
# hands, feet and falls
each('hand_wood', 'i:footstep_wood', rate=1.15); each('hand_metal', 'i:impactPlate_light'); each('hand_soft', 'i:footstep_carpet'); each('hand_dirt', 'i:footstep_grass'); each('hand_glass', 'i:impactGlass_light'); each('hand_paper', 'c:card-place-')
for n, r in (('hand_stone', 1.1), ('hand_default', 1.2), ('hand_tile', 1.32)): each(n, 'i:footstep_concrete', rate=r)
var('land', 4, lambda i: mix(lay(pick('i:footstep_concrete'), rate=.8), lay(pick('r:cloth'), .4, .02))); var('climb_grab', 5, lambda i: mix(lay(pick('i:footstep_wood'), 1, 0, 1.3), lay(pick('r:handleSmallLeather'), .5, .01)))
each('drop_wood', 'i:impactWood_medium'); each('drop_metal', 'i:impactMetal_medium'); each('drop_heavy', 'i:impactPlate_heavy', rate=.85); each('drop_soft', 'i:impactSoft_medium'); each('drop_plastic', 'i:impactGeneric_light'); each('drop_glass', 'i:impactGlass_medium'); each('throw', 'o:whoosh', rate=1.3); each('pop', 'o:pop'); each('squeak', 'f:duck', rate=1.4)
# doors and machines
each('door_open', 'r:doorOpen'); each('door_close', 'r:doorClose'); var('door_slam', 4, lambda i: mix(lay(pick('r:doorClose'), 1, 0, .85), lay(pick('i:impactWood_heavy'), .8, .03, .8))); each('door_creak', 'r:creak'); each('door_unlock', 'o:unlock'); var('door_locked', 3, lambda i: mix(lay('r:metalLatch', 1, 0, near(1)), lay(pick('i:impactWood_light'), .6, .05)))
each('button_press', 'o:lever', rate=1.5); var('button_dead', 2, lambda i: mix(lay('r:metalClick', 1, 0, .7 + i * .1))); var('lever_tick', 4, lambda i: mix(lay('r:metalClick', 1, 0, near(1.1)))); var('lever_clunk', 3, lambda i: mix(lay(pick('o:lever'), 1, 0, .8), lay(pick('i:impactMetal_heavy'), .8, .06, .8))); var('valve_tick', 5, lambda i: mix(lay(pick('r:creak'), .5, 0, near(1.7), 0, .22), lay('r:metalClick', .6, .02, near(.8)))); var('valve_done', 2, lambda i: mix(lay(pick('i:impactMetal_heavy')), lay(pick('i:impactBell_heavy'), .3, .02)))
var('ratchet', 5, lambda i: mix(lay('r:metalLatch', 1, 0, near(1.2)), lay(pick('i:impactMetal_light'), .5, .05, near(.7)), lay(pick('o:chain'), .5, 0, near(.8), 0, .35))); var('shutter_move', 5, lambda i: mix(lay('o:chain-1', .8, 0, near(.8), i * .25, i * .25 + .45), lay(pick('i:impactTin_medium'), .5, .02, .6))); each('hiss', 'o:hiss', rate=.8, b=1.4)
var('spark', 4, lambda i: mix(lay('o:electric-1', 1, 0, 1, i * 1.1, i * 1.1 + .7), lay(pick('i:impactGeneric_light'), .5))); var('planks_break', 3, lambda i: mix(lay(pick('o:wood_chop'), 1, 0, .8), lay(pick('i:impactPlank_medium'), 1, .03, .8), lay(pick('o:twig_snap'), .7, .08, .8), lay(pick('i:impactPlank_medium'), .8, .16, .9), lay(pick('i:impactWood_heavy'), .7, .3), lay(pick('i:impactWood_light'), .5, .44)))
var('engine_cough', 3, lambda i: mix(lay('o:car_start-1', 1, 0, near(.8), 0, 1.0))); var('engine_catch', 2, lambda i: mix(lay('o:car_start-1', 1, 0, .8), lay(pick('i:impactMetal_heavy'), .5))); T['siren'] = [mix(lay('o:siren-1', 1, 0, .8, 0, 5, fade=1.5))]; T['bell'] = [mix(lay(x, 1, 0, .8)) for x in fam('o:bell')[:3]]; T['round_horn'] = [mix(lay('o:steam_whistle-1', 1, 0, .5), lay('o:steam_whistle-2', .7, .02, .42))]; T['coaster_bell'] = [mix(*[lay('o:bell-1', 1 - i * .08, i * .16, 1.3, fade=.2) for i in range(7)])]; T['task_done'] = [mix(lay('o:ding-1', 1, 0, .9), lay('o:chime-1', .8, .1), lay(pick('i:impactMetal_heavy'), .6))]
T['whack'] = [mix(lay(x, 1, 0, 1.2), lay(pick('i:impactWood_medium'), .8)) for x in fam('i:impactPunch_medium')]; T['chime_closing'] = [mix(*[lay('o:doorbell-1', .9, 0, .55), lay('o:chime-2', .6, .8, .5), lay('o:chime-3', .5, 1.6, .45)])]; T['show_start'] = [mix(lay('o:drumroll-1', 1), lay('o:applause-1', .7, 1.4, .8, 0, 4, fade=1))]; T['thunder'] = [mix(lay('o:thunder-1', 1, 0, r)) for r in (1, .8)]; T['hatch'] = [mix(lay('r:metalLatch', .8), lay(x, 1, .08, .75), lay(pick('r:doorClose'), .8, .75, .8)) for x in fam('r:doorOpen')]
# meat
each('gore_squelch', 'o:squish', rate=.85); each('gore_drop', 'o:squish', rate=1.4); var('gore_bone', 4, lambda i: mix(lay(pick('o:twig_snap'), 1, 0, near(.8)), lay(pick('f:chop_food'), .7, .02), lay(pick('o:squish'), .5, .04))); var('gore_tear', 4, lambda i: mix(lay('o:zipper-1', .6, 0, .6), lay(pick('o:squish'), 1, .1, .7), lay(pick('r:cloth'), .7))); var('gore_taken', 2, lambda i: mix(lay(pick('i:impactPunch_heavy'), 1, 0, .7), lay(pick('o:squish'), .9, .01, .55), lay(pick('o:splash'), .5, .03, .7, 0, .8), lay(pick('o:squish'), .6, .25, .8)))
var('slam', 4, lambda i: mix(lay(pick('o:ground_slam'), 1, 0, .8), lay(pick('i:impactPunch_heavy'), .9, 0, .7), lay(pick('i:impactPlate_heavy'), .3, .01, .6))); var('stretch', 3, lambda i: mix(lay(pick('r:creak'), 1, 0, near(.7)), lay(pick('o:spring'), .3, .1, .5), lay('r:beltHandle1', .6, .05, .6))); each('heartbeat', 'o:heartbeat', rate=.85)
# the Brute
var('brute_step', 4, lambda i: mix(lay(pick('o:ground_slam'), 1, 0, near(.75), 0, .8, lp=900), lay(pick('i:impactPlank_medium'), .4, .02, .7))); T['brute_breath'] = [mix(lay('o:breath-3', 1, 0, r), lay('o:zombie-1', .35, .3, .6)) for r in (.6, .68, .75)]; each('brute_swing', 'o:whoosh', rate=.75); T['brute_charge'] = [mix(lay(k, 1, 0, .72), lay(pick('o:ground_slam'), .4)) for k in ('o:roar-1', 'o:roar-3')]; T['brute_stun'] = [mix(lay(pick('i:impactBell_heavy'), .9, 0, .7), lay(pick('i:impactMetal_heavy'), 1, 0, .8), lay('o:zombie-2', .5, .3, .8)) for _ in range(2)]; T['takedown'] = [mix(lay(k, 1, 0, .75), lay(pick('r:cloth'), .6)) for k in ('o:roar-4', 'o:roar-5')]
# Tall Paul: wood on stone, a folding rule, and a laugh played too slowly
rule = lambda n, dt, r: [lay(pick('i:impactWood_light'), .9, i * dt * near(1, .15), near(r, .08)) for i in range(n)]
var('paul_step', 5, lambda i: mix(lay(pick('i:impactWood_medium'), 1, 0, near(1.05)), lay(pick('i:impactWood_light'), .55, near(.07, .2), 1.3), lay(pick('i:footstep_wood'), .5, .01, .8))); var('paul_creak', 4, lambda i: mix(lay(pick('r:creak'), 1, 0, near(.55)), *[(a + .3, x * .3) for a, x in rule(2, .2, 1.2)])); var('paul_grab', 3, lambda i: mix(*rule(7, .035, 1.35), lay(pick('o:whoosh'), .8, .05, .9), lay('o:zipper-1', .35, 0, 1.2))); var('paul_fold', 3, lambda i: mix(*rule(6, .05, 1.1), lay(pick('i:impactPlank_medium'), .8, .3)))
T['paul_laugh'] = [mix(lay(k, 1, 0, r, lp=2600), lay('r:creak1', .3, .2, .5)) for k, r in (('o:laugh-1', .56), ('o:laugh-2', .5), ('o:laugh-1', .44))]; T['paul_scream'] = [mix(lay('o:scream-1', 1, 0, .62), lay('f:trumpet-1', .5, 0, .5, 0, 1.4), lay(pick('i:impactPlank_medium'), .8)), mix(lay('o:scream-1', 1, 0, .5), lay('o:roar-2', .5, 0, .6))]; var('paul_snap', 3, lambda i: mix(lay(pick('i:impactPlank_medium'), 1, 0, .8), *rule(4, .03, 1), lay(pick('o:whip'), .5, .02))); T['paul_stun'] = [mix(*rule(12, .07, .95), lay('o:zombie-3', .5, .2, .6), lay(pick('i:impactPlank_medium'), 1, .5, .7))]; T['caught_far'] = [mix(lay('o:bell-1', 1, 0, .3), lay('o:scream-1', .35, .1, .8, lp=1200), lay('o:bell-1', .7, 1.2, .3))]
# monkeys
m = load('f:monkey-1'); e = np.convolve(np.abs(m), np.ones(1600) / 1600, 'same'); on = e > e.max() * .5; ed = np.flatnonzero(np.diff(np.r_[0, on.astype(int), 0])); seg = sorted([(a / SR, b / SR) for a, b in zip(ed[::2], ed[1::2]) if b - a > SR * .06], key=lambda s: s[0] - s[1]) or [(0, .6)]
calls = [(max(0, a - .03), b + .05) for a, b in seg[:4] for b in [min(b, a + .7)]]; print('monkey calls', [(round(a, 2), round(b, 2)) for a, b in calls])
T['odd_oh'] = [mix(lay('f:monkey-1', 1, 0, r, *calls[i % len(calls)])) for i, r in enumerate((1.05, 1.15, .98, 1.22))]; T['odd_ow'] = [mix(lay(k, 1, 0, 1.35)) for k in fam('f:gasp')]; T['monkey_scream'] = [mix(*[lay('f:monkey-1', 1, i * .17, 1.35 + i * .06, *calls[(i + v) % len(calls)]) for i in range(4)]) for v in range(3)]
# bodies, and the toys in the lobby
var('rag_grab', 4, lambda i: mix(lay(pick('r:cloth'), .9, 0, near(.9)), lay(pick('i:impactSoft_medium'), .6, .02, near(1.1)))); var('rag_throw', 4, lambda i: mix(lay(pick('o:whoosh'), 1, 0, near(.85)), lay(pick('r:cloth'), .5, .02, .8)))
var('rag_thud', 5, lambda i: mix(lay(pick('i:impactSoft_heavy'), 1, 0, near(.9)), lay(pick('r:cloth'), .3, .02))); var('rag_slam', 5, lambda i: mix(lay(pick('i:impactPunch_heavy'), 1, 0, near(.8)), lay(pick('i:impactSoft_heavy'), .9, .01, .65), lay(pick('o:squish'), .5, .03, near(.8)), lay(pick('o:twig_snap'), .35, .02, .8)))
var('bonk', 4, lambda i: mix(lay(pick('i:impactPunch_medium'), 1, 0, near(1.1)), lay(pick('i:impactPlank_medium'), .5, 0, near(1.3)))); T['cannon'] = [mix(lay(pick('i:impactPunch_heavy'), .8, 0, .5), lay(pick('o:ground_slam'), 1, 0, .6), lay(pick('i:impactPlate_heavy'), .5, .01, .5)) for _ in range(3)]
var('boing', 4, lambda i: mix(lay(pick('i:impactSoft_heavy'), 1, 0, near(1.5)), lay(pick('r:creak'), .4, .02, 2.2, 0, .5))); var('pit', 4, lambda i: mix(*[lay(pick('i:impactGeneric_light'), rng.uniform(.3, .8), rng.uniform(0, .35), near(1.2, .3)) for _ in range(9)])); T['hoop'] = [mix(lay('f:bicycle_horn-1' if os.path.exists(os.path.join(SRC, 'freesound/bicycle_horn-1.mp3')) else 'o:bicycle_horn-1', 1, 0, r)) for r in (1, 1.15)]
T['whisper'] = [mix(lay('o:breath-3', .8, 0, r, hp=900), lay('f:monkey-1', .3, .2, .42, *calls[k % len(calls)], rev=True, lp=1500), lay('f:monkey-1', .25, .7, .5, *calls[(k + 1) % len(calls)], rev=True, lp=1500)) for k, r in enumerate((.9, 1.05, .8))]
def crowk(): return 'f:crow-1' if os.path.exists(os.path.join(SRC, 'freesound/crow-1.mp3')) else 'o:crow-1'
T['crow'] = [mix(lay(crowk(), 1, 0, r, 0, 1.6)) for r in (1, .9, 1.12)]; var('wings', 3, lambda i: mix(*[lay(pick('r:cloth'), .7, k * .09, near(1.3), 0, .2) for k in range(8)]))
# beds
def tile(name, y): T[name] = [y]; LOOPS.add(name)
tile('wind', loop(12, *bed('o:wind-1', 12, 1.5), *[(t, x * .5) for t, x in bed('o:wind-2', 12, 1.5)])); tile('amb_park', loop(16, *bed('o:wind-1', 16, 1.5, lp=900), *[(t, x * .16) for t, x in bed('o:crickets-1', 16, .5)], *[lay(pick('r:creak'), .16, t, .45) for t in (2.2, 7.4, 12.9)], lay('f:owl-1', .12, 5, .9), lay(pick('i:impactTin_medium'), .06, 10.6, .7)))
tile('amb_tunnel', loop(14, *bed('f:fridge-1', 14, 1.5, lp=500), *[lay(pick('f:drip'), .3, t, near(.9, .2)) for t in (1.1, 3.9, 6.2, 9.7, 12.4)])); tile('hum_machine', loop(8, *bed('f:generator-2', 8, 1))); tile('drip', loop(7, *[lay(pick('f:drip'), .9, t, near(1, .15)) for t in (.3, 1.9, 2.4, 4.2, 5.9)])); tile('fire', loop(8, *bed('o:campfire-1', 8, .8))); tile('water_run', loop(6, *bed('o:water_flow-1', 6, .8))); tile('gore_flies', loop(5, *bed('f:bee-1', 5, .3, rate=1.5)))
tile('coaster_roll', loop(4, *[(t, x * .8) for t, x in bed('f:traffic-1', 4, .8, lp=700)], *[lay(pick('i:impactMetal_medium'), .5, i * .5 + d, near(.7)) for i in range(8) for d in (0, .11)], *[lay(pick('i:impactPlank_medium'), .35, i * .5 + .03, .6) for i in range(8)]))
tile('show_loop', loop(12, *bed('o:crowd-1', 12, 1.5, lp=2200), lay('o:laugh-1', .6, 2, .9), lay('o:laugh-2', .6, 6.5, .8), lay('o:applause-1', .5, 8, .9, 0, 3, fade=1)))
# a carousel organ is a row of whistles: one steam whistle, played at every pitch, in a waltz written for this park
W = load('o:steam_whistle-1'); a = int(len(W) * .35); w = W[a:a + int(.5 * SR)]; F = np.abs(np.fft.rfft(w * np.hanning(len(w)), 1 << 17)); f0 = (np.argmax(F[400:]) + 400) * SR / (1 << 17); print('whistle', round(f0), 'Hz')
def note(semi, sec, g=1):
    r = 440 * 2 ** (semi / 12) / f0; n = int(sec * SR); p = (np.arange(n) * r) % (len(w) - 900); s = np.interp(p, np.arange(len(w)), w); k = np.minimum(1, np.minimum(p, 1e9) / 1); env = np.minimum(1, np.arange(n) / 700) * np.minimum(1, (n - np.arange(n)) / 1500); return s / np.abs(w).max() * env * g + np.sin(2 * np.pi * 440 * 2 ** (semi / 12) * np.arange(n) / SR) * env * g * .35
T['organ_pipe'] = [note(3, .42)]; B = .36; tune = [(0, 1), (4, 1), (7, 1), (9, 2), (7, 1), (5, 1), (2, 1), (5, 1), (4, 3), (0, 1), (4, 1), (7, 1), (10, 2), (9, 1), (8, 1), (7, 1), (3, 1), (2, 3), (-1, 1), (2, 1), (5, 1), (8, 2), (7, 1), (5, 1), (4, 1), (2, 1), (4, 3), (9, 1), (8, 1), (9, 1), (4, 2), (3, 1), (2, 1), (-1, 1), (-5, 1), (0, 3)]; L, t = [], 0
for s, n in tune: L.append((t * B, note(s + rng.uniform(-.12, .12), n * B * .92, .8))); t += n
for b in range(t // 3): c = [(-12, 4, 7), (-17, 5, 9), (-13, 2, 5), (-12, 4, 7)][(b // 2) % 4]; L.append((b * 3 * B, note(c[0], B * .8, .7))); [L.append(((b * 3 + q) * B, note(x - 12 + rng.uniform(-.1, .1), B * .4, .25))) for q in (1, 2) for x in c[1:]]; L.append(lay(pick('f:tambourine'), .2, (b * 3 + 1) * B)); L.append(lay('o:drum-1', .4, b * 3 * B))
tile('organ_tune', loop(t * B, *L)); jin = fam('j:') if False else sorted(glob.glob(os.path.join(SRC, 'digital-audio', '*.mp3'))); jk = ['d:' + os.path.basename(x)[:-4] for x in jin]; tile('arcade_din', loop(12, *[lay(jk[rng.integers(len(jk))], .5, rng.uniform(0, 12), near(1, .2)) for _ in range(34)], *[lay(pick('o:ding'), .4, rng.uniform(0, 12)) for _ in range(6)], *[lay(pick('r:handleCoins'), .5, rng.uniform(0, 12)) for _ in range(5)]))
for p in glob.glob(os.path.join(OUT, '*.mp3')): os.remove(p)
size = 0
for n, L in T.items():
    for i, y in enumerate(L):
        y = np.clip(y / max(1e-6, np.abs(y).max()) * .92, -1, 1); p = os.path.join(OUT, f'{n}-{i}.mp3'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '56k' if n in LOOPS else '48k', p], input=y.astype(np.float32).tobytes(), check=True); size += os.path.getsize(p)
json.dump({n: {'n': len(L), **({'sec': round(len(L[0]) / SR, 4)} if n in LOOPS else {})} for n, L in T.items()}, open(os.path.join(OUT, 'list.json'), 'w')); open(os.path.join(OUT, 'CREDITS.md'), 'w').write('# Recorded sounds\n\nCut and layered by `tools/sounds.py` from recordings under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/): [Kenney](https://kenney.nl) (impact-sounds, rpg-audio, casino-audio, digital-audio), authors on [OpenGameArt](https://opengameart.org) and Freesound authors through [FSD50K](https://zenodo.org/records/4060432), collected in the npm package `game-sound-effects`. No credit is required; we give it anyway. The carousel waltz was written for this game.\n\nFiles used:\n\n' + '\n'.join(f'- {u}' for u in sorted(used)) + '\n'); print(len(T), 'sounds', size // 1024, 'KB')
