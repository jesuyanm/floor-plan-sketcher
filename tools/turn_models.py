"""Turns packed models about the vertical axis so that their front faces +z.
usage: python tools/turn_models.py models/crowd crowd_01:-90 seated_07:180 ...
Each argument is id:theta, where theta is the direction the model faces now, in degrees from +z toward +x
(so a model facing -x is -90, one facing away from the viewer is 180). Rewrites <id>.bin and <id>.png
and the sizes in index.json. Applying it twice turns twice, so run it once per correction."""
import sys, os, json, struct
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import pack_real as PR

folder = sys.argv[1]
index_path = os.path.join(folder, 'index.json')
index = json.load(open(index_path))
for arg in sys.argv[2:]:
    pid, deg = arg.split(':'); t = np.radians(float(deg)); c, s = np.cos(t), np.sin(t)
    path = os.path.join(folder, pid + '.bin'); b = open(path, 'rb').read()
    n, w, h, d = struct.unpack('<Ifff', b[:16]); mins = np.frombuffer(b[16:28], '<f4').astype(float); maxs = np.frombuffer(b[28:40], '<f4').astype(float)
    o = 40; q = np.frombuffer(b[o:o + n * 18], '<i2').astype(float).reshape(-1, 3, 3); o += n * 18
    col = np.frombuffer(b[o:o + n * 3], np.uint8).reshape(-1, 3) / 255.0
    P = (q + 32768) / 65535 * (maxs - mins) + mins
    x, z = P[:, :, 0].copy(), P[:, :, 2].copy()
    P[:, :, 0] = x * c - z * s; P[:, :, 2] = x * s + z * c
    lo, hi = P.reshape(-1, 3).min(0), P.reshape(-1, 3).max(0)
    P[:, :, 0] -= (lo[0] + hi[0]) / 2; P[:, :, 2] -= (lo[2] + hi[2]) / 2
    mins, maxs = P.reshape(-1, 3).min(0), P.reshape(-1, 3).max(0); dims = np.maximum(0.01, maxs - mins)
    buf = bytearray(struct.pack('<Ifff', n, *dims)) + struct.pack('<6f', *mins, *maxs)
    buf += np.round((P - mins) / dims * 65535 - 32768).astype('<i2').tobytes()
    buf += np.clip(np.round(col * 255), 0, 255).astype(np.uint8).tobytes()
    open(path, 'wb').write(bytes(buf))
    PR.picture(P, col, mins, maxs, os.path.join(folder, pid + '.png'))
    for e in index:
        if e['id'] == pid: e['w'], e['d'], e['h'] = round(float(dims[0]), 3), round(float(dims[2]), 3), round(float(dims[1]), 3)
    print(pid, 'turned', -float(deg), '->', '%.2f x %.2f' % (dims[0], dims[2]))
json.dump(index, open(index_path, 'w'), indent=1)
