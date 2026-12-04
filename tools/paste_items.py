"""Pastes the lines in tools/room_items.txt into js/library.js before the French door fridge line."""
import os
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here)
t = open(os.path.join(here, 'room_items.txt'), encoding='utf-8').read()
p = os.path.join(root, 'js', 'library.js'); L = open(p, encoding='utf-8', newline='').read()
key = "  f('French door fridge'"; nl = '\r\n' if '\r\n' in L else '\n'
assert L.count(key) == 1
add = ''.join(l.rstrip('\r\n') + nl for l in t.splitlines() if l.strip())
open(p, 'w', encoding='utf-8', newline='').write(L.replace(key, add + key))
