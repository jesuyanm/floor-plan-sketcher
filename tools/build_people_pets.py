"""People and animals for the library, modelled from smooth rounded solids (tools/mesh_kit.py).
Faces +z. Writes models/built/*.bin, a picture for each, and index.json.   python tools/build_people_pets.py"""
import os, sys, json, struct
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from mesh_kit import *
import pack_real as PR

OUT = os.path.join(os.path.dirname(__file__), '..', 'models', 'built')
SKINS = {'a': hexc('e9b992'), 'b': hexc('c68b63'), 'c': hexc('8d5a3c'), 'd': hexc('f3d0b0'), 'e': hexc('5f3a26'), 'f': hexc('e6c08c'), 'g': hexc('b98458')}
# a, d: lighter; f: East Asian; g: South Asian / Latin; b, c: brown; e: deep brown

def person(h=1.78, top='tee', shirt='3c6ea8', inner='f1efe8', pants='39404f', skin='a', hair='3b2a20', style='short', sex='m', pose='stand',
           bottom='pants', width=1.0, baby=False, bag=None, glasses=False, shoe='1e1f22'):
    """A person drawn in clear flat shapes: head with eyes and nose, hair style, collar, sleeves, belt, trousers or skirt, shoes."""
    m = Mesh(); k = h / 1.75
    sk = SKINS[skin]; sh = hexc(shirt); inn = hexc(inner); pa = hexc(pants); hr = hexc(hair); shc = hexc(shoe); sole = hexc('e8e4da')
    dark = hexc('1a1412'); lip = shade(sk, 0.72)
    head_r = 0.098 * (1.5 if baby else 1.0 + (0.15 if k < 0.75 else 0)); hipY = 0.92 * k
    bw = width * (0.93 if sex == 'f' else 1.0)
    walk = 0.35 if pose == 'walk' else 0.0
    def S(v): return v * k
    long_sleeve = top in ('jacket', 'hoodie', 'shirt')
    skirt = bottom in ('skirt', 'dress')
    shorts = bottom == 'shorts'
    def shoe_at(x, y, z):
        ball(m, x, y + S(0.03), z + S(0.06), S(0.05), S(0.035), S(0.105), shc)
        box(m, x, y, z + S(0.06), S(0.095), S(0.012), S(0.2), sole)
    # legs
    for side in (-1, 1):
        x = side * S(0.1); a = walk * side * -1
        if pose == 'sit':
            hang(m, lambda s_: limb(s_, x, 0, hipY, hipY - S(0.44), S(0.078), S(0.062), pa if not skirt else sk), -1.5, hipY, 0)
            limb(m, x, S(0.43), S(0.5), S(0.06), S(0.064), S(0.045), pa if not (skirt or shorts) else sk)
            shoe_at(x, 0, S(0.43))
        else:
            up = pa if not skirt else sk
            hang(m, lambda s_: limb(s_, x, 0, hipY, hipY - S(0.44), S(0.078), S(0.062), up), a, hipY)
            ky = hipY - S(0.44) * np.cos(a); kz = -S(0.44) * np.sin(a)
            lo = pa if not (skirt or shorts) else sk
            hang(m, lambda s_: limb(s_, x, kz, ky, ky - S(0.43), S(0.062), S(0.042), lo), a + max(0, -a) * 0.8, ky, kz)
            shoe_at(x, ky - S(0.45), kz)
    # hips, torso and a belt
    ux = lambda v: S(v) * bw
    body = sh if top != 'jacket' else sh
    waist = hipY + S(0.2)
    if skirt:
        lathe(m, 0, 0, [(0, S(0.5)), (ux(0.22), S(0.5)), (ux(0.16), S(0.9)), (0, S(0.92))], pa if bottom == 'skirt' else sh, 1.0, 0.8)
    else:
        lathe(m, 0, 0, [(0, hipY - S(0.04)), (ux(0.16), hipY - S(0.02)), (ux(0.17), hipY + S(0.08)), (ux(0.15), hipY + S(0.12)), (0, hipY + S(0.12))], pa, 1.0, 0.7)
        cyl(m, 0, 0, hipY + S(0.08), hipY + S(0.12), ux(0.162), hexc('2b2420'), 16, rz=ux(0.162) * 0.7)
    top_y = S(1.46)
    chest = ux(0.185 if sex == 'm' else 0.168)
    lathe(m, 0, 0, [(0, hipY + S(0.1)), (ux(0.155), hipY + S(0.1)), (ux(0.145), hipY + S(0.2)), (ux(0.158), hipY + S(0.34)), (chest, hipY + S(0.46)), (ux(0.172), top_y), (S(0.09), top_y + S(0.04)), (0, top_y + S(0.05))], body, 1.0, 0.68)
    if sex == 'f' and bottom != 'dress':
        for sx in (-1, 1): ball(m, sx * ux(0.07), hipY + S(0.36), S(0.1), S(0.075), S(0.06), S(0.07), body)
    if top == 'jacket':   # open front with the shirt showing, and lapels
        box(m, 0, hipY + S(0.1), S(0.1175), S(0.012), S(0.36), S(0.006), shade(sh, 0.6))
        for sx in (-1, 1):
            tri = np.array([[(sx * S(0.05), top_y - S(0.02), S(0.12)), (sx * S(0.12), top_y - S(0.01), S(0.12)), (sx * S(0.03), hipY + S(0.3), S(0.122))]])
            m.add(tri if sx > 0 else tri[:, ::-1], shade(sh, 0.85))
    elif top == 'shirt':
        for i in range(4): ball(m, 0, hipY + S(0.12 + 0.1 * i), S(0.114), S(0.008), S(0.008), S(0.008), dark)
    elif top == 'hoodie':
        lathe(m, 0, -S(0.04), [(S(0.06), top_y - S(0.06)), (S(0.12), top_y - S(0.02)), (S(0.12), top_y + S(0.05)), (S(0.07), top_y + S(0.08))], shade(sh, 0.9), 1.0, 0.8)
    # neck, collar
    limb(m, 0, 0, S(1.56), S(1.47), S(0.045), S(0.05), sk)
    cyl(m, 0, 0, top_y - S(0.02), top_y + S(0.03), S(0.075), inn if top in ('jacket', 'shirt') else shade(sh, 0.9), 14, rz=S(0.072))
    # head with a face
    r = head_r; hy = S(1.64) if not baby else S(1.4); fz = S(0.004) + r * 0.95
    ball(m, 0, hy, S(0.004), r * 0.94, r * 1.17, r * 1.02, sk, seg=16, rings=12)
    for sx in (-1, 1):
        ball(m, sx * r * 0.42, hy + r * 0.12, fz - r * 0.07, r * 0.13, r * 0.085, r * 0.07, dark)                      # eyes
        box(m, sx * r * 0.42, hy + r * 0.3, fz - r * 0.1, r * 0.34, r * 0.05, r * 0.06, hr if style != 'bald' else shade(sk, 0.6))  # brows
        ball(m, sx * (r * 0.98), hy - r * 0.05, S(0.004), r * 0.14, r * 0.26, r * 0.12, sk)                              # ears
    ball(m, 0, hy - r * 0.22, fz + r * 0.04, r * 0.12, r * 0.2, r * 0.15, shade(sk, 0.93))                              # nose
    ball(m, 0, hy - r * 0.62, fz - r * 0.1, r * 0.25, r * 0.06, r * 0.07, lip)                                           # mouth
    if glasses:
        for sx in (-1, 1): cyl(m, sx * r * 0.42, fz - r * 0.04, hy + r * 0.04, hy + r * 0.2, r * 0.2, dark, 12)
    hz = -S(0.012)
    if style == 'short': ball(m, 0, hy + r * 0.28, hz, r * 1.03, r * 0.9, r * 1.06, hr, seg=16, rings=10)
    elif style == 'long':
        ball(m, 0, hy + r * 0.28, hz, r * 1.05, r * 0.92, r * 1.08, hr, seg=16, rings=10)
        lathe(m, 0, -S(0.05), [(0, S(1.34)), (r * 0.95, S(1.36)), (r * 1.05, S(1.6)), (0, S(1.7))], hr, 1.0, 0.8)
    elif style == 'afro': ball(m, 0, hy + r * 0.3, hz, r * 1.5, r * 1.35, r * 1.5, hr, seg=16, rings=10)
    elif style == 'bun':
        ball(m, 0, hy + r * 0.28, hz, r * 1.03, r * 0.9, r * 1.06, hr, seg=16, rings=10)
        ball(m, 0, hy + r * 1.0, -r * 0.5, r * 0.42, r * 0.38, r * 0.42, hr)
    elif style == 'pony':
        ball(m, 0, hy + r * 0.28, hz, r * 1.03, r * 0.9, r * 1.06, hr, seg=16, rings=10)
        hang(m, lambda s_: limb(s_, 0, -r * 1.0, hy + r * 0.5, hy - r * 1.2, r * 0.3, r * 0.14, hr), 0.35, hy + r * 0.5, -r * 1.0)
    elif style == 'cap':
        ball(m, 0, hy + r * 0.3, hz, r * 1.05, r * 0.82, r * 1.08, hexc('c03a30'), seg=16, rings=8)
        box(m, 0, hy + r * 0.28, fz + r * 0.2, r * 1.1, r * 0.04, r * 0.5, hexc('c03a30'))
    # arms
    for side in (-1, 1):
        x = side * S(0.215) * bw
        a = walk * side * 0.9
        sl = sh if (top != 'tee' or False) else sh
        ball(m, x, S(1.42), 0, S(0.058), S(0.055), S(0.055), sl)
        hang(m, lambda s_: limb(s_, x, 0, S(1.43), S(1.15), S(0.05), S(0.042), sl), a, S(1.43))
        ey = S(1.43) - S(0.28) * np.cos(a); ez = -S(0.28) * np.sin(a); e = a + 0.25
        forearm = sh if long_sleeve else sk
        hang(m, lambda s_: limb(s_, x, ez, ey, ey - S(0.25), S(0.042), S(0.032), forearm), e, ey, ez)
        ball(m, x, ey - S(0.285), ez - S(0.06) * np.sin(e) * 0, S(0.034), S(0.048), S(0.028), sk, seg=10, rings=7)
    if bag == 'back':
        rbox(m, 0, hipY + S(0.1), -S(0.18), S(0.3), S(0.36), S(0.14), hexc('4a5a3a'), r=0.04)
    elif bag == 'side':
        rbox(m, S(0.27), hipY - S(0.06), 0, S(0.07), S(0.24), S(0.26), hexc('7a4b32'), r=0.03)
        box(m, S(0.04), hipY + S(0.46), 0, S(0.04), S(0.012), S(0.3), hexc('7a4b32'))
    return m

def baby_crawl():
    m = Mesh(); sk = SKINS['d']; suit = hexc('a9c4e0')
    ball(m, 0, 0.17, 0, 0.1, 0.09, 0.15, suit)
    ball(m, 0, 0.22, 0.2, 0.085, 0.09, 0.085, sk)
    ball(m, 0, 0.255, 0.19, 0.088, 0.065, 0.09, hexc('c9a478'))
    for sx in (-1, 1):
        limb(m, sx * 0.08, 0.14, 0.12, 0.0, 0.032, 0.025, sk)
        limb(m, sx * 0.07, -0.12, 0.1, 0.0, 0.035, 0.028, suit)
    return m

def quad(L=0.9, H=0.6, body='8a6a48', belly=None, ear='drop', tail='long', snout=0.14, neck=0.22, thick=1.0, stance='stand', mane=None, col2=None, hoof=False):
    """A four-legged animal in profile: deep chest, tucked belly, a neck that rises, a skull with a muzzle, bent hind legs.
    Stands on y = 0 with its head toward +z; L is the body length, H the shoulder height."""
    m = Mesh(); c = hexc(body); c2 = hexc(col2) if col2 else shade(c, 0.8); dark = shade(c, 0.62); ink = hexc('171210')
    rw = H * 0.17 * thick; dh = H * 0.26; yb = H * 0.8; zs = L * 0.28; zh = -L * 0.28
    seg = 12
    ball(m, 0, yb, 0, rw * 0.95, dh * 0.92, L * 0.36, c, seg=seg)                          # barrel
    ball(m, 0, yb - dh * 0.1, zs, rw * 1.08, dh * 1.1, L * 0.2, c, seg=seg)                  # chest
    ball(m, 0, yb - dh * 0.05, zh, rw * 1.02, dh * 0.98, L * 0.2, c, seg=seg)                # rump
    ball(m, 0, yb - dh * 0.55, zs + L * 0.02, rw * 0.7, dh * 0.5, L * 0.13, c2, seg=seg)    # lighter chest
    # neck and head
    nb = (0, yb + dh * 0.35, zs + L * 0.1)
    hy = yb + dh * (1.05 if stance == 'stand' else 0.2); hz = zs + L * 0.17 + neck
    tube(m, nb, (0, hy - rw * 0.1, hz - rw * 0.35), rw * 0.78, rw * 0.5, c, seg=seg)
    ball(m, 0, hy, hz, rw * 0.62, rw * 0.58, rw * 0.78, c, seg=seg)                           # skull
    mz0 = (0, hy - rw * 0.12, hz + rw * 0.35); mz1 = (0, hy - rw * 0.22, hz + rw * 0.55 + snout)
    tube(m, mz0, mz1, rw * 0.4, rw * 0.3, c2, seg=seg)                                         # muzzle
    ball(m, 0, mz1[1] + rw * 0.05, mz1[2] + rw * 0.2, rw * 0.13, rw * 0.1, rw * 0.11, ink)    # nose
    for sx in (-1, 1):
        ex, ey, ez = sx * rw * 0.33, hy + rw * 0.14, hz + rw * 0.42
        ball(m, ex, ey, ez, rw * 0.11, rw * 0.11, rw * 0.08, ink)
        ball(m, ex + sx * rw * 0.02, ey + rw * 0.03, ez + rw * 0.05, rw * 0.035, rw * 0.035, rw * 0.03, hexc('f4f1ea'))
        if ear == 'drop': tube(m, (sx * rw * 0.5, hy + rw * 0.45, hz - rw * 0.1), (sx * rw * 0.85, hy - rw * 0.2, hz - rw * 0.25), rw * 0.2, rw * 0.12, dark, seg=8)
        elif ear == 'point':
            cone(m, sx * rw * 0.38, hz - rw * 0.15, hy + rw * 0.45, hy + rw * 1.15, rw * 0.3, rw * 0.02, c, seg=8)
            cone(m, sx * rw * 0.38, hz - rw * 0.08, hy + rw * 0.5, hy + rw * 1.0, rw * 0.17, rw * 0.01, hexc('d6a0a4'), seg=8)
        elif ear == 'long': tube(m, (sx * rw * 0.25, hy + rw * 0.4, hz - rw * 0.3), (sx * rw * 0.3, hy + rw * 1.9, hz - rw * 0.55), rw * 0.2, rw * 0.14, c, seg=8)
    # legs: shoulder, elbow, wrist, paw in front; hip, knee, hock, paw behind
    lw = rw * 0.62; ru, rl = H * 0.075 * thick, H * 0.045 * thick
    for sx in (-1, 1):
        x = sx * lw
        tube(m, (x, yb - dh * 0.35, zs), (x, H * 0.32, zs + L * 0.02), ru * 1.1, ru * 0.8, c, seg=10)
        tube(m, (x, H * 0.32, zs + L * 0.02), (x, H * 0.04, zs + L * 0.03), ru * 0.8, rl, c, seg=10)
        ball(m, x, H * 0.025, zs + L * 0.055, rl * 1.3, H * 0.03, rl * 2.0, c2 if not hoof else ink, seg=10)
        x = sx * lw * 1.05
        tube(m, (x, yb - dh * 0.2, zh), (x, H * 0.4, zh + L * 0.09), ru * 1.35, ru * 0.9, c, seg=10)
        tube(m, (x, H * 0.4, zh + L * 0.09), (x, H * 0.2, zh - L * 0.04), ru * 0.9, rl * 0.9, c, seg=10)
        tube(m, (x, H * 0.2, zh - L * 0.04), (x, H * 0.04, zh), rl * 0.9, rl, c, seg=10)
        ball(m, x, H * 0.025, zh + L * 0.035, rl * 1.3, H * 0.03, rl * 2.0, c2 if not hoof else ink, seg=10)
    # tail
    t0 = (0, yb + dh * 0.45, zh - L * 0.16)
    if tail == 'long':
        tube(m, t0, (0, yb + dh * 0.9, zh - L * 0.34), rw * 0.3, rw * 0.22, c, seg=8)
        tube(m, (0, yb + dh * 0.9, zh - L * 0.34), (0, yb + dh * 1.45, zh - L * 0.4), rw * 0.22, rw * 0.1, c, seg=8)
    elif tail == 'puff': ball(m, 0, yb + dh * 0.5, zh - L * 0.24, rw * 0.5, rw * 0.5, rw * 0.5, hexc('f2f2ee'))
    elif tail == 'curl':
        tube(m, t0, (0, yb + dh * 1.1, zh - L * 0.24), rw * 0.25, rw * 0.2, c, seg=8)
        tube(m, (0, yb + dh * 1.1, zh - L * 0.24), (0, yb + dh * 1.5, zh - L * 0.08), rw * 0.2, rw * 0.1, c, seg=8)
    elif tail == 'horse':
        tube(m, t0, (0, yb - dh * 0.3, zh - L * 0.34), rw * 0.4, rw * 0.5, ink if mane else c, seg=8)
        tube(m, (0, yb - dh * 0.3, zh - L * 0.34), (0, H * 0.25, zh - L * 0.4), rw * 0.5, rw * 0.15, hexc(mane) if mane else c, seg=8)
    if mane:
        mc = hexc(mane)
        for i in range(7):
            f = i / 6
            ball(m, 0, yb + dh * (0.95 - 0.0 * f) + (hy - (yb + dh * 0.95)) * f + rw * 0.35, zs + L * 0.1 + (hz - (zs + L * 0.1)) * f - rw * 0.4, rw * 0.2, rw * 0.5, rw * 0.35, mc)
    return m

def sleeping_dog(c='b08a5c'):
    m = Mesh(); col = hexc(c); dark = shade(col, 0.6)
    ball(m, 0, 0.12, 0, 0.26, 0.12, 0.3, col)
    ball(m, 0.14, 0.1, 0.26, 0.11, 0.09, 0.12, col)
    ball(m, 0.2, 0.09, 0.34, 0.06, 0.05, 0.07, shade(col, 0.8))
    ball(m, 0.26, 0.15, 0.24, 0.04, 0.07, 0.06, dark)
    ball(m, -0.15, 0.1, -0.1, 0.1, 0.07, 0.2, shade(col, 0.9))
    return m

def sitting_cat(c='b9a78e'):
    m = Mesh(); col = hexc(c); light = hexc('efe9de'); dark = shade(col, 0.6)
    ball(m, 0, 0.14, 0, 0.1, 0.15, 0.12, col)
    ball(m, 0, 0.3, 0.04, 0.075, 0.07, 0.075, col)
    for sx in (-1, 1):
        cone(m, sx * 0.045, 0.04, 0.34, 0.41, 0.03, 0.002, col, seg=8)
        ball(m, sx * 0.03, 0.31, 0.105, 0.012, 0.012, 0.01, hexc('7fb04a'))
        limb(m, sx * 0.05, 0.08, 0.2, 0.0, 0.03, 0.026, light)
    ball(m, 0, 0.29, 0.11, 0.02, 0.014, 0.015, hexc('d8909a'))
    hang(m, lambda s: limb(s, 0, -0.12, 0.08, -0.05, 0.03, 0.018, col), -1.2, 0.05, -0.12)
    return m

def chicken(c='a34f2e'):
    m = Mesh(); col = hexc(c); 
    ball(m, 0, 0.22, 0, 0.11, 0.14, 0.17, col)
    ball(m, 0, 0.4, 0.14, 0.05, 0.07, 0.05, col)
    ball(m, 0, 0.47, 0.14, 0.012, 0.03, 0.04, hexc('c02a2a'))
    cone(m, 0, 0.2, 0.395, 0.405, 0.02, 0.0, hexc('e6a82f'), seg=6)
    ball(m, 0, 0.385, 0.2, 0.012, 0.015, 0.03, hexc('e6a82f'))
    hang(m, lambda s: limb(s, 0, -0.16, 0.34, 0.2, 0.05, 0.015, shade(col, 0.5)), -0.5, 0.3, -0.16)
    for sx in (-1, 1): limb(m, sx * 0.04, 0.0, 0.12, 0.0, 0.012, 0.01, hexc('e6a82f'))
    return m

SPECS = {}; TOON = set()
FIT = {'dog_large': 1.2, 'dog_small': 0.6, 'puppy': 0.48, 'cat_walk': 0.66, 'kitten': 0.42, 'rabbit': 0.46, 'horse': 2.5}  # body length, metres
def spec(id, name, mesh, for_=(), words=()): SPECS[id] = (name, mesh, list(for_), list(words))

def write(out):
    os.makedirs(out, exist_ok=True); index = []
    for id, (name, mesh, for_, words) in SPECS.items():
        P, C = mesh.done() if isinstance(mesh, Mesh) else mesh
        P = P.copy(); lo, hi = P.reshape(-1, 3).min(axis=0), P.reshape(-1, 3).max(axis=0)
        if id in FIT: P *= FIT[id] / (hi[2] - lo[2]); lo, hi = lo * FIT[id] / (hi[2] - lo[2]) if False else P.reshape(-1, 3).min(axis=0), P.reshape(-1, 3).max(axis=0)
        P[..., 0] -= (lo[0] + hi[0]) / 2; P[..., 2] -= (lo[2] + hi[2]) / 2; P[..., 1] -= lo[1]
        mins, maxs = P.reshape(-1, 3).min(axis=0), P.reshape(-1, 3).max(axis=0)
        dims = np.maximum(0.01, maxs - mins)
        buf = bytearray(struct.pack('<Ifff', len(P), *dims)) + struct.pack('<6f', *mins, *maxs)
        buf += np.round((P - mins) / dims * 65535 - 32768).astype('<i2').tobytes()
        buf += np.clip(np.round(C * 255), 0, 255).astype(np.uint8).tobytes()
        open(os.path.join(out, id + '.bin'), 'wb').write(bytes(buf))
        PR.picture(P, C, mins, maxs, os.path.join(out, id + '.png'))
        index.append({'id': id, 'name': name, 'w': round(float(dims[0]), 3), 'd': round(float(dims[2]), 3), 'h': round(float(dims[1]), 3),
                      'triangles': len(P), 'bytes': len(buf), 'words': words, 'for': for_, 'toon': id in TOON})
        print(f'{id:24}{len(P):6} tris  {dims[0]:.2f} x {dims[2]:.2f} x {dims[1]:.2f} m')
    return index

def register():
    spec('man', 'Man', person(1.80, top='tee', shirt='3c6ea8', pants='39404f', skin='a', hair='3b2a20', glasses=False), ['Man standing', 'Person for scale'], ['man', 'person', 'adult'])
    spec('man_black', 'Black man', person(1.84, top='jacket', shirt='3a3f4a', inner='d9d6cc', pants='2e3440', skin='e', hair='17110e', style='short'), ['Black man'], ['man', 'person', 'black'])
    spec('man_asian', 'Asian man', person(1.74, top='shirt', shirt='7fa0b8', pants='3b3b44', skin='f', hair='15100d', style='short', glasses=True), ['Asian man'], ['man', 'person', 'asian'])
    spec('man_latin', 'Latino man', person(1.76, top='hoodie', shirt='b2452e', pants='2a3b5c', skin='g', hair='1d130f', style='short', bag='back'), ['Latino man'], ['man', 'person', 'latino'])
    spec('man_indian', 'South Asian man', person(1.72, top='shirt', shirt='d8c9a5', pants='2f3846', skin='g', hair='14100e', style='short'), ['South Asian man'], ['man', 'person'])
    spec('woman', 'Woman', person(1.68, top='tee', shirt='b4505a', pants='2f3440', skin='b', hair='20150f', sex='f', style='long', width=0.9), ['Woman standing'], ['woman', 'person', 'adult'])
    spec('woman_black', 'Black woman', person(1.7, top='jacket', shirt='c9a02f', inner='f1efe8', pants='2a2d36', skin='e', hair='120d0b', sex='f', style='afro', width=0.9, bag='side'), ['Black woman'], ['woman', 'person', 'black'])
    spec('woman_asian', 'Asian woman', person(1.62, top='tee', shirt='e8e2d2', pants='3d5a7a', skin='f', hair='15100d', sex='f', style='pony', width=0.88), ['Asian woman'], ['woman', 'person', 'asian'])
    spec('woman_latin', 'Latina woman', person(1.65, top='shirt', shirt='2f7a6a', pants='3a3a44', skin='g', hair='2a1810', sex='f', style='long', width=0.9, bag='side'), ['Latina woman'], ['woman', 'person'])
    spec('woman_dress', 'Woman in a dress', person(1.66, top='tee', shirt='4a7f68', bottom='dress', skin='d', hair='6a4328', sex='f', style='bun', width=0.9), ['Woman in a dress'], ['woman', 'dress', 'person'])
    spec('woman_skirt', 'Woman in a skirt', person(1.68, top='shirt', shirt='f0ece0', pants='6a3a4a', bottom='skirt', skin='c', hair='1a120e', sex='f', style='long', width=0.9), ['Woman in a skirt'], ['woman', 'skirt', 'person'])
    spec('teen', 'Teenager', person(1.62, top='hoodie', shirt='d09a2f', pants='2a3b5c', skin='c', hair='15100d', width=0.9, bag='back'), ['Teenager'], ['teen', 'teenager', 'person'])
    spec('child', 'Child', person(1.2, top='tee', shirt='c9473f', pants='3a5a8a', skin='b', hair='5a3a22', width=0.85, style='short', bottom='shorts'), ['Child'], ['child', 'kid', 'person'])
    spec('child_girl', 'Girl', person(1.15, top='tee', shirt='7a5ab0', pants='cfd3da', bottom='skirt', skin='e', hair='120d0b', sex='f', style='pony', width=0.85), ['Girl'], ['girl', 'child', 'kid'])
    spec('toddler', 'Toddler', person(0.88, top='tee', shirt='6fa6c6', pants='4a5a7a', skin='d', hair='b08a54', width=0.9, baby=True, style='short'), ['Toddler'], ['toddler', 'child', 'baby'])
    spec('baby', 'Baby crawling', baby_crawl(), ['Baby crawling'], ['baby', 'infant'])
    spec('man_walking', 'Man walking', person(1.78, top='jacket', shirt='5b6a4a', inner='e8e2d2', pants='3b3b44', skin='c', pose='walk', bag='side'), ['Man walking'], ['walking', 'man', 'person'])
    spec('woman_walking', 'Woman walking', person(1.66, top='tee', shirt='d0603a', pants='2c3140', skin='f', hair='15100d', sex='f', style='pony', pose='walk', width=0.9), ['Woman walking'], ['walking', 'woman', 'person'])
    spec('man_sitting', 'Person sitting', person(1.78, top='shirt', shirt='7a5a9a', pants='39404f', skin='a', pose='sit'), ['Person sitting'], ['sitting', 'person'])
    spec('dog_large', 'Large dog', quad(1.0, 0.7, body='b88a4e', col2='8c6a3a', ear='drop', tail='long', snout=0.16, thick=1.0), ['Dog', 'Large dog'], ['dog', 'labrador'])
    spec('dog_small', 'Small dog', quad(0.5, 0.32, body='e8dccb', col2='cdbba3', ear='drop', tail='curl', snout=0.07, thick=1.0), ['Small dog'], ['small dog', 'terrier'])
    spec('puppy', 'Puppy', quad(0.34, 0.24, body='5a4636', col2='caa27a', ear='drop', tail='long', snout=0.05, thick=1.1), ['Puppy'], ['puppy'])
    spec('dog_sleeping', 'Sleeping dog', sleeping_dog(), ['Sleeping dog'], ['sleeping dog', 'dog'])
    spec('cat_sit', 'Cat sitting', sitting_cat(), ['Cat', 'Cat sitting'], ['cat'])
    spec('cat_walk', 'Cat standing', quad(0.45, 0.3, body='8a8f96', col2='e6e1d8', ear='point', tail='long', snout=0.04, thick=0.9), ['Cat standing'], ['cat'])
    spec('kitten', 'Kitten', quad(0.28, 0.2, body='d1894b', col2='f2e4cf', ear='point', tail='long', snout=0.03, thick=0.95), ['Kitten'], ['kitten'])
    spec('rabbit', 'Rabbit', quad(0.34, 0.24, body='b7a58d', col2='efe7da', ear='long', tail='puff', snout=0.03, thick=1.25), ['Rabbit'], ['rabbit', 'bunny'])
    spec('horse', 'Horse', quad(1.7, 1.55, body='7a4a2a', col2='4a2e1a', ear='point', tail='horse', snout=0.34, neck=0.5, thick=1.0, mane='2a1a10', hoof=True), ['Horse'], ['horse', 'pony'])
    spec('chicken', 'Chicken', chicken(), ['Chicken'], ['chicken', 'hen'])
    TOON.update(SPECS)

if __name__ == '__main__':
    register()
    only = sys.argv[1:]
    if only: SPECS = {k: v for k, v in SPECS.items() if k in only}
    index = write(OUT)
    json.dump(index, open(os.path.join(OUT, 'index.json'), 'w', encoding='utf8'), indent=1)
