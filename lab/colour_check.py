"""Has the look of a render drifted from the one that was approved? Compares overall and regional colour,
not detail, with audit/baseline/<view>.png.   Run:  python -P lab/colour_check.py <picture> <view>
Prints the average brightness and colour-cast differences (levels of 255) and says PASS or LOOK."""
import os, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
picture, view = sys.argv[1], sys.argv[2]
blocks = lambda path: np.asarray(Image.open(path).convert('RGB').resize((32, 18), Image.BOX), float)
new, old = blocks(picture), blocks(os.path.join(ROOT, 'audit', 'baseline', view + '.png'))
diff = new - old
bright = diff.mean()
cast = diff - diff.mean(axis=2, keepdims=True)  # what is left once brightness is taken out
overall = np.abs(cast.reshape(-1, 3).mean(0)).max()
local = np.percentile(np.abs(cast).max(axis=2), 95)
ok = abs(bright) <= 3 and overall <= 2 and local <= 8
print(f'{view}: brightness {bright:+.1f}, colour cast {overall:.1f}, worst regions {local:.1f} -> {"PASS" if ok else "LOOK"}')
sys.exit(0 if ok else 1)
