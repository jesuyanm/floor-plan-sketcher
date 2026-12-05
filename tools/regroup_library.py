"""Moves the real-model library lines (pasted together under Kitchen as they were added) into the groups they belong to.
Each line keeps its text; only its place in js/library.js changes, and so the group it is listed under.
New groups (Plants, Decor) are added after Living when they are first needed. Run again after pasting new items:
anything listed in MOVES that is still under the wrong group is moved; everything else is left alone.
usage: python tools/regroup_library.py"""
import os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(ROOT, 'js', 'library.js')

# title prefix -> group. The first matching prefix wins.
MOVES = [
    # Bedroom
    ('Bedside table', 'Bedroom'), ('Headboard', 'Bedroom'), ('Bed made up', 'Bedroom'), ('Bed, ', 'Bedroom'), ('Bed with', 'Bedroom'), ('Mattress', 'Bedroom'),
    # Dining
    ('Dining chair', 'Dining'), ('Tub dining chair', 'Dining'), ('Tub chair', 'Living'),
    # Living: seats and tables
    ('Armchair', 'Living'), ('Sofa', 'Living'), ('Swivel armchair', 'Living'), ('Wingback armchair', 'Living'),
    ('Barrel chair', 'Living'), ('Egg chair', 'Living'), ('Hanging egg chair', 'Living'), ('Lounge chair', 'Living'),
    ('Pouf', 'Living'), ('Coffee table', 'Living'), ('Side table', 'Living'), ('Stool, black, round seat', 'Living'),
    # Lighting
    ('Chandelier', 'Lighting'), ('Floor lamp', 'Lighting'), ('Arc floor lamp', 'Lighting'), ('Pendant', 'Lighting'),
    ('Wall light', 'Lighting'), ('Wall lamp', 'Lighting'),
    ('Ceiling fan', 'Heating and cooling'),
    # Mirrors
    ('Standing mirror in a wooden frame', 'Mirrors'), ('Large square wall mirror', 'Mirrors'), ('Mirror, large', 'Mirrors'),
    ('Mirror, round', 'Mirrors'), ('Floor mirror', 'Mirrors'),
    # Bathroom
    ('Toilet, close-coupled', 'Bathroom'), ('Round wall basin', 'Bathroom'), ('Vanity unit', 'Bathroom'), ('Towel radiator', 'Bathroom'),
    ('Shower column', 'Bathroom'), ('Soap dispenser', 'Bathroom'), ('Tissue box', 'Bathroom'), ('Basin tap', 'Bathroom'),
    ('Bathtub, freestanding', 'Bathroom'), ('Basin, rectangular', 'Bathroom'), ('Towel rail', 'Bathroom'), ('Wall basin tap', 'Bathroom'),
    ('Double trough basin', 'Bathroom'), ('Double vanity', 'Bathroom'), ('Bathroom tray', 'Bathroom'), ('Shower door', 'Bathroom'), ('Toiletry', 'Bathroom'),
    # Laundry, garage, dressing
    ('Round laundry basket', 'Laundry and utility'), ('Washing machine', 'Laundry and utility'),
    ('Bicycle', 'Garage and vehicles'), ('Kids bed', 'Kids'), ('Kids house bed', 'Kids'), ('Loft bed, ', 'Kids'), ('Kids teepee bed', 'Kids'), ('Kids alcove bed', 'Kids'), ('Bunk bed', 'Kids'), ('Cot,', 'Kids'), ('Clothes rail', 'Makeup and dressing'),
    # Garden (outdoor planting)
    ('Ornamental grass', 'Garden'), ('Grass mound', 'Garden'), ('Low hedge', 'Garden'), ('Flower bed', 'Garden'),
    ('Grass patch', 'Garden'), ('Row of tall green grass', 'Garden'),
    # Decor
    ('Tall white vases', 'Decor'), ('Antelope head', 'Decor'), ('Glass dome', 'Decor'), ('Stack of magazines', 'Decor'),
    ('Magazine rack', 'Decor'), ('Cushion', 'Decor'), ('Books, white spines', 'Decor'), ('Storage box', 'Decor'),
    ('Three vases', 'Decor'), ('Vase with a pink blossom', 'Decor'), ('Tall blossom branches', 'Decor'), ('Lilies', 'Decor'),
    ('Tray with a fern', 'Decor'), ('Dried grass', 'Decor'),
    # Plants (indoor)
    ('Potted palm, white pot', 'Plants'), ('Plant', 'Plants'), ('Potted tree', 'Plants'), ('Two ferns', 'Plants'), ('Small tree', 'Plants'),
    ('Palm', 'Plants'), ('Monstera', 'Plants'), ('Areca palm', 'Plants'), ('Ficus tree', 'Plants'), ('Hanging plant', 'Plants'),
    ('Planter', 'Plants'), ('Trailing plant', 'Plants'), ('Blue agave', 'Plants'), ('Peace lily', 'Plants'), ('Bushy plant', 'Plants'),
    ("Bird's nest fern", 'Plants'), ('Dieffenbachia', 'Plants'), ('Snake plant', 'Plants'), ('Red-leaf plant', 'Plants'),
    ('Cactus', 'Plants'), ('Calathea', 'Plants'), ('Yucca', 'Plants'), ('Tall palm', 'Plants'), ('Dracaena', 'Plants'),
    ('Eucalyptus', 'Plants'), ('Bird of paradise', 'Plants'), ('Hanging pothos', 'Plants'), ('Pothos spilling', 'Plants'),
    ('Fiddle-leaf fig tree', 'Plants'), ('Aloe', 'Plants'), ('Leafy plant', 'Plants'), ('Banana plant', 'Plants'),
    # Office, dining and more (December batch)
    ('Office chair', 'Office'), ('Laptop', 'Office'), ('Desktop computer', 'Office'), ('Desk lamp', 'Office'),
    ('Dining set', 'Dining'), ('Dining table', 'Dining'), ('Dining armchair', 'Dining'), ('Bistro set', 'Dining'), ('Sideboard', 'Dining'),
    ('Table lamp', 'Lighting'), ('Low cabinet', 'Living'), ('Bookcase', 'Living'), ('Rug', 'Living'),
    ('Curtain', 'Windows'), ('Wall art', 'Decor'), ('Reed diffuser', 'Decor'), ('Eiffel Tower', 'Decor'), ('Storage basket', 'Decor'),
    ('Vase of', 'Decor'), ('Vases', 'Decor'), ('Urn', 'Decor'), ('Bird ornaments', 'Decor'), ('Sculpture', 'Decor'), ('Dried flowers', 'Decor'),
    ('Rubber plant', 'Plants'), ('Fern', 'Plants'), ('Pothos', 'Plants'), ('Flowering plants', 'Plants'),
]
NEW_GROUPS_AFTER = {'Plants': 'Living', 'Decor': 'Plants'}

def target(title):
    for prefix, g in MOVES:
        if title.startswith(prefix): return g
    return None

text = open(PATH, encoding='utf-8', newline='').read()
nl = '\r\n' if '\r\n' in text else '\n'
lines = text.split(nl)
GROUP = re.compile(r"^  group = '([^']+)';")
LINE = re.compile(r'^  f\("((?:[^"\\]|\\.)*)"')

def groups_of(lines):
    """Each line's group, and where each group's block starts."""
    cur, owner, starts = '', [], {}
    for i, l in enumerate(lines):
        m = GROUP.match(l)
        if m: cur = m.group(1); starts.setdefault(cur, i)
        owner.append(cur)
    return owner, starts

owner, _ = groups_of(lines)
moving = {}  # group -> lines, in their present order
keep = []
for i, l in enumerate(lines):
    m = LINE.match(l)
    g = target(m.group(1)) if m else None
    if g and g != owner[i]: moving.setdefault(g, []).append(l)
    else: keep.append(l)
lines = keep

for g in ('Plants', 'Decor'):  # make the new groups, in this order, if they are needed and missing
    _, starts = groups_of(lines)
    if g in moving and g not in starts:
        after = NEW_GROUPS_AFTER[g]
        _, starts = groups_of(lines)
        nxt = min((s for s in starts.values() if s > starts[after]), default=len(lines))
        while lines[nxt - 1].strip() == '': nxt -= 1
        lines[nxt:nxt] = ['', f"  group = '{g}';"]

for g, add in moving.items():
    _, starts = groups_of(lines)
    nxt = min((s for s in starts.values() if s > starts[g]), default=None)
    if nxt is None: raise SystemExit(f'group {g} has no end')
    while lines[nxt - 1].strip() == '': nxt -= 1
    lines[nxt:nxt] = add
    print(f'{g}: {len(add)} moved')

open(PATH, 'w', encoding='utf-8', newline='').write(nl.join(lines))
