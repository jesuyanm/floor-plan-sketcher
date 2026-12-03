"""People and animals for the library, modelled from smooth rounded solids (tools/mesh_kit.py).
Faces +z. Writes models/built/*.bin, a picture for each, and index.json.   python tools/build_people_pets.py"""
import os, sys, json, struct
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from mesh_kit import *
import pack_real as PR

OUT = os.path.join(os.path.dirname(__file__), '..', 'models', 'built')
SKINS = {'a': hexc('e0b090'), 'b': hexc('c68b63'), 'c': hexc('8d5a3c'), 'd': hexc('f0c9a6')}

def person(h=1.78, shirt='3c6ea8', pants='39404f', skin='a', hair='3b2a20', sex='m', pose='stand', long_hair=False, dress=False, width=1.0, baby=False):
    m = Mesh(); k = h / 1.75
    # white figures, as in an architect's drawing; the outlines and shading give them their form
    sk = hexc('f6f5f3'); sh = hexc('f8f8f6') if not dress else hexc('f0efec'); pa = hexc('e6e6e5'); hr = hexc('9d9da0'); shoe = hexc('7e7e82')
    head_r = 0.098 * (1.5 if baby else 1.0 + (0.15 if k < 0.75 else 0)); hipY = 0.92 * k
    bw = width * (0.95 if sex == 'f' else 1.0)
    walk = 0.35 if pose == 'walk' else 0.0
    def S(v): return v * k
    if pose == 'sit':
        # thighs forward, shins down, torso upright
        for side in (-1, 1):
            x = side * S(0.1)
            limb(m, x, 0, S(0.5), S(0.42), S(0.078), S(0.07), pa)          # placeholder trimmed below
    m = Mesh()
    def legs():
        for side in (-1, 1):
            x = side * S(0.1); a = walk * side * -1
            if pose == 'sit':
                hang(m, lambda s: limb(s, x, 0, hipY, hipY - S(0.44), S(0.078), S(0.062), pa), -1.5, hipY * 0 + S(0.5), 0)
            else:
                hang(m, lambda s: limb(s, x, 0, hipY, hipY - S(0.44), S(0.078), S(0.062), pa), a, hipY)
                ky = hipY - S(0.44) * np.cos(a); kz = -S(0.44) * np.sin(a)
                hang(m, lambda s: limb(s, x, kz, ky, ky - S(0.43), S(0.062), S(0.042), pa), a + max(0, -a) * 0.8, ky, kz)
                ball(m, x, ky - S(0.45), kz + S(0.06), S(0.05), S(0.035), S(0.1), shoe)
    if dress:
        lathe(m, 0, 0, [(0, S(0.5)), (S(0.2), S(0.5)), (S(0.15), S(0.9)), (0, S(0.92))], sh, 1.0, 0.8)
        for side in (-1, 1):
            limb(m, side * S(0.075), 0, S(0.52), S(0.08), S(0.05), S(0.035), sk); ball(m, side * S(0.075), S(0.04), S(0.05), S(0.05), S(0.035), S(0.1), shoe)
    elif pose == 'sit':
        for side in (-1, 1):
            x = side * S(0.1)
            limb(m, x, S(0.2), S(0.5), S(0.42), S(0.075), S(0.07), pa)
        # thigh as a horizontal tube: lathe stands upright, so tilt it forward
        m.t = m.t[:0]; m.c = m.c[:0]
        for side in (-1, 1):
            x = side * S(0.1)
            hang(m, lambda s: limb(s, x, 0, S(0.5), S(0.06), S(0.078), S(0.07), pa), -1.5, S(0.5), 0)
            limb(m, x, S(0.42), S(0.5), S(0.06), S(0.065), S(0.045), pa)
            ball(m, x, S(0.03), S(0.5), S(0.05), S(0.035), S(0.1), shoe)
    else:
        legs()
    # torso
    top = S(1.46)
    lathe(m, 0, 0, [(0, hipY - S(0.04)), (S(0.16) * bw, hipY - S(0.02)), (S(0.17) * bw, hipY + S(0.1)), (S(0.145) * bw, hipY + S(0.2)), (S(0.16) * bw, hipY + S(0.34)), (S(0.185 if sex == 'm' else 0.165) * bw, hipY + S(0.46)), (S(0.17) * bw, top), (S(0.09), top + S(0.04)), (0, top + S(0.05))], sh, 1.0, 0.68)
    limb(m, 0, 0, S(1.56), S(1.47), S(0.045), S(0.05), sk)
    r = head_r
    ball(m, 0, S(1.64) if not baby else S(1.4), S(0.004), r * 0.94, r * 1.17, r * 1.02, sk, seg=16, rings=12)
    ball(m, 0, S(1.675) if not baby else S(1.43), -S(0.012), r * 1.02, r * 0.92, r * 1.04, hr, seg=16, rings=10)
    if long_hair: lathe(m, 0, -S(0.05), [(0, S(1.38)), (r * 1.0, S(1.4)), (r * 1.05, S(1.62)), (0, S(1.7))], hr, 1.0, 0.8)
    for side in (-1, 1):
        x = side * S(0.215) * bw
        a = (-0.9 if pose == 'sit' and False else 0.0) + walk * side * 0.9
        hang(m, lambda s: limb(s, x, 0, S(1.43), S(1.15), S(0.048), S(0.04), sh), a, S(1.43))
        ey = S(1.43) - S(0.28) * np.cos(a); ez = -S(0.28) * np.sin(a)
        e = a + 0.25
        hang(m, lambda s: limb(s, x, ez, ey, ey - S(0.25), S(0.04), S(0.03), sk), e, ey, ez)
        ball(m, x, ey - S(0.285), ez, S(0.033), S(0.045), S(0.026), sk, seg=10, rings=7)
    jitter(m, 0.012)
    return m

def baby_crawl():
    m = Mesh(); sk = hexc('f6f5f3'); suit = hexc('eeeeed')
    ball(m, 0, 0.17, 0, 0.1, 0.09, 0.15, suit)
    ball(m, 0, 0.22, 0.2, 0.085, 0.09, 0.085, sk)
    ball(m, 0, 0.255, 0.19, 0.088, 0.065, 0.09, hexc('a9a9ad'))
    for sx in (-1, 1):
        limb(m, sx * 0.08, 0.14, 0.12, 0.0, 0.032, 0.025, sk)
        limb(m, sx * 0.07, -0.12, 0.1, 0.0, 0.035, 0.028, suit)
    jitter(m, 0.03); return m

def quad(L=0.9, H=0.6, body='8a6a48', belly=None, ear='drop', tail='long', snout=0.14, neck=0.22, thick=1.0, stance='stand', mane=None, col2=None):
    """A four-legged animal standing on y = 0, head toward +z, body length L, shoulder height H."""
    m = Mesh(); c = hexc(body); c2 = hexc(col2) if col2 else shade(c, 0.78); dark = shade(c, 0.6)
    legH = H * 0.52; bodyR = H * 0.24 * thick; z0 = -L * 0.5 + bodyR * 0.8; z1 = L * 0.5 - bodyR * 1.2
    ball(m, 0, legH + bodyR * 0.8, 0, bodyR * 0.95, bodyR, L * 0.5, c)              # barrel
    ball(m, 0, legH + bodyR * 0.9, z1, bodyR * 0.9, bodyR * 1.05, bodyR * 1.3, c)    # chest
    ball(m, 0, legH + bodyR * 0.8, z0, bodyR * 0.85, bodyR * 0.9, bodyR * 1.2, c)    # haunch
    # neck and head
    ny = legH + bodyR * 1.5; hz = L * 0.5 + neck * 0.4
    hang(m, lambda s: limb(s, 0, L * 0.5 - bodyR * 0.3, ny - H * 0.02, ny + H * 0.45 * 0 - 0.02, bodyR * 0.55, bodyR * 0.45, c), 0.0, ny, 0)
    hy = ny + (H * 0.16 if stance == 'stand' else 0.0)
    ball(m, 0, hy, hz, bodyR * 0.62, bodyR * 0.58, bodyR * 0.72, c)                # skull
    ball(m, 0, hy - bodyR * 0.12, hz + bodyR * 0.75 + snout * 0.3, bodyR * 0.3, bodyR * 0.27, snout, c2)  # muzzle
    ball(m, 0, hy - bodyR * 0.1, hz + bodyR * 0.75 + snout, bodyR * 0.09, bodyR * 0.08, bodyR * 0.09, hexc('1d1b1b'))  # nose
    for sx in (-1, 1):
        ball(m, sx * bodyR * 0.22, hy + bodyR * 0.12, hz + bodyR * 0.45, bodyR * 0.06, bodyR * 0.06, bodyR * 0.06, hexc('18110d'))  # eyes
        if ear == 'drop':
            ball(m, sx * bodyR * 0.55, hy + bodyR * 0.2, hz - bodyR * 0.05, bodyR * 0.14, bodyR * 0.36, bodyR * 0.24, dark)
        elif ear == 'point':
            cone(m, sx * bodyR * 0.35, hz - bodyR * 0.1, hy + bodyR * 0.4, hy + bodyR * 1.05, bodyR * 0.24, bodyR * 0.02, c, seg=8)
        elif ear == 'long':
            ball(m, sx * bodyR * 0.2, hy + bodyR * 0.95, hz - bodyR * 0.2, bodyR * 0.13, bodyR * 0.75, bodyR * 0.2, c)
    # legs
    for sx in (-1, 1):
        for zz in (z0 + bodyR * 0.2, z1):
            limb(m, sx * bodyR * 0.55, zz, legH + bodyR * 0.6, 0.0, H * 0.075 * thick, H * 0.045, c)
            ball(m, sx * bodyR * 0.55, H * 0.02, zz + H * 0.03, H * 0.055, H * 0.03, H * 0.09, c2)
    # tail
    if tail == 'long':
        hang(m, lambda s: limb(s, 0, -L * 0.5 - bodyR * 0.2, legH + bodyR * 1.5, legH + bodyR * 1.5 - L * 0.3, bodyR * 0.2, bodyR * 0.08, c), -0.9, legH + bodyR * 1.5, -L * 0.5)
    elif tail == 'puff':
        ball(m, 0, legH + bodyR * 1.1, -L * 0.5 - bodyR * 0.2, bodyR * 0.28, bodyR * 0.28, bodyR * 0.28, hexc('f2f2ee'))
    elif tail == 'curl':
        hang(m, lambda s: limb(s, 0, -L * 0.5, legH + bodyR * 1.5, legH + bodyR * 1.5 - L * 0.28, bodyR * 0.14, bodyR * 0.06, c), -2.3, legH + bodyR * 1.5, -L * 0.5)
    if mane:
        for i in range(5): ball(m, 0, ny + H * 0.05 - i * 0.0, L * 0.5 - i * 0.04, bodyR * 0.2, bodyR * 0.55, bodyR * 0.3, hexc(mane))
    jitter(m, 0.05); return m

def sleeping_dog(c='b08a5c'):
    m = Mesh(); col = hexc(c); dark = shade(col, 0.6)
    ball(m, 0, 0.12, 0, 0.26, 0.12, 0.3, col)
    ball(m, 0.14, 0.1, 0.26, 0.11, 0.09, 0.12, col)
    ball(m, 0.2, 0.09, 0.34, 0.06, 0.05, 0.07, shade(col, 0.8))
    ball(m, 0.26, 0.15, 0.24, 0.04, 0.07, 0.06, dark)
    ball(m, -0.15, 0.1, -0.1, 0.1, 0.07, 0.2, shade(col, 0.9))
    jitter(m, 0.05); return m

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
    jitter(m, 0.05); return m

def chicken(c='a34f2e'):
    m = Mesh(); col = hexc(c); 
    ball(m, 0, 0.22, 0, 0.11, 0.14, 0.17, col)
    ball(m, 0, 0.4, 0.14, 0.05, 0.07, 0.05, col)
    ball(m, 0, 0.47, 0.14, 0.012, 0.03, 0.04, hexc('c02a2a'))
    cone(m, 0, 0.2, 0.395, 0.405, 0.02, 0.0, hexc('e6a82f'), seg=6)
    ball(m, 0, 0.385, 0.2, 0.012, 0.015, 0.03, hexc('e6a82f'))
    hang(m, lambda s: limb(s, 0, -0.16, 0.34, 0.2, 0.05, 0.015, shade(col, 0.5)), -0.5, 0.3, -0.16)
    for sx in (-1, 1): limb(m, sx * 0.04, 0.0, 0.12, 0.0, 0.012, 0.01, hexc('e6a82f'))
    jitter(m, 0.05); return m

SPECS = {}
FIT = {'dog_large': 1.05, 'dog_small': 0.55, 'puppy': 0.42, 'cat_walk': 0.5, 'kitten': 0.32, 'rabbit': 0.4, 'horse': 2.4}  # body length, metres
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
                      'triangles': len(P), 'bytes': len(buf), 'words': words, 'for': for_})
        print(f'{id:24}{len(P):6} tris  {dims[0]:.2f} x {dims[2]:.2f} x {dims[1]:.2f} m')
    return index

def register():
    spec('man', 'Man', person(1.80, shirt='3c6ea8', pants='39404f', skin='a'), ['Man standing', 'Person for scale'], ['man', 'person', 'adult'])
    spec('woman', 'Woman', person(1.68, shirt='b4505a', pants='2f3440', skin='b', hair='20150f', sex='f', long_hair=True, width=0.9), ['Woman standing'], ['woman', 'person', 'adult'])
    spec('woman_dress', 'Woman in a dress', person(1.66, shirt='4a7f68', skin='d', hair='6a4328', sex='f', dress=True, long_hair=True, width=0.9), ['Woman in a dress'], ['woman', 'dress', 'person'])
    spec('teen', 'Teenager', person(1.62, shirt='d09a2f', pants='2a3b5c', skin='c', hair='15100d', width=0.9), ['Teenager'], ['teen', 'teenager', 'person'])
    spec('child', 'Child', person(1.2, shirt='c9473f', pants='3a5a8a', skin='b', hair='5a3a22', width=0.85), ['Child'], ['child', 'kid', 'person'])
    spec('toddler', 'Toddler', person(0.88, shirt='6fa6c6', pants='4a5a7a', skin='d', hair='b08a54', width=0.9, baby=True), ['Toddler'], ['toddler', 'child', 'baby'])
    spec('baby', 'Baby crawling', baby_crawl(), ['Baby crawling'], ['baby', 'infant'])
    spec('man_walking', 'Man walking', person(1.78, shirt='5b7a4a', pants='3b3b44', skin='c', pose='walk'), ['Man walking'], ['walking', 'man', 'person'])
    spec('man_sitting', 'Person sitting', person(1.78, shirt='7a5a9a', pants='39404f', skin='a', pose='sit'), ['Person sitting'], ['sitting', 'person'])
    spec('dog_large', 'Large dog', quad(1.0, 0.7, body='b88a4e', col2='8c6a3a', ear='drop', tail='long', snout=0.16, thick=1.0), ['Dog', 'Large dog'], ['dog', 'labrador'])
    spec('dog_small', 'Small dog', quad(0.5, 0.32, body='e8dccb', col2='cdbba3', ear='drop', tail='curl', snout=0.07, thick=1.0), ['Small dog'], ['small dog', 'terrier'])
    spec('puppy', 'Puppy', quad(0.34, 0.24, body='5a4636', col2='caa27a', ear='drop', tail='long', snout=0.05, thick=1.1), ['Puppy'], ['puppy'])
    spec('dog_sleeping', 'Sleeping dog', sleeping_dog(), ['Sleeping dog'], ['sleeping dog', 'dog'])
    spec('cat_sit', 'Cat sitting', sitting_cat(), ['Cat', 'Cat sitting'], ['cat'])
    spec('cat_walk', 'Cat standing', quad(0.45, 0.3, body='8a8f96', col2='e6e1d8', ear='point', tail='long', snout=0.04, thick=0.9), ['Cat standing'], ['cat'])
    spec('kitten', 'Kitten', quad(0.28, 0.2, body='d1894b', col2='f2e4cf', ear='point', tail='long', snout=0.03, thick=0.95), ['Kitten'], ['kitten'])
    spec('rabbit', 'Rabbit', quad(0.34, 0.24, body='b7a58d', col2='efe7da', ear='long', tail='puff', snout=0.03, thick=1.25), ['Rabbit'], ['rabbit', 'bunny'])
    spec('horse', 'Horse', quad(2.3, 1.55, body='7a4a2a', col2='4a2e1a', ear='point', tail='long', snout=0.32, neck=0.55, thick=1.0, mane='2a1a10'), ['Horse'], ['horse', 'pony'])
    spec('chicken', 'Chicken', chicken(), ['Chicken'], ['chicken', 'hen'])

if __name__ == '__main__':
    register()
    only = sys.argv[1:]
    if only: SPECS = {k: v for k, v in SPECS.items() if k in only}
    index = write(OUT)
    json.dump(index, open(os.path.join(OUT, 'index.json'), 'w', encoding='utf8'), indent=1)
