"""Small solid-modelling kit for tools/build_meshes.py: boxes, cylinders, lathes, spheres, extrusions.
Everything is Y-up, x across, z front-to-back (front at +z), base on y = 0. Parts collect into a Mesh."""
import numpy as np

class Mesh:
    def __init__(self): self.t = []; self.c = []
    def add(self, tris, col):
        tris = np.asarray(tris, dtype=float).reshape(-1, 3, 3)
        self.t.append(tris); self.c.append(np.tile(np.asarray(col, dtype=float)[:3], (len(tris), 1)))
    def done(self): return np.vstack(self.t), np.vstack(self.c)

def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
W = {k: hexc(v) for k, v in dict(
    white='f2f2ee', porcelain='f6f7f6', cream='e9e1cf', grey='9a9da0', dark='34373a', black='1d1e20', steel='b9bec3', chrome='d4d8dc',
    wood='a8794d', oak='c29a66', walnut='6e4a30', pine='cfa86e', leaf='4f7f3a', leaf2='3d6b2e', lime='7fa84a', pine_g='2f5a3a',
    trunk='6b4d33', bark='5a4636', rock='8a8a84', red='b23a32', blue='3c6ea8', navy='283a5c', green='3f7d4e', yellow='e0b93c', orange='d98a2f',
    pink='d9a3a8', terracotta='b8643d', soil='4a3828', water='6db3c8', glass='bfdde6', fabric='b7ada0', denim='5a6f8c', leather='7a4b32',
    concrete='bdbcb6', brick='a3573f', paver='c7a98a', gravel='a8a29a', lawn='62934a', rubber='2a2b2d', gold='c9a24b', cork='c9a36a',
    felt='2f6a4c', tan='c8b08a', sand='dccfa6', asphalt='55575a').items()}

def shade(c, k): return tuple(min(1, max(0, x * k)) for x in c)

def _orient(tris, centre):
    """Flip triangles so their normal faces away from `centre` (for convex solids)."""
    n = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0])
    out = tris.mean(axis=1) - centre
    flip = (n * out).sum(axis=1) < 0
    tris = tris.copy(); tris[flip] = tris[flip][:, ::-1]
    return tris

def box(m, x, y, z, sx, sy, sz, col):
    """Box centred on x,z with its base at y."""
    hx, hz = sx / 2, sz / 2
    v = np.array([[x + a * hx, y + b * sy, z + c * hz] for a in (-1, 1) for b in (0, 1) for c in (-1, 1)])
    f = [(0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 4, 5), (0, 5, 1), (2, 3, 7), (2, 7, 6), (0, 2, 6), (0, 6, 4), (1, 5, 7), (1, 7, 3)]
    m.add(_orient(v[f], np.array([x, y + sy / 2, z])), col)

def rbox(m, x, y, z, sx, sy, sz, col, r=0.02, top=None):
    """Box with a chamfered top edge (a softened cushion, worktop or lid)."""
    r = min(r, sx / 3, sz / 3, sy / 2)
    box(m, x, y, z, sx, sy - r, sz, col)
    hx, hz = sx / 2, sz / 2
    y1, y2 = y + sy - r, y + sy
    ring = lambda yy, k: [(x - hx + k, yy, z - hz + k), (x + hx - k, yy, z - hz + k), (x + hx - k, yy, z + hz - k), (x - hx + k, yy, z + hz - k)]
    a, b = ring(y1, 0), ring(y2, r)
    tris = []
    for i in range(4):
        j = (i + 1) % 4
        tris += [(a[i], a[j], b[j]), (a[i], b[j], b[i])]
    tris += [(b[0], b[1], b[2]), (b[0], b[2], b[3])]
    m.add(_orient(np.array(tris), np.array([x, y + sy / 2, z])), top or col)

def lathe(m, x, z, prof, col, ax=1.0, az=1.0, seg=24, close=True):
    """Solid of revolution. prof = [(radius, height), ...] travelled so the outside is on the right-hand side
    (go up the outer wall, in across the rim, down the inside). ax/az stretch it into an ellipse."""
    prof = np.asarray(prof, dtype=float)
    tris = []
    for i in range(len(prof) - 1):
        (r0, h0), (r1, h1) = prof[i], prof[i + 1]
        if r0 == 0 and r1 == 0: continue
        tn = np.array([h1 - h0, -(r1 - r0)])  # outward normal in the (r, y) plane
        for s in range(seg):
            a0, a1 = 2 * np.pi * s / seg, 2 * np.pi * (s + 1) / seg
            P = lambda r, h, a: (x + r * np.cos(a) * ax, h, z + r * np.sin(a) * az)
            q = [P(r0, h0, a0), P(r0, h0, a1), P(r1, h1, a1), P(r1, h1, a0)]
            am = (a0 + a1) / 2
            want = np.array([tn[0] * np.cos(am) / max(ax, 1e-6), tn[1], tn[0] * np.sin(am) / max(az, 1e-6)])
            for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3])):
                t = np.array(t)
                if r0 == r1 == 0: continue
                n = np.cross(t[1] - t[0], t[2] - t[0])
                if np.linalg.norm(n) < 1e-12: continue
                if (n * want).sum() < 0: t = t[::-1]
                tris.append(t)
    if tris: m.add(np.array(tris), col)

def cyl(m, x, z, y0, y1, r, col, seg=20, rz=None):
    rz = r if rz is None else rz
    lathe(m, x, z, [(0, y0), (r, y0), (r, y1), (0, y1)], col, 1.0, rz / r if r else 1, seg)

def ball(m, x, y, z, rx, ry, rz, col, seg=14, rings=9):
    """Ellipsoid centred at x,y,z (y is the centre height)."""
    prof = [(rx * np.sin(np.pi * k / rings), y + ry * np.cos(np.pi * k / rings)) for k in range(rings + 1)]
    lathe(m, x, z, prof[::-1], col, 1.0, rz / rx if rx else 1, seg)

def cone(m, x, z, y0, y1, r0, r1, col, seg=20, rz=None):
    rz = r0 if rz is None else rz
    lathe(m, x, z, [(0, y0), (r0, y0), (r1, y1), (0, y1)], col, 1.0, rz / r0 if r0 else 1, seg)

def slab(m, pts, y0, y1, col):
    """Prism of a convex polygon outline given as (x, z) points."""
    pts = [(float(a), float(b)) for a, b in pts]; n = len(pts)
    cx, cz = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
    tris = []
    for i in range(n):
        j = (i + 1) % n
        a, b = pts[i], pts[j]
        tris += [((a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1])), ((a[0], y0, a[1]), (b[0], y1, b[1]), (a[0], y1, a[1])),
                 ((cx, y1, cz), (a[0], y1, a[1]), (b[0], y1, b[1])), ((cx, y0, cz), (b[0], y0, b[1]), (a[0], y0, a[1]))]
    m.add(_orient(np.array(tris), np.array([cx, (y0 + y1) / 2, cz])), col)

def tilted(m, fn, ax=0.0, about=(0, 0, 0)):
    """Run fn on a scratch mesh and tilt it about x around the point `about` before adding it."""
    s = Mesh(); fn(s); t, c = s.done()
    a = np.asarray(about, float); ca, sa = np.cos(ax), np.sin(ax)
    p = t - a
    y = p[..., 1] * ca - p[..., 2] * sa; z = p[..., 1] * sa + p[..., 2] * ca
    p[..., 1], p[..., 2] = y, z
    m.t.append(p + a); m.c.append(c)

def limb(m, x, z, y1, y0, r1, r0, col, seg=12, az=1.0):
    """A tapered tube from y1 (top, radius r1) down to y0 (radius r0), rounded at both ends."""
    p = [(0, y0 - r0 * 0.9), (r0 * 0.55, y0 - r0 * 0.7), (r0 * 0.9, y0 - r0 * 0.3), (r0, y0)]
    for k in range(1, 5): p.append((r0 + (r1 - r0) * k / 5, y0 + (y1 - y0) * k / 5))
    p += [(r1 * 0.9, y1 + r1 * 0.3), (r1 * 0.55, y1 + r1 * 0.7), (0, y1 + r1 * 0.95)]
    lathe(m, x, z, p, col, 1.0, az, seg)

def hang(m, fn, angle, py, pz=0.0):
    """Swing what `fn` builds forward about the x axis at height py (a limb from its joint)."""
    tilted(m, fn, angle, (0, py, pz))

def spin(m, fn, yaw, about=(0, 0)):
    """Turn what `fn` builds about the vertical axis through `about`."""
    s = Mesh(); fn(s); t, c = s.done()
    p = t.copy(); p[..., 0] -= about[0]; p[..., 2] -= about[1]
    ca, sa = np.cos(yaw), np.sin(yaw)
    x = p[..., 0] * ca + p[..., 2] * sa; z = -p[..., 0] * sa + p[..., 2] * ca
    p[..., 0], p[..., 2] = x + about[0], z + about[1]
    m.t.append(p); m.c.append(c)

def jitter(m, amount=0.04, seed=3):
    """Vary each triangle's brightness a little, so a plain colour reads as cloth, fur or skin and not a flat fill."""
    rng = np.random.default_rng(seed)
    m.c = [np.clip(c * (1 + rng.uniform(-amount, amount, (len(c), 1))), 0, 1) for c in m.c]

def tube(m, a, b, ra, rb, col, seg=10, az=1.0):
    """A tapered rounded tube between any two points (radius ra at a, rb at b)."""
    a = np.asarray(a, float); b = np.asarray(b, float); d = b - a; L = float(np.linalg.norm(d))
    if L < 1e-6: return
    y = d / L
    s = Mesh(); limb(s, 0, 0, L, 0, rb, ra, col, seg, az); t, c = s.done()
    up = np.array([0.0, 1.0, 0.0]); v = np.cross(up, y); cs = float(np.dot(up, y))
    if np.linalg.norm(v) < 1e-9: R = np.eye(3) if cs > 0 else np.diag([1.0, -1.0, -1.0])
    else:
        vx = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); R = np.eye(3) + vx + vx @ vx / (1 + cs)
    m.t.append(t @ R.T + a); m.c.append(c)
