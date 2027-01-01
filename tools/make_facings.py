"""Makes the surfaces of wall tiles, brick, stone and mortar: our own, computed, so nothing is downloaded and the
licence is the project's. Each is a seamless square: `tint.jpg` (the grain, neutral, as bright on average as the
others: a chosen colour divided by 0.82 comes out as that colour), `normal.jpg` (relief, green pointing up the
picture) and `rough.jpg` (roughness in green, as glTF reads it). Run:  python -P tools/make_facings.py
The same numbers every run. How wide each picture is in metres is in js/materials.js."""
import json
import os
import numpy as np
from PIL import Image

PBR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'pbr')
SIZE, MEAN = 512, 0.82


def noise(random, grain):
    """Seamless noise with features about `grain` pixels across, mean 0 and spread 1."""
    f = np.fft.fftfreq(SIZE)
    spread = np.exp(-((f[None, :] ** 2 + f[:, None] ** 2) * (np.pi * grain) ** 2))
    out = np.real(np.fft.ifft2(np.fft.fft2(random.standard_normal((SIZE, SIZE))) * spread))
    return (out - out.mean()) / out.std()


def spots(random, grain, share):
    """1 in the `share` of the surface where the noise runs highest, easing to 0 round it: pits and flecks."""
    n = noise(random, grain)
    edge = np.quantile(n, 1 - share)
    return np.clip((n - edge) * 2.5, 0, 1)


def srgb(a):
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * np.clip(a, 0, 1) ** (1 / 2.4) - 0.055)


def save(name, shade, height, rough, metres):
    """`shade` is brightness in linear light about 1, `height` in metres, `rough` 0..1."""
    out = os.path.join(PBR, name)
    os.makedirs(out, exist_ok=True)
    byte = lambda a: np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)
    grey = byte(srgb(np.clip(shade * MEAN / shade.mean(), 0, 1)))
    Image.fromarray(np.dstack([grey] * 3)).save(os.path.join(out, 'tint.jpg'), quality=90)
    pixel = metres / SIZE
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / (2 * pixel)
    down = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / (2 * pixel)
    n = np.dstack([-dx, down, np.ones_like(dx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    Image.fromarray(byte(n * 0.5 + 0.5)).save(os.path.join(out, 'normal.jpg'), quality=92)
    Image.fromarray(np.dstack([np.zeros_like(grey), byte(np.clip(rough, 0.02, 1)), np.full_like(grey, 255)])).save(os.path.join(out, 'rough.jpg'), quality=90)
    record = os.path.join(PBR, 'sets.json')
    with open(record, encoding='utf8') as f:
        sets = json.load(f)
    average = int(grey.mean() + 0.5)
    sets[name] = {'id': name, 'evidence': 'computed by tools/make_facings.py', 'metres': metres, 'average': '#%02x%02x%02x' % ((average,) * 3), 'mean': MEAN}
    with open(record, 'w', encoding='utf8', newline='\n') as f:
        json.dump(sets, f, indent=1)
    print(name)


def brick():
    """Fired clay: blotches from the kiln, sand in the face, small pits."""
    r = np.random.default_rng(3)
    blotch, sand, pits, flecks = noise(r, 70), noise(r, 3), spots(r, 5, 0.05), spots(r, 3, 0.04)
    shade = 1 + 0.11 * blotch + 0.06 * noise(r, 14) + 0.07 * sand - 0.35 * pits - 0.45 * flecks
    height = 0.0006 * noise(r, 24) + 0.00025 * sand - 0.0016 * pits
    save('facing_brick', shade, height, 0.86 + 0.05 * sand, 0.5)


def mortar():
    """Sand and cement."""
    r = np.random.default_rng(5)
    sand, coarse = noise(r, 2.5), noise(r, 40)
    shade = 1 + 0.10 * sand + 0.04 * coarse - 0.25 * spots(r, 3, 0.05)
    save('facing_mortar', shade, 0.00035 * sand + 0.0003 * coarse, 0.93 + 0.04 * sand, 0.25)


def glaze(name, seed, wave, mottle, metres):
    """A fired glaze: never quite flat, so that a reflection bends, and never quite one tone."""
    r = np.random.default_rng(seed)
    slow, mid = noise(r, 60), noise(r, 28)
    shade = 1 + mottle * noise(r, 90) + mottle * 0.5 * slow + 0.006 * noise(r, 2)
    save(name, shade, wave * slow + wave * 0.35 * mid, 0.08 + 0.015 * noise(r, 40), metres)


def stone(name, seed, relief, mottle, metres, rough):
    """A mineral face: clouds, grains and small holes. With more relief it is split rather than sawn."""
    r = np.random.default_rng(seed)
    cloud, grain, holes = noise(r, 55) + 0.6 * noise(r, 18), noise(r, 3), spots(r, 7, 0.035)
    shade = 1 + mottle * cloud + 0.05 * grain - 0.22 * holes
    height = relief * (noise(r, 45) + 0.35 * noise(r, 14)) + 0.0002 * grain - 0.001 * holes
    save(name, shade, height, rough + 0.05 * grain + 0.04 * cloud, metres)


if __name__ == '__main__':
    brick()
    mortar()
    glaze('facing_glaze', 7, 0.00022, 0.008, 0.6)
    glaze('facing_handmade', 9, 0.0009, 0.05, 0.4)
    stone('facing_porcelain', 11, 0.0002, 0.045, 0.8, 0.38)
    stone('facing_cleft', 13, 0.0035, 0.10, 0.8, 0.78)
