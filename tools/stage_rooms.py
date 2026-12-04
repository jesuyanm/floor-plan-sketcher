"""First pass over a room or kitchen download (SketchUp Collada): finds each object in the scene, packs it into a staging folder
as <prefix>_<n>.bin/.png (at most 60,000 triangles), and lists them in <staging>/<prefix>.json with the node name, size and
original triangle count. A person then looks at the contact sheet, names the ones worth keeping and copies them on.
usage: python tools/stage_rooms.py <unzipped folder> <staging folder> <prefix> [--whole]"""
import os, sys, json
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import pack_crowd as pc
NS = pc.NS
MAX_IN = int(os.environ.get('STAGE_MAX_IN', 3_000_000))   # objects bigger than this are skipped (raise it for a one-at-a-time retry)

def local(n):
    t = np.eye(4)
    for k in n:
        if k.tag == NS + 'matrix': t = t @ pc.nums(k.text).reshape(4, 4)
    return t

def kids(sc, n, M):
    M2 = M @ local(n); out = [(k, M2) for k in n.findall(NS + 'node')]
    for c in n:
        if c.tag == NS + 'instance_node':
            out += kids(sc, sc.ref(c.get('url')), M2)
    return out

def bbox(T): return T.reshape(-1, 3).min(0), T.reshape(-1, 3).max(0)

if __name__ == '__main__':
    folder, stage, prefix = sys.argv[1], sys.argv[2], sys.argv[3]
    os.makedirs(stage, exist_ok=True)
    sc = pc.Scene(folder); vs = sc.root.find(NS + 'library_visual_scenes')[0]; top = vs.find(NS + 'node')
    found, seen, log = [], set(), []
    def grab(n, M):
        out = []; sc.node(n, M, out)
        if not out: return None
        return sc.upright(np.concatenate([o[0] for o in out])), np.concatenate([o[1] for o in out])
    def walk(n, M, path, depth):
        for k, M2 in kids(sc, n, M):
            name = k.get('name') or k.get('id') or ''
            if 'camera' in name: continue
            try: got = grab(k, M2)
            except MemoryError: log.append((path + [name], 'memory')); continue
            if got is None: continue
            T, C = got; lo, hi = bbox(T); e = hi - lo; mx = max(e)
            if len(T) < 150 or mx < 0.08: continue
            if mx > 3.5 or (len(k.findall(NS + 'node')) and mx > 1.6 and depth < 3):
                if len(k.findall(NS + 'node')) + len([c for c in k if c.tag == NS + 'instance_node']): walk(k, M2, path + [name], depth + 1)
                continue
            if min(e) < 0.03 and mx > 1.2: continue          # a floor, wall or rug panel
            if len(T) > MAX_IN: log.append((path + [name], 'too many triangles %d' % len(T))); continue
            key = (len(T), tuple(np.round(e, 2)))
            if key in seen: continue
            seen.add(key); found.append((path + [name], T, C))
    walk(top, np.eye(4), [], 0)
    index = []
    for i, (path, T, C) in enumerate(found):
        pid = '%s_%02d' % (prefix, i + 1)
        dims, n, size = pc.pack_one(T, C, stage, pid)
        index.append({'id': pid, 'node': '/'.join(path), 'w': round(float(dims[0]), 3), 'd': round(float(dims[2]), 3), 'h': round(float(dims[1]), 3), 'source_tris': int(len(T)), 'triangles': int(n)})
        print(pid, '/'.join(path)[:60], '%.2f x %.2f x %.2f' % (dims[0], dims[2], dims[1]), len(T), flush=True)
    if '--whole' in sys.argv:
        try:
            got = grab(top, np.eye(4))
            if got and len(got[0]) <= max(8_000_000, MAX_IN):
                dims, n, size = pc.pack_one(got[0], got[1], stage, prefix + '_whole')
                index.append({'id': prefix + '_whole', 'node': '(whole scene)', 'w': round(float(dims[0]), 3), 'd': round(float(dims[2]), 3), 'h': round(float(dims[1]), 3), 'source_tris': int(len(got[0])), 'triangles': int(n)})
                print(prefix + '_whole', '%.2f x %.2f x %.2f' % tuple(dims[[0, 2, 1]]), len(got[0]), flush=True)
        except MemoryError: log.append((['whole'], 'memory'))
    json.dump({'items': index, 'skipped': [['/'.join(p), r] for p, r in log]}, open(os.path.join(stage, prefix + '.json'), 'w'), indent=1)
    print('skipped', log)
