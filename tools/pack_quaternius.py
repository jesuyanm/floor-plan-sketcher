"""Packs kitchen, bathroom, bedroom and mirror pieces from Quaternius' Ultimate House Interior Pack and a few other CC0 (public domain)
models (`pp` = the poly.pizza model id, with the author in `by`), fetched through poly.pizza, into models/real/ next to the Poly Haven ones.

Run:  python tools/pack_quaternius.py <download folder> models/real
Quaternius: https://quaternius.com  License: https://creativecommons.org/publicdomain/zero/1.0/"""
import json, os, re, sys, urllib.request
sys.path.insert(0, os.path.dirname(__file__))
import pack_real as P

HERE = os.path.dirname(__file__)
UA = {'User-Agent': 'floor-plan-sketcher model packer'}
BUNDLE = 'https://poly.pizza/bundle/Ultimate-House-Interior-Pack-2SXnFbwFzm'
PICK = json.load(open(os.path.join(HERE, 'quaternius_models.json'), encoding='utf8'))

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90).read()

if __name__ == '__main__':
    src, out = sys.argv[1], sys.argv[2]
    page = get(BUNDLE).decode('utf8')
    first = {}
    for mid, name in re.findall(r'to="/m/([A-Za-z0-9]+)">([^<]+)<', page): first.setdefault(name, mid)
    path = os.path.join(out, 'index.json')
    index = [e for e in json.load(open(path, encoding='utf8')) if not e['id'].startswith(('q_', 'p_'))]
    for spec in PICK:
        mid = spec.get('pp') or first.get(spec.get('from') or spec['id'])
        if not mid: print('NOT FOUND', spec.get('from')); continue
        try:
            html = get(f'https://poly.pizza/m/{mid}').decode('utf8', 'replace')
            if '"Licence":"CC0' not in html: print('LICENCE UNCLEAR, SKIPPED', spec.get('from') or spec['id']); continue
            url = re.search(r'https://static\.poly\.pizza/[0-9a-f-]+\.glb', html).group(0)
            local = os.path.join(src, spec['id'] + '.glb')
            if not os.path.exists(local):
                os.makedirs(src, exist_ok=True); open(local, 'wb').write(get(url))
            data, dims, n, tris, cols, mins, maxs = P.pack(local, spec)
        except Exception as e:
            print('SKIP', spec.get('from') or spec['id'], repr(e)); continue
        P.picture(tris, cols, mins, maxs, os.path.join(out, spec['id'] + '.png'))
        open(os.path.join(out, spec['id'] + '.bin'), 'wb').write(data)
        index = [e for e in index if e['id'] != spec['id']]
        index.append({'id': spec['id'], 'name': spec['name'], 'w': round(float(dims[0]), 3), 'd': round(float(dims[2]), 3), 'h': round(float(dims[1]), 3),
                      'triangles': n, 'bytes': len(data), 'words': spec.get('words', []), 'for': spec.get('for', []), **({'by': spec['by']} if spec.get('by') else {})})
        print(f"{spec['id']:24} {n:6} tris {len(data)//1024:4} KB  {dims[0]:.2f} x {dims[2]:.2f} x {dims[1]:.2f} m")
    json.dump(index, open(path, 'w', encoding='utf8'), indent=1)
