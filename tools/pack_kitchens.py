"""Packs the kitchen and appliance downloads into models/furniture, one model per object, and writes the library code for them.

A zip with several objects gives one library item per object. A zip with one thing made of many parts (a tray with its bowls and bottles,
an island with its stools) gives one library item per part, and a ready-made set that puts the parts back together as a group, so that
any part can be taken away, moved or edited. Run it from the repository root:  python tools/pack_kitchens.py <folder holding the unzipped downloads>
"""
import os, sys, json
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import pack_crowd as pc
NS = pc.NS
OUT = os.path.join(os.path.dirname(__file__), '..', 'models', 'furniture')

def local(n):
    t = np.eye(4)
    for k in n:
        if k.tag == NS + 'matrix': t = t @ pc.nums(k.text).reshape(4, 4)
    return t

def kids(sc, n, M):
    """The nodes inside n (looking through instances of components), each with the matrix of what holds it."""
    M2 = M @ local(n); out = [(k, M2) for k in n.findall(NS + 'node')]
    for c in n:
        if c.tag == NS + 'instance_node':
            t = sc.ref(c.get('url')); out += kids(sc, t, M2)
    return out

def pick(sc, path):
    vs = sc.root.find(NS + 'library_visual_scenes')[0]; n, M = vs.find(NS + 'node'), np.eye(4)
    for name in path:
        n, M = next((k, m) for k, m in kids(sc, n, M) if k.get('name') == name)
    return n, M

def gather(sc, paths):
    T, C = [], []
    for p in paths:
        n, M = pick(sc, p); out = []; sc.node(n, M, out)
        if out: T.append(np.concatenate([o[0] for o in out])); C.append(np.concatenate([o[1] for o in out]))
    return sc.upright(np.concatenate(T)), np.concatenate(C)

def everything(sc, skip):
    vs = sc.root.find(NS + 'library_visual_scenes')[0]; out = []
    for n in vs.find(NS + 'node').findall(NS + 'node'):
        nm = n.get('name') or ''
        if 'camera' in nm or nm in skip: continue
        sc.node(n, np.eye(4), out)
    return sc.upright(np.concatenate([o[0] for o in out])), np.concatenate([o[1] for o in out])

def one(*path): return [list(path)]

FRIDGE = 'fridge|refrigerator'
# id, folder, geometry (paths), title, words, lift
ITEMS = [
    ('fridge_grey', 'fr1', one('group_0'), 'Refrigerator, grey, top freezer', FRIDGE),
    ('fridge_white', 'fr2', one('instance_0'), 'Fridge, white', FRIDGE),
    ('fridge_panasonic', 'fr3', one('group_0'), 'Panasonic NR-BW465XSVN fridge freezer', FRIDGE + '|panasonic'),
    ('fridge_steel', 'fr3', one('group_1'), 'Fridge freezer, stainless steel', FRIDGE),
    ('fridge_alu', 'k_f1', one('SketchUp_Instance_0'), 'Fridge, aluminium finish', FRIDGE),
    ('fridge_bosch', 'k_bosch', one('instance_0'), 'Bosch B36CD50SNS French door fridge', FRIDGE + '|bosch'),
    ('hood_flat', 'k_buc', one('instance_5'), 'Range hood, chimney, flat canopy', 'range hood|hood|extractor'),
    ('cooktop_77', 'k_buc', one('instance_7'), 'Cooktop, 77 cm', 'cooktop|hob'),
    ('island_3m', 'k_buc', one('group_122'), 'Kitchen island, 3 m, with drawers', 'island with hob'),
    ('stool_chrome', 'k_buc', one('instance_15'), 'Bar stool, chrome', 'bar stool|stool'),
    ('cab_oven', 'k_buc', one('group_41'), 'Tall cabinet with built-in appliance, 60 cm', 'tall cabinet with appliance'),
    ('cab_base80', 'k_buc', one('group_9'), 'Open base cabinet, 80 cm', 'open base cabinet'),
    ('cab_base80_drawer', 'k_buc', one('group_28'), 'Base cabinet, 80 cm, with drawer opening', 'base cabinet with drawer opening'),
    ('cab_base60', 'k_buc', one('group_22'), 'Open base cabinet, 60 cm', 'open base cabinet 60'),
    ('cab_base40', 'k_buc', one('group_16'), 'Open base cabinet, 40 cm', 'open base cabinet 40'),
    ('cab_base20', 'k_buc', one('group_36'), 'Open base cabinet, 20 cm', 'open base cabinet 20'),
    ('cab_tall50', 'k_buc', one('group_3'), 'Tall open cabinet, 50 cm', 'tall open cabinet'),
    ('cab_wall70', 'k_buc', one('group_57'), 'Open wall cabinet, 70 cm', 'open wall cabinet'),
    ('cab_wall110', 'k_buc', one('group_171'), 'Wall cabinet, 110 cm, with lift-up door', 'wall cabinet with lift-up door'),
    ('cab_isl100', 'k_buc', one('group_122', 'group_125', 'group_126'), 'Base cabinet, 100 cm, with two drawers', 'base cabinet with two drawers'),
    ('cab_isl45', 'k_buc', one('group_122', 'group_125', 'group_134'), 'Base cabinet, 45 cm, with shelves', 'base cabinet with shelves'),
    ('top_island3m', 'k_buc', one('group_122', 'group_125', 'group_133'), 'Island worktop with end panel, 3 m', 'island worktop|countertop'),
    ('tap_spring', 'k_buc', one('group_77', 'instance_4'), 'Kitchen tap, spring spout', 'spring tap|tap'),
    ('tap_pull', 'k_gan', one('instance_0'), 'Kitchen tap, pull-down', 'tap|faucet'),
    ('hob_gas', 'k_gan', one('instance_2'), 'Gas hob, 86 cm', 'hob|cooktop|gas'),
    ('hood_angled', 'k_gan', one('instance_55'), 'Range hood, chimney, angled front', 'range hood|hood|extractor'),
    ('oven_column', 'k_gan', one('instance_56'), 'Built-in appliance, 57 cm, stainless', 'built-in|appliance'),
    ('fridge_display', 'k_gan', one('instance_57'), 'Fridge freezer, black and white, with display', FRIDGE),
    ('pot_orange', 'k_isl', one('group_76'), 'Casserole pot, orange', 'casserole|pot|cookware'),
    ('bottle_beer', 'k_isl', one('group_77'), 'Beer bottle, green', 'beer|bottle'),
    ('glass_pint', 'k_isl', one('group_79'), 'Pint glass', 'pint|glass|beer'),
    ('bottles_wine', 'k_isl', one('group_82'), 'Wine bottles, red and white, with a glass', 'wine|bottle'),
    ('board_chop', 'k_isl', one('group_88'), 'Chopping board with knife and tomato, and bowl', 'chopping board|cutting board|bowl'),
    ('plate_meat', 'k_isl', one('group_94'), 'Plate of cooked meat', 'plate|meat|food'),
    ('pan_sauce', 'k_isl', one('group_97'), 'Saucepan with long handle', 'saucepan|pan|cookware'),
]
# a set: name, folder, parts as (title, id, paths, words); the same title again is the same model in another place
SETS = [
    ('Kitchen tray with herbs, oils and seasoning', 'k_kit', [
        ('Tray, 46 cm', 'tray_round', one('SketchUp_Instance_0', 'SketchUp_Instance_6'), 'tray'),
        ('Salt bowl', 'tray_salt', one('SketchUp_Instance_0', 'salt'), 'salt|bowl'),
        ('Pepper bowl', 'tray_pepper', one('SketchUp_Instance_0', 'pepper'), 'pepper|bowl'),
        ('Oil bottle with herb sprigs', 'tray_oilherb', one('SketchUp_Instance_0', 'group_0'), 'oil|bottle|herb'),
        ('Olive oil bottle with olive', 'tray_oilolive', one('SketchUp_Instance_0', 'olive'), 'olive oil|bottle'),
        ('Oil and vinegar cruet', 'tray_cruet', one('SketchUp_Instance_0', 'SketchUp_Instance_7'), 'cruet|oil|vinegar'),
        ('Potted rosemary', 'tray_rosemary', one('SketchUp_Instance_0', 'SketchUp_Instance_5'), 'rosemary|plant|herb'),
    ]),
    ('Kitchen island with breakfast bar and two bar stools', 'k_isl', [
        ('Kitchen island with breakfast bar, 3.7 m, with hob', 'islA_body', one('group_0', 'group_1'), 'island with hob'),
        ('Bar stool, wooden legs', 'islA_stool', one('group_0', 'Assembly_12', 'group_20', 'Plane026'), 'stool|bar stool'),
        ('Bar stool, wooden legs', 'islA_stool', one('group_0', 'Assembly_12', 'group_20', 'Plane029'), 'stool|bar stool'),
    ]),
    ('Kitchen island with two low stools', 'k_isl', [
        ('Kitchen island with rail, 3.7 m, with hob', 'islB_body', one('group_29', 'group_30'), 'island with hob'),
        ('Low stool, wooden legs', 'islB_chair', [['group_29', 'instance_31'], ['group_29', 'instance_32'], ['group_29', 'instance_33']], 'chair'),
        ('Low stool, wooden legs', 'islB_chair', [['group_29', 'instance_34'], ['group_29', 'instance_35'], ['group_29', 'instance_36']], 'chair'),
    ]),
    ('Place settings for two', 'k_isl', [
        ('Dinner plate', 'set_plate', one('group_98', 'group_99', 'instance_72'), 'plate'),
        ('Dinner plate', 'set_plate', one('group_98', 'group_99', 'instance_73'), 'plate'),
        ('Knife, fork and spoon', 'set_cutlery', one('group_98', 'group_100'), 'cutlery|fork|knife'),
        ('Knife, fork and spoon', 'set_cutlery', one('group_98', 'group_103'), 'cutlery|fork|knife'),
        ('Drinking glass', 'set_glass', one('group_98', 'instance_81'), 'glass'),
        ('Drinking glass', 'set_glass', one('group_98', 'instance_82'), 'glass'),
    ]),
]
# whole kitchens, one model each: folder, id, title, nodes left out
WHOLE = [
    ('k_buc', 'kitchen_run_island', 'Kitchen, 4.5 m cabinet run with island, hood and stools',
     {'group_84', 'group_85', 'group_86', 'group_93', 'group_100', 'group_101', 'group_102', 'group_107', 'group_182', 'group_0', 'group_1', 'group_180', 'group_181'}),
]

def main(base):
    os.makedirs(OUT, exist_ok=True)
    scenes = {}
    def scene(f):
        if f not in scenes: scenes[f] = pc.Scene(os.path.join(base, f))
        return scenes[f]
    index, lines, packed, setcode = [], [], {}, []
    def add(pid, title, words, T, C, lift=0.0):
        dims, count, size = pc.pack_one(T, C, OUT, pid)
        index.append({'id': pid, 'name': title, 'w': round(float(dims[0]), 3), 'd': round(float(dims[2]), 3), 'h': round(float(dims[1]), 3),
                      'triangles': count, 'bytes': size, 'words': words.split('|'), 'for': [title]})
        lines.append((title, round(float(dims[0]), 2), round(float(dims[2]), 2), words, round(lift, 2)))
        print(f'{pid:18} {count:6} tris {size // 1024:5} KB  {dims[0]:.2f} x {dims[2]:.2f} x {dims[1]:.2f} m  lift {lift:.2f}  {title}', flush=True)
    for pid, folder, paths, title, words in ITEMS:
        T, C = gather(scene(folder), paths); lift = float(T.reshape(-1, 3)[:, 1].min())
        add('kit_' + pid, title, words, T, C, lift if lift > 0.15 else 0.0)
    for name, folder, parts in SETS:
        sc = scene(folder); placed = []
        for title, pid, paths, words in parts:
            T, C = gather(sc, paths); lo, hi = T.reshape(-1, 3).min(0), T.reshape(-1, 3).max(0)
            if pid not in packed:
                packed[pid] = title; add('kit_' + pid, title, words, T, C)
            placed.append((title, (lo + hi) / 2, lo, hi))
        lo = np.min([p[2] for p in placed], axis=0); hi = np.max([p[3] for p in placed], axis=0)
        parts_out = [(t, float(c[0] - lo[0]), float(c[2] - lo[2]), float(l[1] - lo[1])) for t, c, l, h in placed]
        setcode.append((name, round(float(hi[0] - lo[0]), 2), round(float(hi[2] - lo[2]), 2), parts_out))
    for folder, pid, title, skip in WHOLE:
        T, C = everything(scene(folder), skip); add('kit_' + pid, title, 'whole kitchen', T, C)
    path = os.path.join(OUT, 'index.json')
    old = json.load(open(path, encoding='utf8')) if os.path.exists(path) else []
    ids = {e['id'] for e in index}
    keep = [e for e in old if e['id'] not in ids and not e['id'].startswith('fridge')]
    json.dump(keep + index, open(path, 'w', encoding='utf8'), indent=1)
    code = []
    for title, w, d, words, lift in lines:
        extra = f", {{ lift: {lift}, keepReal: true }}" if lift else ''
        code.append(f"  f({json.dumps(title)}, 'appliance', {w}, {d}, {json.dumps(words)}{extra});")
    code.append('')
    for name, w, h, parts in setcode:
        ps = ', '.join(f"put({json.dumps(t)}, {x:.2f}, {y:.2f}, 0, {l:.2f})" for t, x, y, l in parts)
        code.append(f"  kitchenSet({json.dumps(name)}, {w}, {h}, [{ps}]);")
    open(os.path.join(os.path.dirname(__file__), 'kitchen_items.txt'), 'w', encoding='utf8').write('\n'.join(code) + '\n')
    print(len(index), 'models packed; library code in tools/kitchen_items.txt')

if __name__ == '__main__': main(sys.argv[1])
