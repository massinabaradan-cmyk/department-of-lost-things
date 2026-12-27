"""All recorded sounds in one file, assets/sounds/pack.js: one download instead of 270, and it loads wherever the game's own code loads. Run after tools/sounds.py."""
import base64, json, os
D = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sounds'); L = json.load(open(os.path.join(D, 'list.json'))); data = b''
for n, r in L.items():
    r['at'] = []
    for i in range(r['n']): b = open(os.path.join(D, f'{n}-{i}.mp3'), 'rb').read(); r['at'].append([len(data), len(b)]); data += b
open(os.path.join(D, 'pack.js'), 'w').write(f'export const LIST = {json.dumps(L, separators=(",", ":"))};\nexport const DATA = "{base64.b64encode(data).decode()}";\n'); print(len(data) // 1024, 'KB')
