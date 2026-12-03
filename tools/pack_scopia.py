"""Packs the Scopia models (Creative Commons Attribution) that ship with the app.

Run:  python tools/pack_scopia.py <folder with one unzipped folder per model> models/scopia
Each model folder holds the .obj, .mtl and any textures from the zip sweethome3d.com offers.
Textures are not shipped: each material takes the average colour of its texture instead.
Output per model: <id>.bin  = u32 triangles, f32 width/height/depth (metres), then
  int16 x9 per triangle (each axis spread over its own range) and u8 x3 per triangle (colour),
and index.json listing them. Models stand on the floor, centred, in metres, with their front toward +z."""
import json, os, struct, sys
from PIL import Image, ImageDraw

PICK = json.load(open(os.path.join(os.path.dirname(__file__), 'scopia_models.json'), encoding='utf8'))

def mtl_colours(folder, mtl_path):
    out, name, kd, tex = {}, None, [1, 1, 1], None
    def flush():
        if name is None: return
        c = list(kd)
        if tex:
            p = os.path.join(folder, tex.replace(chr(92), '/'))
            if not os.path.exists(p):
                found = [f for f in os.listdir(folder) if f.lower() == os.path.basename(p).lower()]
                p = os.path.join(folder, found[0]) if found else None
            if p:
                try:
                    im = Image.open(p).convert('RGB').resize((1, 1), Image.BILINEAR)
                    avg = [v / 255 for v in im.getpixel((0, 0))]
                    c = [avg[i] * (kd[i] if max(kd) > 0.05 else 1) for i in range(3)]
                except Exception:
                    pass
        out[name] = [round(max(0, min(1, v)) * 255) for v in c]
    for raw in open(mtl_path, encoding='latin1'):
        t = raw.strip().split()
        if not t: continue
        if t[0] == 'newmtl': flush(); name, kd, tex = ' '.join(t[1:]), [1, 1, 1], None
        elif t[0] == 'Kd' and len(t) >= 4: kd = [float(t[1]), float(t[2]), float(t[3])]
        elif t[0] == 'map_Kd' and len(t) >= 2: tex = ' '.join(t[1:])
    flush()
    return out

def read(folder):
    obj = [f for f in os.listdir(folder) if f.lower().endswith('.obj')][0]
    mtls = [f for f in os.listdir(folder) if f.lower().endswith('.mtl')]
    cols = {}
    for m in mtls: cols.update(mtl_colours(folder, os.path.join(folder, m)))
    verts, tris, cur = [], [], (204, 204, 204)
    for raw in open(os.path.join(folder, obj), encoding='latin1'):
        t = raw.split()
        if not t: continue
        if t[0] == 'v': verts.append((float(t[1]), float(t[2]), float(t[3])))
        elif t[0] == 'usemtl': cur = tuple(cols.get(' '.join(t[1:]), (204, 204, 204)))
        elif t[0] == 'f':
            idx = []
            for part in t[1:]:
                i = int(part.split('/')[0]); idx.append(i - 1 if i > 0 else len(verts) + i)
            for k in range(1, len(idx) - 1): tris.append((verts[idx[0]], verts[idx[k]], verts[idx[k + 1]], cur))
    return tris

def pack(folder, spec):
    tris = read(folder)
    xs = [v[0] for t in tris for v in t[:3]]; ys = [v[1] for t in tris for v in t[:3]]; zs = [v[2] for t in tris for v in t[:3]]
    extent = max(max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs))
    unit = 0.01 if extent > 30 else 1
    turn = spec.get('turn', 0)  # quarter turns about the vertical, for a model that does not face +z
    cx, cz, y0 = (max(xs) + min(xs)) / 2, (max(zs) + min(zs)) / 2, min(ys)
    def fix(v):
        x, y, z = (v[0] - cx) * unit, (v[1] - y0) * unit, (v[2] - cz) * unit
        for _ in range(turn % 4): x, z = -z, x
        return (x, y, z)
    pts = [[fix(v) for v in t[:3]] for t in tris]
    fit = spec.get('fit')  # {'w': 0.6} scales the whole model evenly until that side is that long
    if fit:
        side = {'w': 0, 'h': 1, 'd': 2}[next(iter(fit))]
        now = max(p[side] for tri in pts for p in tri) - min(p[side] for tri in pts for p in tri)
        k = next(iter(fit.values())) / now
        pts = [[(p[0] * k, p[1] * k, p[2] * k) for p in tri] for tri in pts]
    mins = [min(p[a] for tri in pts for p in tri) for a in range(3)]
    maxs = [max(p[a] for tri in pts for p in tri) for a in range(3)]
    dims = [max(0.01, maxs[a] - mins[a]) for a in range(3)]
    buf = bytearray(struct.pack('<Ifff', len(pts), *dims))
    buf += struct.pack('<6f', *mins, *maxs)
    q = bytearray()
    for tri in pts:
        for p in tri:
            for a in range(3):
                q += struct.pack('<h', round((p[a] - mins[a]) / dims[a] * 65535 - 32768))
    buf += q
    for t in tris: buf += bytes(t[3])
    return bytes(buf), dims, len(pts), pts, [t[3] for t in tris], mins, maxs

def picture(pts, cols, mins, maxs, path, size=112):
    '''The model seen from above, highest parts last, for the library button.'''
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    w, dd = maxs[0] - mins[0], maxs[2] - mins[2]
    k = (size - 8) / max(w, dd)
    ox, oy = size / 2 - (mins[0] + maxs[0]) / 2 * k, size / 2 - (mins[2] + maxs[2]) / 2 * k
    order = sorted(range(len(pts)), key=lambda i: sum(p[1] for p in pts[i]))
    for i in order:
        poly = [(p[0] * k + ox, p[2] * k + oy) for p in pts[i]]
        shade = 0.82 + 0.18 * min(1, sum(p[1] for p in pts[i]) / 3 / max(maxs[1], 0.01))
        d.polygon(poly, fill=tuple(int(c * shade) for c in cols[i]) + (255,))
    im.save(path, optimize=True)

if __name__ == '__main__':
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    index = []
    for spec in PICK:
        data, dims, n, pts, cols, mins, maxs = pack(os.path.join(src, spec['file']), spec)
        picture(pts, cols, mins, maxs, os.path.join(out, spec['id'] + '.png'))
        open(os.path.join(out, spec['id'] + '.bin'), 'wb').write(data)
        index.append({'id': spec['id'], 'name': spec['name'], 'w': round(dims[0], 3), 'd': round(dims[2], 3), 'h': round(dims[1], 3), 'triangles': n,
                      'bytes': len(data), 'words': spec.get('words', [])})
        print(f"{spec['id']:26} {n:6} tris {len(data)//1024:5} KB  {dims[0]:.2f} x {dims[2]:.2f} x {dims[1]:.2f} m")
    json.dump(index, open(os.path.join(out, 'index.json'), 'w'), indent=1)
