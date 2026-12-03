"""Fetches freely licensed (CC0) models from Poly Haven and packs them for the app.

Run:  python tools/pack_real.py <download folder> models/real
Poly Haven's models are public domain (CC0, https://polyhaven.com/license). For each id in tools/real_models.json this
downloads the 1k glTF, thins it to a few thousand triangles, gives every triangle the colour its texture has there,
and writes the same packed format as pack_scopia.py:  <id>.bin, <id>.png (seen from above) and index.json.
Models stand on the floor, centred, in metres, with their front toward +z."""
import json, os, struct, sys, urllib.request
import numpy as np
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree
import fast_simplification
from pygltflib import GLTF2

HERE = os.path.dirname(__file__)
PICK = json.load(open(os.path.join(HERE, 'real_models.json'), encoding='utf8'))
MAX_TRIS = 9000
UA = {'User-Agent': 'floor-plan-sketcher model packer'}

def fetch(url, to):
    if os.path.exists(to): return
    os.makedirs(os.path.dirname(to), exist_ok=True)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r, open(to, 'wb') as f: f.write(r.read())

def download(pid, folder):
    files = json.load(urllib.request.urlopen(urllib.request.Request(f'https://api.polyhaven.com/files/{pid}', headers=UA), timeout=60))
    g = files['gltf']['1k']['gltf']
    root = os.path.join(folder, pid)
    fetch(g['url'], os.path.join(root, os.path.basename(g['url'])))
    for rel, info in g.get('include', {}).items(): fetch(info['url'], os.path.join(root, rel))
    return os.path.join(root, os.path.basename(g['url']))

def node_matrix(n):
    if n.matrix: return np.array(n.matrix).reshape(4, 4).T
    m = np.eye(4)
    if n.scale: m = np.diag(list(n.scale) + [1]) @ m
    if n.rotation:
        x, y, z, w = n.rotation
        r = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
        m4 = np.eye(4); m4[:3, :3] = r; m = m4 @ m
    if n.translation:
        t = np.eye(4); t[:3, 3] = n.translation; m = t @ m
    return m

def accessor(g, i):
    a = g.accessors[i]; bv = g.bufferViews[a.bufferView]
    data = g.get_data_from_buffer_uri(g.buffers[bv.buffer].uri) if g.buffers[bv.buffer].uri else g.binary_blob()
    comps = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a.type]
    dt = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a.componentType]
    item = np.dtype(dt).itemsize
    size = item * comps
    stride = bv.byteStride or size
    base = (bv.byteOffset or 0) + (a.byteOffset or 0)
    raw = np.frombuffer(data, dtype=np.uint8)
    if stride == size:
        return np.frombuffer(raw[base: base + a.count * size].tobytes(), dtype=dt).reshape(a.count, comps)
    rows = np.lib.stride_tricks.as_strided(raw[base:], shape=(a.count, size), strides=(stride, 1))
    return np.frombuffer(np.ascontiguousarray(rows).tobytes(), dtype=dt).reshape(a.count, comps)

def srgb(v):
    v = np.clip(np.array(v, dtype=float), 0, 1)
    return np.where(v <= 0.0031308, v * 12.92, 1.055 * np.power(v, 1 / 2.4) - 0.055)  # glTF colour factors are linear

def load(path):
    g = GLTF2().load(path); folder = os.path.dirname(path)
    images = {}
    def tex(mi):
        m = g.materials[mi]; pbr = m.pbrMetallicRoughness
        factor = list(pbr.baseColorFactor) if pbr and pbr.baseColorFactor else [1, 1, 1, 1]
        t = pbr.baseColorTexture if pbr else None
        if t is None: return factor, None
        src = g.textures[t.index].source
        if src not in images:
            im = g.images[src]
            if im.uri is None:
                import io
                data = g.get_data_from_buffer_uri(im.uri) if False else bytes(g.binary_blob()[g.bufferViews[im.bufferView].byteOffset or 0:][:g.bufferViews[im.bufferView].byteLength])
                images[src] = np.asarray(Image.open(io.BytesIO(data)).convert('RGB'))
            elif im.uri.startswith('data:'):
                import io, base64
                images[src] = np.asarray(Image.open(io.BytesIO(base64.b64decode(im.uri.split(',', 1)[1]))).convert('RGB'))
            else:
                images[src] = np.asarray(Image.open(os.path.join(folder, im.uri)).convert('RGB'))
        return factor, images[src]
    P, F, C = [], [], []
    def walk(ni, parent):
        n = g.nodes[ni]; m = parent @ node_matrix(n)
        if n.mesh is not None:
            for prim in g.meshes[n.mesh].primitives:
                if prim.mode not in (None, 4): continue
                pos = accessor(g, prim.attributes.POSITION).astype(np.float64)
                pos = (np.c_[pos, np.ones(len(pos))] @ m.T)[:, :3]
                idx = accessor(g, prim.indices).reshape(-1, 3) if prim.indices is not None else np.arange(len(pos)).reshape(-1, 3)
                factor, image = tex(prim.material) if prim.material is not None else ([0.8, 0.8, 0.8, 1], None)
                if image is not None and prim.attributes.TEXCOORD_0 is not None:
                    uv = accessor(g, prim.attributes.TEXCOORD_0).astype(np.float64)
                    c = uv[idx].mean(axis=1)
                    h, w = image.shape[:2]
                    px = image[(np.mod(c[:, 1], 1) * (h - 1)).astype(int), (np.mod(c[:, 0], 1) * (w - 1)).astype(int)] / 255.0
                    rgb = px * srgb(factor[:3])
                else:
                    rgb = np.tile(srgb(factor[:3]), (len(idx), 1))
                base = sum(len(p) for p in P)
                P.append(pos); F.append(idx + base); C.append(rgb)
        for c in n.children or []: walk(c, m)
    for s in g.scenes[g.scene or 0].nodes: walk(s, np.eye(4))
    return np.vstack(P), np.vstack(F), np.vstack(C)

def thin(P, F, C):
    if len(F) <= MAX_TRIS: return P, F, C
    cent = P[F].mean(axis=1)
    p2, f2 = fast_simplification.simplify(P.astype(np.float32), F.astype(np.int32), target_reduction=1 - MAX_TRIS / len(F))
    c2 = P[F].mean(axis=1)
    _, nearest = cKDTree(cent).query(p2[f2].mean(axis=1))
    return p2.astype(np.float64), f2, C[nearest]

def pack(path, spec):
    P, F, C = thin(*load(path))
    turn = spec.get('turn', 0)
    P = P.copy()
    for _ in range(turn % 4): P[:, [0, 2]] = np.c_[-P[:, 2], P[:, 0]]
    lo, hi = P.min(axis=0), P.max(axis=0)
    P[:, 0] -= (lo[0] + hi[0]) / 2; P[:, 2] -= (lo[2] + hi[2]) / 2; P[:, 1] -= lo[1]
    k = spec.get('scale', 1.0)
    P *= k
    tris = P[F]
    mins, maxs = tris.reshape(-1, 3).min(axis=0), tris.reshape(-1, 3).max(axis=0)
    dims = np.maximum(0.01, maxs - mins)
    buf = bytearray(struct.pack('<Ifff', len(tris), *dims)) + struct.pack('<6f', *mins, *maxs)
    q = np.round((tris - mins) / dims * 65535 - 32768).astype('<i2')
    buf += q.tobytes()
    buf += np.clip(np.round(C * 255), 0, 255).astype(np.uint8).tobytes()
    return bytes(buf), dims, len(tris), tris, C, mins, maxs

def picture(tris, cols, mins, maxs, path, size=112):
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    k = (size - 8) / max(maxs[0] - mins[0], maxs[2] - mins[2])
    ox, oy = size / 2 - (mins[0] + maxs[0]) / 2 * k, size / 2 - (mins[2] + maxs[2]) / 2 * k
    for i in np.argsort(tris[:, :, 1].sum(axis=1)):
        shade = 0.82 + 0.18 * min(1, tris[i, :, 1].mean() / max(maxs[1], 0.01))
        d.polygon([(p[0] * k + ox, p[2] * k + oy) for p in tris[i]], fill=tuple(int(c * 255 * shade) for c in cols[i]) + (255,))
    im.save(path, optimize=True)

if __name__ == '__main__':
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    index = []
    for spec in PICK:
        if len(sys.argv) > 3 and spec['id'] not in sys.argv[3:]: continue
        try:
            gltf = download(spec['id'], src)
            data, dims, n, tris, cols, mins, maxs = pack(gltf, spec)
        except Exception as e:
            print('SKIP', spec['id'], repr(e)); continue
        picture(tris, cols, mins, maxs, os.path.join(out, spec['id'] + '.png'))
        open(os.path.join(out, spec['id'] + '.bin'), 'wb').write(data)
        index.append({'id': spec['id'], 'name': spec['name'], 'w': round(float(dims[0]), 3), 'd': round(float(dims[2]), 3), 'h': round(float(dims[1]), 3),
                      'triangles': n, 'bytes': len(data), 'words': spec.get('words', []), 'for': spec.get('for', [])})
        print(f"{spec['id']:30} {n:6} tris {len(data)//1024:5} KB  {dims[0]:.2f} x {dims[2]:.2f} x {dims[1]:.2f} m")
    json.dump(index, open(os.path.join(out, 'index.json'), 'w'), indent=1)
