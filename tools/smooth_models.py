"""Repairs packed models in place:
  - one copy of each face (SketchUp writes front and back; the back is a default blue-grey that flickers through)
  - texture grain blended away: each triangle was given one dot of its picture, so cloth and wood came out as a mosaic.
    A triangle takes the average of its neighbours of nearly the same colour, so real colour boundaries stay sharp
  - grid-snapped models (the blocky ones) have their stair-steps smoothed out without shrinking them
usage: python tools/smooth_models.py <folder of .bin files> [--out <folder>] [id ...]     (no ids: every model in it)"""
import os, sys, json, struct
import numpy as np
from scipy import sparse
sys.path.insert(0, os.path.dirname(__file__))
import pack_real as PR
from pack_crowd import one_sided

REGULAR = {"rm_wall_art_black_wood"}   # these really are made of a regular grid

def read(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[:4])[0]
    mins = np.frombuffer(b[16:28], '<f4').astype(float); maxs = np.frombuffer(b[28:40], '<f4').astype(float)
    dims = np.array(struct.unpack('<fff', b[4:16]), float)
    q = np.frombuffer(b[40:40 + n * 18], '<i2').astype(np.int64).reshape(-1, 3, 3)
    P = (q + 32768) / 65535 * dims + mins
    C = np.frombuffer(b[40 + n * 18:40 + n * 21], np.uint8).reshape(-1, 3) / 255.0
    return q, P, C, mins, maxs, dims

def write(path, tris, C):
    mins, maxs = tris.reshape(-1, 3).min(0), tris.reshape(-1, 3).max(0); dims = np.maximum(0.01, maxs - mins)
    buf = bytearray(struct.pack('<Ifff', len(tris), *dims)) + struct.pack('<6f', *mins, *maxs)
    buf += np.round((tris - mins) / dims * 65535 - 32768).astype('<i2').tobytes()
    buf += np.clip(np.round(C * 255), 0, 255).astype(np.uint8).tobytes()
    open(path, 'wb').write(bytes(buf))
    return mins, maxs

def blocky(q, dims):
    """Corners falling on evenly spaced coordinates along the longest side: thinned by snapping to a grid."""
    if len(q) < 3000: return False
    V = np.unique(q.reshape(-1, 3), axis=0); u = np.unique(V[:, int(np.argmax(dims))]).astype(float)
    gaps = np.diff(u)
    if not (gaps > 8).any() or len(V) <= 4 * len(u): return False
    g = np.median(gaps[gaps > 8])
    for s in np.linspace(g * 0.9, g * 1.1, 201):
        r = ((u - u[0]) / s) % 1
        if np.mean(np.minimum(r, 1 - r) < 0.06) > 0.9: return True
    return False

def blend(faces, C, nv, rounds=3, spread=0.13):
    """Edge-keeping blur of the face colours over faces that share a corner."""
    nf = len(faces)
    inc = sparse.csr_matrix((np.ones(nf * 3), (np.repeat(np.arange(nf), 3), faces.reshape(-1))), shape=(nf, nv))
    near = (inc @ inc.T).tocoo(); i, j = near.row, near.col
    for _ in range(rounds):
        w = np.exp(-((C[i] - C[j]) ** 2).sum(1) / (2 * spread ** 2))
        total = np.bincount(i, w, nf)
        C = np.stack([np.bincount(i, w * C[j, k], nf) / total for k in range(3)], 1)
    return C

def relax(V, faces, rounds=12, pull=0.55, push=-0.58):
    """Taubin smoothing: a step toward the neighbours, then a slightly bigger step back, so the shape keeps its size."""
    e = np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    A = sparse.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(V), len(V))); A.data[:] = 1
    deg = np.maximum(1, np.asarray(A.sum(1)).ravel())[:, None]
    floor = V[:, 1] <= V[:, 1].min() + 1e-4
    for k in range(rounds * 2):
        V = V + (pull if k % 2 == 0 else push) * ((A @ V) / deg - V)
        V[floor, 1] = V[floor, 1].clip(0)       # nothing sinks through the floor
    return V

def repair(path, out):
    q, P, C, mins, maxs, dims = read(path)
    steps = blocky(q, dims) and os.path.basename(path)[:-4] not in REGULAR
    P2, C2 = one_sided(P, C)
    _, first, inv = np.unique(np.round(P2.reshape(-1, 3) / 1e-4).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    V = P2.reshape(-1, 3)[first]; F = inv.reshape(-1, 3)
    C2 = blend(F, C2, len(V))
    if steps:
        size = V.max(0) - V.min(0); low = V.min(0)
        V = relax(V, F)
        V = (V - V.min(0)) / np.maximum(1e-9, V.max(0) - V.min(0)) * size + low      # exactly the size it was
    tris = V[F]
    lo, hi = write(out, tris, C2)
    PR.picture(tris, C2, lo, hi, out[:-4] + '.png')
    return steps, len(P), len(tris)

if __name__ == '__main__':
    args = sys.argv[1:]
    folder = args.pop(0)
    dest = folder
    if '--out' in args:
        k = args.index('--out'); dest = args[k + 1]; del args[k:k + 2]
        os.makedirs(dest, exist_ok=True)
    ids = args or sorted(f[:-4] for f in os.listdir(folder) if f.endswith('.bin'))
    done = {}
    for pid in ids:
        done[pid] = repair(os.path.join(folder, pid + '.bin'), os.path.join(dest, pid + '.bin'))
    print(len(done), 'models,', sum(1 for d in done.values() if d[0]), 'were blocky,', sum(d[1] - d[2] for d in done.values()), 'duplicate triangles removed')
    index_path = os.path.join(folder, 'index.json')
    if dest == folder and os.path.exists(index_path):
        index = json.load(open(index_path, encoding='utf8'))
        for e in index:
            if e['id'] in done:
                e['triangles'] = done[e['id']][2]; e['bytes'] = os.path.getsize(os.path.join(folder, e['id'] + '.bin'))
        json.dump(index, open(index_path, 'w', encoding='utf8'), indent=1)
