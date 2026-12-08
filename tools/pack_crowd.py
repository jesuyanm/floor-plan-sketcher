"""Packs a Collada scene of people (a SketchUp 3D Warehouse download) into one model per person.

Run:  python tools/pack_crowd.py <folder holding model.dae and its pictures> models/crowd
Reads the Collada file on its own (not with the app's reader, so the two can be checked against each other), gives every
triangle the colour its texture picture has there, splits the scene into people, thins each to a few thousand triangles and
writes the same packed format as pack_real.py:  <id>.bin, <id>.png (seen from above) and index.json.
Models stand on the floor, centred, in metres. The pictures and the scene stay out of the repo; only the packed people go in."""
import json, os, struct, sys
import xml.etree.ElementTree as ET
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
import fast_simplification
sys.path.insert(0, os.path.dirname(__file__))
import pack_real as PR

NS = '{http://www.collada.org/2005/11/COLLADASchema}'
MAX_TRIS = 60000  # per model: enough to keep nearly all the detail, few enough that several can be placed on an iPad

def nums(t, dt=float): return np.array(t.split(), dtype=dt) if t and t.strip() else np.array([], dtype=dt)

SPLIT_TEXELS = 24   # a triangle covering more picture than this many pixels is cut into four
MAX_SPLIT = 4

def split4(T):
    """Each triangle (or its picture coordinates) cut into four by its edge midpoints."""
    a, b, c = T[:, 0], T[:, 1], T[:, 2]; ab, bc, ca = (a + b) / 2, (b + c) / 2, (c + a) / 2
    return np.concatenate([np.stack(t, axis=1) for t in ((a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca))])

class Scene:
    def __init__(self, folder):
        self.folder = folder
        self.root = ET.parse(os.path.join(folder, 'model.dae')).getroot()
        self.ids = {e.get('id'): e for e in self.root.iter() if e.get('id')}
        a = self.root.find(NS + 'asset')
        u = a.find(NS + 'unit'); self.unit = float(u.get('meter')) if u is not None else 1.0
        up = a.find(NS + 'up_axis'); self.up = up.text.strip() if up is not None else 'Y_UP'
        self.pictures = {}; self.looks = {}
    def ref(self, url): return self.ids.get(url.lstrip('#'))
    def picture(self, name):
        key = os.path.basename(name).lower()
        if key not in self.pictures:
            hit = next((f for f in os.listdir(os.path.join(self.folder, 'model')) if f.lower() == key), None) if os.path.isdir(os.path.join(self.folder, 'model')) else None
            path = os.path.join(self.folder, 'model', hit) if hit else None
            self.pictures[key] = np.asarray(Image.open(path).convert('RGB')) if path else None
        return self.pictures[key]
    def look(self, mid):
        if mid in self.looks: return self.looks[mid]
        out = {'colour': np.array([0.8, 0.8, 0.8]), 'image': None, 'uv': None}
        m = self.ids.get(mid); ie = m.find(NS + 'instance_effect') if m is not None else None
        eff = self.ref(ie.get('url')) if ie is not None else None
        if eff is not None:
            sh = next((s for t in ('phong', 'lambert', 'blinn', 'constant') for s in eff.iter(NS + t)), None)
            d = sh.find(NS + 'diffuse') if sh is not None else None
            if d is not None:
                c = d.find(NS + 'color')
                if c is not None: out['colour'] = nums(c.text)[:3]
                t = d.find(NS + 'texture')
                if t is not None:
                    params = {p.get('sid'): p for p in eff.iter(NS + 'newparam')}
                    img = t.get('texture'); s = params.get(img)
                    if s is not None and s.find(NS + 'sampler2D') is not None:
                        src = s.find(NS + 'sampler2D').find(NS + 'source').text.strip(); surf = params.get(src)
                        img = surf.find(NS + 'surface').find(NS + 'init_from').text.strip() if surf is not None else src
                    im = self.ids.get(img); f = im.find(NS + 'init_from') if im is not None else None
                    if f is not None: out['image'] = self.picture(f.text.strip()); out['uv'] = t.get('texcoord')
        self.looks[mid] = out
        return out
    def geometry(self, gid, M, binding, out):
        mesh = self.ids[gid].find(NS + 'mesh')
        for prim in mesh:
            if prim.tag not in (NS + 'triangles', NS + 'polylist', NS + 'polygons'): continue
            inputs = prim.findall(NS + 'input'); stride = max(int(i.get('offset') or 0) for i in inputs) + 1
            vin = next(i for i in inputs if i.get('semantic') == 'VERTEX'); off = int(vin.get('offset') or 0)
            vert = self.ref(vin.get('source')); pin = next(i for i in vert.findall(NS + 'input') if i.get('semantic') == 'POSITION')
            src = self.ref(pin.get('source')); acc = src.find('.//' + NS + 'accessor'); st = int(acc.get('stride') or 3)
            P = nums(src.find(NS + 'float_array').text).reshape(-1, st)[:, :3]
            bound = binding.get(prim.get('material')); look = self.look(bound[0]) if bound else {'colour': np.array([0.8] * 3), 'image': None}
            uv = None
            if look['image'] is not None:
                sets = [i for i in inputs if i.get('semantic') == 'TEXCOORD']
                want = bound[1].get(look['uv']) if bound and look['uv'] else None
                pick = next((i for i in sets if str(i.get('set') or 0) == str(want)), sets[0] if sets else None)
                if pick is not None:
                    us = self.ref(pick.get('source')); ust = int(us.find('.//' + NS + 'accessor').get('stride') or 2)
                    uv = (nums(us.find(NS + 'float_array').text).reshape(-1, ust)[:, :2], int(pick.get('offset') or 0))
            if prim.tag == NS + 'triangles':
                p = nums(prim.find(NS + 'p').text, int).reshape(-1, stride); polys = [(p[:, off].reshape(-1, 3), p[:, uv[1]].reshape(-1, 3) if uv else None)]
            else:
                if prim.tag == NS + 'polylist':
                    vc = nums(prim.find(NS + 'vcount').text, int); p = nums(prim.find(NS + 'p').text, int).reshape(-1, stride); cuts = np.r_[0, np.cumsum(vc)]
                    faces = [p[cuts[i]:cuts[i + 1]] for i in range(len(vc))]
                else:
                    faces = [nums(q.text, int).reshape(-1, stride) for q in prim.findall(NS + 'p')]
                tri, tuv = [], []
                for f in faces:
                    for k in range(1, len(f) - 1):
                        tri.append([f[0, off], f[k, off], f[k + 1, off]])
                        if uv: tuv.append([f[0, uv[1]], f[k, uv[1]], f[k + 1, uv[1]]])
                polys = [(np.array(tri, int), np.array(tuv, int) if uv else None)] if tri else []
            for idx, uidx in polys:
                w = (np.c_[P[idx.reshape(-1)], np.ones(idx.size)] @ M.T)[:, :3].reshape(-1, 3, 3)
                if uv is not None and uidx is not None:
                    # a large triangle holding a face or a pattern is cut into smaller ones, so each gets the colour of its own bit of the picture
                    img = look['image']; h, wd = img.shape[:2]; tu = uv[0][uidx.reshape(-1)].reshape(-1, 3, 2)
                    e1 = (tu[:, 1] - tu[:, 0]) * [wd, h]; e2 = (tu[:, 2] - tu[:, 0]) * [wd, h]
                    texels = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]) / 2
                    level = np.clip(np.ceil(np.log(np.maximum(texels, 1) / SPLIT_TEXELS) / np.log(4)), 0, MAX_SPLIT).astype(int)
                    for L in range(MAX_SPLIT + 1):
                        m = level == L
                        if not m.any(): continue
                        W, U = w[m], tu[m]
                        for _ in range(L): W, U = split4(W), split4(U)
                        c = U.mean(axis=1)
                        col = img[np.minimum(h - 1, np.floor((1 - np.mod(c[:, 1], 1)) * h).astype(int)), np.minimum(wd - 1, np.floor(np.mod(c[:, 0], 1) * wd).astype(int))] / 255.0
                        out.append((W, col))
                    continue
                col = np.tile(look['colour'], (len(idx), 1))
                out.append((w, col))
    def node(self, n, M, out, depth=0):
        if depth > 24: return
        t = np.eye(4)
        for k in n:
            tag = k.tag.replace(NS, '')
            if tag == 'matrix': t = t @ nums(k.text).reshape(4, 4)
            elif tag == 'translate': a = np.eye(4); a[:3, 3] = nums(k.text)[:3]; t = t @ a
            elif tag == 'scale': t = t @ np.diag(list(nums(k.text)[:3]) + [1])
            elif tag == 'rotate':
                v = nums(k.text); ax = v[:3] / (np.linalg.norm(v[:3]) or 1); a = np.radians(v[3]); c, s = np.cos(a), np.sin(a); x, y, z = ax; q = 1 - c
                r = np.eye(4); r[:3, :3] = [[q*x*x+c, q*x*y-s*z, q*x*z+s*y], [q*x*y+s*z, q*y*y+c, q*y*z-s*x], [q*x*z-s*y, q*y*z+s*x, q*z*z+c]]; t = t @ r
        M = M @ t
        for k in n:
            tag = k.tag.replace(NS, '')
            if tag == 'instance_geometry':
                binding = {}
                for im in k.iter(NS + 'instance_material'):
                    uvmap = {b.get('semantic'): b.get('input_set') for b in im.findall(NS + 'bind_vertex_input') if b.get('input_semantic') == 'TEXCOORD'}
                    binding[im.get('symbol')] = (im.get('target').lstrip('#'), uvmap)
                self.geometry(k.get('url').lstrip('#'), M, binding, out)
            elif tag == 'instance_node': self.node(self.ref(k.get('url')), M, out, depth + 1)
            elif tag == 'node': self.node(k, M, out, depth + 1)
    def upright(self, w):
        w = w.copy()
        if self.up == 'Z_UP': w = np.stack([w[..., 0], w[..., 2], -w[..., 1]], axis=-1)
        elif self.up == 'X_UP': w = np.stack([-w[..., 1], w[..., 0], w[..., 2]], axis=-1)
        return w * self.unit
    def collect(self, n):
        out = []; self.node(n, np.eye(4), out)
        if not out: return None
        return self.upright(np.concatenate([o[0] for o in out])), np.concatenate([o[1] for o in out])

def units(scene):
    """One node per person: the instances in the scene, looking inside plain groups."""
    vs = scene.root.find(NS + 'library_visual_scenes')[0]; top = vs.find(NS + 'node')
    result = []
    def go(n, M, depth):
        for k in n.findall(NS + 'node'):
            name = k.get('name') or ''
            if 'camera' in name: continue
            if name.startswith('group') and k.findall(NS + 'node'): go(k, M, depth + 1)
            else: result.append((name, k))
    go(top, np.eye(4), 0)
    return result

def weld(T, C):
    """Triangle soup to shared vertices, so the thinning can work."""
    flat = np.round(T.reshape(-1, 3) / 1e-4).astype(np.int64)
    _, first, inverse = np.unique(flat, axis=0, return_index=True, return_inverse=True)
    return T.reshape(-1, 3)[first], inverse.reshape(-1, 3), C

def cluster(T, C, cells=800):
    """Thinning by snapping corners to a grid and keeping one triangle per distinct snapped triangle, its colour the
    average of the triangles that collapsed into it. Coarser than fast_simplification, but it keeps the shape of models
    built from thousands of loose pieces (woven, fabric, wicker), which the ordinary thinning tears apart."""
    lo = T.reshape(-1, 3).min(axis=0); size = float((T.reshape(-1, 3).max(axis=0) - lo).max())
    while True:
        step = size / cells
        g = np.round((T - lo) / step).astype(np.int64)
        key = (g[..., 0] * 8192 + g[..., 1]) * 8192 + g[..., 2]
        ok = (key[:, 0] != key[:, 1]) & (key[:, 1] != key[:, 2]) & (key[:, 0] != key[:, 2])
        _, first, inv = np.unique(np.sort(key[ok], axis=1), axis=0, return_index=True, return_inverse=True)
        if len(first) <= MAX_TRIS: break
        cells = int(cells * 0.85)
    inv = inv.reshape(-1); col = np.zeros((len(first), 3)); cnt = np.zeros(len(first))
    np.add.at(col, inv, C[ok]); np.add.at(cnt, inv, 1)
    return g[ok][first] * step + lo, col / cnt[:, None]

BACK = np.array([164, 178, 187]) / 255   # the blue-grey SketchUp gives the unpainted back of a face

def one_sided(T, C):
    """SketchUp writes a face twice, once for each side. Keep one of each, the side that is not the default back colour,
    so the two do not flicker through each other and the triangles are not spent twice."""
    q = np.round(T / 1e-4).astype(np.int64)
    key = (q[..., 0] * 73856093) ^ (q[..., 1] * 19349663) ^ (q[..., 2] * 83492791)
    best = np.argsort(-np.linalg.norm(C - BACK, axis=1), kind='stable')   # front colours first
    _, first = np.unique(np.sort(key, axis=1)[best], axis=0, return_index=True)
    keep = np.sort(best[first])
    return T[keep], C[keep]

def pack_one(T, C, out, pid):
    T, C = one_sided(T, C)
    if os.environ.get('PACK_CLUSTER') and len(T) > MAX_TRIS: T, C = cluster(T, C)
    P, F, C = weld(T, C)
    if len(F) > MAX_TRIS:
        # thin, then give each remaining triangle the average colour of the few original triangles nearest it
        cent = P[F].mean(axis=1)
        p2, f2 = fast_simplification.simplify(P.astype(np.float32), F.astype(np.int32), target_reduction=1 - MAX_TRIS / len(F))
        _, near = cKDTree(cent).query(p2[f2].mean(axis=1), k=6)
        P, F, C = p2.astype(np.float64), f2, C[near].mean(axis=1)
    lo, hi = P.min(axis=0), P.max(axis=0)
    P = P.copy(); P[:, 0] -= (lo[0] + hi[0]) / 2; P[:, 2] -= (lo[2] + hi[2]) / 2; P[:, 1] -= lo[1]
    tris = P[F]; mins, maxs = tris.reshape(-1, 3).min(axis=0), tris.reshape(-1, 3).max(axis=0); dims = np.maximum(0.01, maxs - mins)
    buf = bytearray(struct.pack('<Ifff', len(tris), *dims)) + struct.pack('<6f', *mins, *maxs)
    buf += np.round((tris - mins) / dims * 65535 - 32768).astype('<i2').tobytes()
    buf += np.clip(np.round(C * 255), 0, 255).astype(np.uint8).tobytes()
    open(os.path.join(out, pid + '.bin'), 'wb').write(bytes(buf))
    PR.picture(tris, C, mins, maxs, os.path.join(out, pid + '.png'))
    return dims, len(tris), len(buf)

if __name__ == '__main__':
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument('folder'); ap.add_argument('out')
    ap.add_argument('--prefix', default='crowd', help='id prefix for the packed models')
    ap.add_argument('--label', default='Person', help='name given to each: "<label> 1", "<label> 2"...')
    ap.add_argument('--whole', action='store_true', help='the whole scene is one model, not a crowd')
    ap.add_argument('--min-h', type=float, default=1.3); ap.add_argument('--max-h', type=float, default=2.1)
    ap.add_argument('--words', default='person,people,crowd')
    ap.add_argument('--min-x', type=float, default=None, help='drop triangles whose centre lies below this x (stray pieces in the scene)')
    a = ap.parse_args()
    sc = Scene(a.folder); os.makedirs(a.out, exist_ok=True)
    seen = {}; index = []
    if a.whole:
        vs = sc.root.find(NS + 'library_visual_scenes')[0]; todo = [('scene', vs.find(NS + 'node'))]
    else: todo = units(sc)
    for name, n in todo:
        got = sc.collect(n)
        if got is None: continue
        T, C = got
        if a.min_x is not None:
            keep = T[:, :, 0].mean(axis=1) > a.min_x; T, C = T[keep], C[keep]
        lo, hi = T.reshape(-1, 3).min(axis=0), T.reshape(-1, 3).max(axis=0)
        if not (a.min_h < hi[1] - lo[1] < a.max_h): continue
        key = (len(T), tuple(np.round(hi - lo, 1)))
        if key in seen: continue  # the same one placed again
        seen[key] = name
        k = len(index) + 1; pid = f'{a.prefix}_{k:02d}'; title = f'{a.label} {k}' if not a.whole else a.label
        dims, count, size = pack_one(T, C, a.out, pid)
        index.append({'id': pid, 'name': title, 'w': round(float(dims[0]), 3), 'd': round(float(dims[2]), 3), 'h': round(float(dims[1]), 3),
                      'triangles': count, 'bytes': size, 'words': a.words.split(','), 'for': [title]})
        print(f'{pid} from {name:24} {count:5} tris {size // 1024:4} KB  {dims[0]:.2f} x {dims[2]:.2f} x {dims[1]:.2f} m', flush=True)
    path = os.path.join(a.out, 'index.json')
    old = json.load(open(path, encoding='utf8')) if os.path.exists(path) else []
    json.dump([e for e in old if not e['id'].startswith(a.prefix + '_')] + index, open(path, 'w', encoding='utf8'), indent=1)
    print(len(index), 'packed')
