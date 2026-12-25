"""People and animals for the library, modelled from smooth rounded solids (tools/mesh_kit.py).
Faces +z. Writes models/built/*.bin, a picture for each, and index.json.   python tools/build_people_pets.py"""
import os, sys, json, struct
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from mesh_kit import *
import pack_real as PR
import pet_shapes as PETS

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
FIT = {'dog_large': 1.05, 'dog_small': 0.6, 'puppy': 0.42, 'dog_sleeping': 0.68, 'cat_sit': 0.34, 'cat_walk': 0.6, 'kitten': 0.34, 'rabbit': 0.4, 'horse': 2.4}  # front to back, metres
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
    spec('dog_large', 'Large dog', PETS.dog('c9975a', 'e6cda4', '9a6b3a'), ['Dog', 'Large dog'], ['dog', 'labrador'])
    spec('dog_small', 'Small dog', PETS.dog('ece2d2', 'f7f2e8', 'a7764a', legs=0.72, head=1.12, muzzle=0.7, tail='curl'), ['Small dog'], ['small dog', 'terrier'])
    spec('puppy', 'Puppy', PETS.dog('6b4a33', 'd2ab7c', '4a3122', legs=0.66, head=1.4, muzzle=0.55, bulk=1.12), ['Puppy'], ['puppy'])
    spec('dog_sleeping', 'Sleeping dog', PETS.dog_sleeping('c9975a', 'e6cda4', '9a6b3a'), ['Sleeping dog'], ['sleeping dog', 'dog'])
    spec('cat_sit', 'Cat sitting', PETS.cat_sit('a89682', 'f1ece2'), ['Cat', 'Cat sitting'], ['cat'])
    spec('cat_walk', 'Cat standing', PETS.cat('8d9299', 'ece8e0'), ['Cat standing'], ['cat'])
    spec('kitten', 'Kitten', PETS.cat('d98f4c', 'f7ead8', legs=0.72, head=1.3), ['Kitten'], ['kitten'])
    spec('rabbit', 'Rabbit', PETS.rabbit('b7a58d', 'efe7da'), ['Rabbit'], ['rabbit', 'bunny'])
    spec('horse', 'Horse', PETS.horse('8a5530', '3d2718', '241710'), ['Horse'], ['horse', 'pony'])
    spec('chicken', 'Chicken', chicken(), ['Chicken'], ['chicken', 'hen'])
    TOON.update(SPECS)

if __name__ == '__main__':
    register()
    only = sys.argv[1:]
    if only: SPECS = {k: v for k, v in SPECS.items() if k in only}
    index = write(OUT)
    # other scripts list their models here too, so only the entries made now are replaced
    path = os.path.join(OUT, 'index.json'); mine = {e['id']: e for e in index}
    listed = json.load(open(path, encoding='utf8')) if os.path.exists(path) else []
    listed = [mine.pop(e['id'], e) for e in listed] + list(mine.values())
    json.dump(listed, open(path, 'w', encoding='utf8'), indent=1)
