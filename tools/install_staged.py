"""Copies chosen, named objects from the staging folders (see stage_rooms.py) into models/furniture, adds them to its index.json,
and writes the matching library lines to tools/room_items.txt (pasted into js/library.js by hand, as with kitchen_items.txt).
usage: python tools/install_staged.py <staging folder> <spec.json>
spec.json: [{"from": "n00/n00_08", "id": "hood_steel", "title": "...", "words": "a|b", "lift": 1.45, "turn": 0}, ...]
Run tools/turn_models.py afterwards for any that need turning, then tools/make_realmap.py."""
import os, sys, json, shutil
here = os.path.dirname(__file__)
OUT = os.path.join(here, '..', 'models', 'furniture')
stage, spec = sys.argv[1], json.load(open(sys.argv[2], encoding='utf-8'))
index_path = os.path.join(OUT, 'index.json'); index = json.load(open(index_path))
have = {e['id'] for e in index}; lines = []
for s in spec:
    scene, sid = s['from'].split('/')
    sdir = os.path.join(stage, scene) if os.path.isdir(os.path.join(stage, scene)) else stage
    info = next(e for e in json.load(open(os.path.join(sdir, scene + '.json')))['items'] if e['id'] == sid)
    pid = 'rm_' + s['id']
    shutil.copy(os.path.join(sdir, sid + '.bin'), os.path.join(OUT, pid + '.bin'))
    shutil.copy(os.path.join(sdir, sid + '.png'), os.path.join(OUT, pid + '.png'))
    entry = {'id': pid, 'name': s['title'], 'w': info['w'], 'd': info['d'], 'h': info['h'], 'triangles': info['triangles'],
             'bytes': os.path.getsize(os.path.join(OUT, pid + '.bin')), 'words': s['words'].split('|'), 'for': [s['title']]}
    index = [e for e in index if e['id'] != pid] + [entry]
    extra = ''
    if s.get('lift'): extra = ', { lift: %s, keepReal: true }' % s['lift']
    lines.append('  f(%s, %s, %s, %s, %s%s);' % (json.dumps(s['title']), repr(s.get('style', 'appliance')), info['w'], info['d'], json.dumps(s['words']), extra))
json.dump(index, open(index_path, 'w'), indent=1)
open(os.path.join(here, 'room_items.txt'), 'a', encoding='utf-8').write('\n'.join(lines) + '\n')
print('\n'.join(lines))
