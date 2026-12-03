"""Trees, shrubs and potted plants modelled from rounded solids. Appends to models/built (run after build_people_pets.py).
   python tools/build_plants.py"""
import os, sys, json
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from mesh_kit import *
import build_people_pets as B

rng = np.random.default_rng(11)
BARK = hexc('6b5139'); LEAF = hexc('4f7f3a'); LEAF2 = hexc('3d6b2e'); LEAF3 = hexc('6b9a45'); POT = hexc('b8643d'); SOIL = hexc('45331f')

def blob_cloud(m, cx, cy, cz, rx, ry, rz, n, col, spread=0.55, size=0.45, seed=1):
    """A canopy: hundreds of small overlapping leaf masses inside an ellipsoid, each its own shade, lighter on top."""
    r = np.random.default_rng(seed)
    for i in range(int(n * 6)):
        d = r.normal(size=3); d /= np.linalg.norm(d) + 1e-9; d *= r.uniform(0.35, 1.0) ** 0.45
        x, y, z = cx + d[0] * rx, cy + d[1] * ry, cz + d[2] * rz
        k = r.uniform(0.8, 1.2) * size * 0.42
        light = 0.72 + 0.34 * (d[1] * 0.5 + 0.5) + r.uniform(-0.09, 0.09)
        c = tuple(np.clip(np.array(col) * light, 0, 1))
        ball(m, x, y, z, max(rx, rz) * k * 0.6, ry * k * 0.5 + 0.02, max(rx, rz) * k * 0.6, c, seg=7, rings=4)

def branch(m, x0, y0, z0, x1, y1, z1, r0, r1, col=BARK):
    d = np.array([x1 - x0, y1 - y0, z1 - z0]); L = np.linalg.norm(d)
    tilt = np.arccos(d[1] / L); yaw = np.arctan2(d[0], d[2]) if (d[0] or d[2]) else 0
    def draw(s): limb(s, 0, 0, L, 0, r0, r1, col, seg=8)
    s = Mesh(); draw(s); t, c = s.done(); p = t.copy()
    # tilt about x (toward +z), then turn about y, then move
    ca, sa = np.cos(-tilt), np.sin(-tilt)
    y = p[..., 1] * ca - p[..., 2] * sa; z = p[..., 1] * sa + p[..., 2] * ca; p[..., 1], p[..., 2] = y, z
    cy, sy = np.cos(yaw), np.sin(yaw)
    x = p[..., 0] * cy + p[..., 2] * sy; z = -p[..., 0] * sy + p[..., 2] * cy; p[..., 0], p[..., 2] = x, z
    p += [x0, y0, z0]; m.t.append(p); m.c.append(c)

def tree(h, r, trunk_h, canopy_n=26, col=LEAF, flower=None, drop=0.0, seed=1):
    m = Mesh(); tr = h * 0.05 + 0.04
    limb(m, 0, 0, trunk_h * 1.05, 0.0, tr * 0.8, tr * 1.25, BARK, seg=10)
    ch = h - trunk_h
    rng2 = np.random.default_rng(seed)
    for i in range(5):  # limbs up into the crown
        a = i / 5 * 2 * np.pi + rng2.uniform(-0.3, 0.3)
        branch(m, 0, trunk_h * 0.8, 0, np.cos(a) * r * 0.45, trunk_h + ch * 0.5, np.sin(a) * r * 0.45, tr * 0.4, tr * 0.18)
    blob_cloud(m, 0, trunk_h + ch * 0.5, 0, r, ch * 0.5, r, canopy_n, col, seed=seed)
    if flower:
        for i in range(34):
            a = rng2.uniform(0, 2 * np.pi); u = rng2.uniform(0.3, 1.0); v = rng2.uniform(0, 1)
            ball(m, np.cos(a) * r * u * 0.9, trunk_h + ch * (0.15 + 0.75 * v), np.sin(a) * r * u * 0.9, 0.07, 0.06, 0.07, hexc(flower), seg=6, rings=4)
    if drop:
        for i in range(24):
            a = rng2.uniform(0, 2 * np.pi); x = np.cos(a) * r * 0.85; z = np.sin(a) * r * 0.85
            limb(m, x, z, trunk_h + ch * 0.3, trunk_h - drop, 0.05, 0.03, shade(col, 0.85), seg=6)
    jitter(m, 0.03); return m

def pine(h, r):
    m = Mesh(); limb(m, 0, 0, h * 0.95, 0, 0.035, 0.09, BARK, seg=8)
    rr = np.random.default_rng(8); g = hexc('2f5a3a')
    tiers = 10
    for i in range(tiers):
        y = h * 0.16 + i * h * 0.075; rad = r * (1.0 - i / (tiers + 1)) * 0.95
        for j in range(8):
            a = (j / 8 + 0.04 * i) * 2 * np.pi + rr.uniform(-0.1, 0.1)
            branch(m, 0, y, 0, np.cos(a) * rad, y - 0.22 * rad * 1.6, np.sin(a) * rad, 0.016, 0.006)
            col = tuple(np.clip(np.array(g) * rr.uniform(0.8, 1.15) * (0.85 + 0.03 * i), 0, 1))
            spin(m, lambda s, rad=rad, y=y, col=col: ball(s, 0, y - 0.2 * rad, rad * 0.55, rad * 0.16, 0.04 + rad * 0.04, rad * 0.5, col, seg=6, rings=4), a)
    ball(m, 0, h * 0.99, 0, 0.05, 0.14, 0.05, hexc('2f5a3a'), seg=6, rings=5)
    jitter(m, 0.03); return m

def palm(h, r):
    m = Mesh(); trunk = hexc('8a7355')
    for i in range(7):
        y0 = h * 0.8 * i / 7
        limb(m, 0.06 * np.sin(i * 0.5), 0, y0 + h * 0.8 / 7 + 0.02, y0, 0.09 - i * 0.006, 0.1 - i * 0.006, trunk, seg=10)
    top = h * 0.82
    for i in range(9):
        a = i / 9 * 2 * np.pi
        branch(m, 0, top, 0, np.cos(a) * r * 0.95, top - h * 0.12 + 0.05 * (i % 2), np.sin(a) * r * 0.95, 0.04, 0.012, hexc('4c7a36'))
        ball(m, np.cos(a) * r * 0.6, top - h * 0.03, np.sin(a) * r * 0.6, r * 0.32, 0.04, r * 0.12, LEAF2, seg=8, rings=4) if False else None
    for i in range(9):
        a = i / 9 * 2 * np.pi
        spin(m, lambda s, a=a: ball(s, 0, top - h * 0.06, r * 0.55, r * 0.14, 0.03, r * 0.42, LEAF2, seg=8, rings=5), a, (0, 0))
    ball(m, 0, top + 0.02, 0, 0.1, 0.09, 0.1, hexc('6b8a3a'))
    jitter(m, 0.03); return m

def bare(h, r):
    m = Mesh(); tr = 0.09
    limb(m, 0, 0, h * 0.45, 0, tr * 0.7, tr * 1.2, BARK, seg=10)
    rr = np.random.default_rng(5)
    for i in range(7):
        a = i / 7 * 2 * np.pi + rr.uniform(-0.3, 0.3); y = h * rr.uniform(0.32, 0.55)
        tx, ty, tz = np.cos(a) * r * 0.6, h * rr.uniform(0.78, 0.98), np.sin(a) * r * 0.6
        branch(m, 0, y, 0, tx, ty, tz, 0.045, 0.012)
        for j in range(3):
            b = a + (j - 1) * 0.7
            branch(m, tx * 0.6, y + (ty - y) * 0.6, tz * 0.6, tx * 0.6 + np.cos(b) * r * 0.35, ty + h * 0.05, tz * 0.6 + np.sin(b) * r * 0.35, 0.018, 0.006)
    jitter(m, 0.03); return m

def shrub(h, r, col=LEAF, flower=None, n=14, ball_shape=False, seed=3):
    m = Mesh()
    if ball_shape:
        ball(m, 0, h * 0.5, 0, r, h * 0.5, r, col, seg=18, rings=12); limb(m, 0, 0, h * 0.2, 0, 0.02, 0.025, BARK)
    else:
        blob_cloud(m, 0, h * 0.5, 0, r, h * 0.55, r, n, col, spread=0.6, size=0.5, seed=seed)
    if flower:
        rr = np.random.default_rng(seed)
        for i in range(24):
            a = rr.uniform(0, 2 * np.pi); u = rr.uniform(0.2, 0.95); y = h * rr.uniform(0.3, 0.9)
            ball(m, np.cos(a) * r * u, y, np.sin(a) * r * u, 0.045, 0.04, 0.045, hexc(flower), seg=6, rings=4)
    jitter(m, 0.04); return m

def hedge(w, d, h):
    m = Mesh(); n = max(2, int(w / 0.35))
    for i in range(n):
        x = -w / 2 + (i + 0.5) * w / n
        ball(m, x, h * 0.5, 0, w / n * 0.85, h * 0.52, d * 0.62, shade(LEAF2, 0.9 + 0.08 * ((i * 7) % 3) / 2), seg=10, rings=7)
    jitter(m, 0.05); return m

def tuft(h, r, n, col, width=0.03, bend=0.5):
    m = Mesh(); rr = np.random.default_rng(9)
    for i in range(n):
        a = rr.uniform(0, 2 * np.pi); u = rr.uniform(0.0, 0.5)
        x, z = np.cos(a) * r * u, np.sin(a) * r * u; hh = h * rr.uniform(0.7, 1.0)
        branch(m, x, 0, z, x + np.cos(a) * r * bend * rr.uniform(0.4, 1), hh, z + np.sin(a) * r * bend * rr.uniform(0.4, 1), width, 0.004, shade(col, rr.uniform(0.8, 1.15)))
    return m

def fern():
    m = tuft(0.55, 0.32, 14, LEAF3, 0.012, 1.0)
    for i in range(14):
        a = i / 14 * 2 * np.pi; ball(m, np.cos(a) * 0.14, 0.2, np.sin(a) * 0.14, 0.12, 0.012, 0.03, shade(LEAF3, 0.9), seg=8, rings=4) if False else None
    return m

def pot(m, r, h, col=POT):
    lathe(m, 0, 0, [(0, 0), (r * 0.7, 0), (r, h), (r * 1.05, h * 1.02), (r * 0.92, h * 1.02), (r * 0.92, h * 0.92), (0, h * 0.92)], col, 1, 1, 18)
    cyl(m, 0, 0, h * 0.9, h * 0.94, r * 0.9, SOIL, 18)

def potted(kind):
    m = Mesh(); pot(m, 0.2, 0.3)
    if kind == 'olive':
        limb(m, 0, 0, 0.9, 0.3, 0.035, 0.05, BARK, seg=8)
        blob_cloud(m, 0, 1.15, 0, 0.42, 0.45, 0.42, 16, hexc('7d8f5a'), seed=2)
    elif kind == 'palm':
        for i in range(8):
            a = i / 8 * 2 * np.pi
            branch(m, 0, 0.35, 0, np.cos(a) * 0.4, 0.9 + 0.1 * (i % 2), np.sin(a) * 0.4, 0.015, 0.006, hexc('4c7a36'))
            spin(m, lambda s, a=a: ball(s, 0, 0.9, 0.38, 0.07, 0.02, 0.2, LEAF2, seg=8, rings=5), a)
        limb(m, 0, 0, 0.9, 0.3, 0.035, 0.05, hexc('8a7355'), seg=8)
    elif kind == 'trailing':
        for i in range(10):
            a = i / 10 * 2 * np.pi
            limb(m, np.cos(a) * 0.1, np.sin(a) * 0.1, 0.34, -0.25 + 0.05 * (i % 3), 0.012, 0.008, LEAF3, seg=6)
            for j in range(4): ball(m, np.cos(a) * 0.14, np.sin(a) * 0.14, 0.2 - j * 0.12, 0.04, 0.012, 0.03, LEAF3, seg=6, rings=4) if False else None
        blob_cloud(m, 0, 0.45, 0, 0.3, 0.15, 0.3, 10, LEAF3, seed=4)
    elif kind == 'snake':
        for i in range(9):
            a = i / 9 * 2 * np.pi; r0 = 0.05 + 0.06 * (i % 3)
            branch(m, np.cos(a) * r0, 0.3, np.sin(a) * r0, np.cos(a) * r0 * 1.3, 0.8 - 0.08 * (i % 3), np.sin(a) * r0 * 1.3, 0.04, 0.01, shade(hexc('3f6b3a'), 0.85 + 0.06 * (i % 3)))
    jitter(m, 0.04); return m

def bamboo():
    m = Mesh(); rr = np.random.default_rng(6)
    for i in range(9):
        a = rr.uniform(0, 2 * np.pi); u = rr.uniform(0.1, 0.9) * 0.22; h = rr.uniform(2.6, 3.6)
        x, z = np.cos(a) * u, np.sin(a) * u
        limb(m, x, z, h, 0, 0.02, 0.025, hexc('9db25a'), seg=8)
        for k in range(1, 6): ball(m, x, k * h / 6, z, 0.03, 0.012, 0.03, hexc('7d9244'), seg=8, rings=4)
        blob_cloud(m, x, h * 0.95, z, 0.28, 0.35, 0.28, 3, LEAF3, seed=i)
    return m

def herb_box(w, d):
    m = Mesh(); box(m, 0, 0, 0, w, 0.2, d, hexc('9a6a40')); box(m, 0, 0.19, 0, w - 0.04, 0.03, d - 0.04, SOIL)
    for i in range(5):
        blob_cloud(m, -w / 2 + (i + 0.5) * w / 5, 0.32, 0, w / 8, 0.1, d / 3, 3, shade(LEAF3, 0.8 + 0.08 * i), seed=i)
    return m

def rock(w, d, h):
    m = Mesh(); rr = np.random.default_rng(4)
    ball(m, 0, h * 0.45, 0, w * 0.5, h * 0.5, d * 0.5, hexc('8a8a84'), seg=9, rings=6)
    for i in range(3): ball(m, rr.uniform(-0.25, 0.25) * w, h * rr.uniform(0.2, 0.4), rr.uniform(-0.25, 0.25) * d, w * 0.28, h * 0.3, d * 0.28, shade(hexc('8a8a84'), rr.uniform(0.85, 1.1)), seg=8, rings=5)
    jitter(m, 0.08); return m

def grove():
    m = Mesh()
    for (x, z, hh, rr_, s) in [(-1.6, -1.1, 3.4, 1.3, 1), (1.4, -0.9, 3.8, 1.4, 2), (0.0, 1.0, 3.2, 1.2, 3), (-1.5, 1.3, 2.8, 1.0, 4)]:
        t = tree(hh, rr_, hh * 0.35, 18, seed=s); P, C = t.done(); m.t.append(P + [x, 0, z]); m.c.append(C)
    return m

def register():
    S = B.spec
    S('tree', 'Tree', tree(5.2, 1.4, 1.8, 28, LEAF, seed=1), ['Tree'], ['tree'])
    S('tree_small', 'Small tree', tree(3.0, 0.7, 1.0, 16, LEAF3, seed=2), ['Small tree'], ['small tree'])
    S('tree_pine', 'Pine tree', pine(5.5, 1.1), ['Pine tree'], ['pine', 'fir'])
    S('tree_palm', 'Palm tree', palm(5.0, 1.15), ['Palm tree'], ['palm'])
    S('tree_leafy', 'Leafy tree', tree(6.5, 1.75, 2.0, 34, LEAF2, seed=3), ['Leafy tree'], ['leafy tree', 'oak'])
    S('tree_flower', 'Flowering tree', tree(4.6, 1.45, 1.5, 26, LEAF, flower='e8a8c0', seed=4), ['Flowering tree'], ['flowering tree', 'blossom'])
    S('tree_fruit', 'Fruit tree', tree(4.0, 1.4, 1.2, 24, LEAF, flower='c9402e', seed=5), ['Fruit tree'], ['fruit tree', 'apple'])
    S('tree_willow', 'Willow tree', tree(6.0, 1.9, 2.0, 22, hexc('7fa04a'), drop=1.6, seed=6), ['Willow tree'], ['willow'])
    S('tree_bare', 'Bare tree', bare(5.0, 1.4), ['Bare tree'], ['bare tree', 'winter'])
    S('shrub', 'Shrub', shrub(0.8, 0.45), ['Shrub'], ['shrub', 'bush'])
    S('shrub_flower', 'Flowering shrub', shrub(0.9, 0.5, flower='e07aa0'), ['Flowering shrub'], ['flowering shrub'])
    S('boxwood', 'Boxwood ball', shrub(0.6, 0.3, col=hexc('3b6b34'), ball_shape=True), ['Boxwood ball'], ['boxwood', 'topiary'])
    S('hedge', 'Hedge', hedge(2.4, 0.6, 1.2), ['Hedge'], ['hedge'])
    S('fern', 'Fern', fern(), ['Fern'], ['fern'])
    S('snake_plant', 'Snake plant', potted('snake'), ['Snake plant'], ['snake plant'])
    S('bamboo', 'Bamboo', bamboo(), ['Bamboo'], ['bamboo'])
    S('olive_pot', 'Olive tree in a pot', potted('olive'), ['Olive tree in a pot'], ['olive'])
    S('palm_pot', 'Potted palm', potted('palm'), ['Potted palm'], ['potted palm'])
    S('trailing', 'Trailing plant', potted('trailing'), ['Trailing plant'], ['trailing plant', 'pothos'])
    S('herb_box', 'Herb box', herb_box(0.9, 0.25), ['Herb box'], ['herbs'])
    S('grass', 'Ornamental grass', tuft(0.9, 0.45, 40, hexc('a8b45a'), 0.014, 1.0), ['Ornamental grass'], ['grass'])
    S('rock', 'Rock', rock(0.9, 0.7, 0.55), ['Rock'], ['rock', 'boulder'])
    S('grove', 'Group of trees', grove(), ['Group of trees'], ['trees', 'grove'])

if __name__ == '__main__':
    B.register(); register()
    B.FIT.update({})
    index = B.write(B.OUT)
    json.dump(index, open(os.path.join(B.OUT, 'index.json'), 'w', encoding='utf8'), indent=1)
