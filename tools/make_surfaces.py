"""Makes the renderers' wood, floor and stone surfaces from CC0 photographs (Poly Haven and ambientCG).
Floor boards and herringbone are laid board by board, so each has its own cut of the grain, its own tone and a fine
joint, at true widths. Run:  python -P tools/make_surfaces.py <download folder>
Adds its sets to assets/pbr/sets.json."""
import io, json, os, sys, urllib.request, zipfile
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PBR = os.path.join(ROOT, 'assets', 'pbr')
UA = {'User-Agent': 'floor-plan-sketcher asset fetcher'}
VENEER, STONE = 'oak_veneer_05', 'Marble001'
SIZE = 2048
MEAN = 0.82  # how bright a tintable picture is: paler choices than this do not occur in real materials


def fetch(url, to):
    if not os.path.exists(to):
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
            data = r.read()
        with open(to, 'wb') as f:
            f.write(data)
    return to


def veneer(downloads):
    """The veneer photograph (one metre square, grain running across) as colour 0..255, height slope and roughness."""
    out = []
    for kind in ('diff', 'nor_gl', 'rough'):
        url = f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/{VENEER}/{VENEER}_{kind}_2k.jpg'
        picture = Image.open(fetch(url, os.path.join(downloads, f'{VENEER}_{kind}.jpg')))
        out.append(np.asarray(picture.convert('L' if kind == 'rough' else 'RGB'), np.float32))
    return out


def save(name, colour, normal, rough, about):
    out = os.path.join(PBR, name)
    os.makedirs(out, exist_ok=True)
    byte = lambda a: np.clip(a + 0.5, 0, 255).astype(np.uint8)
    Image.fromarray(byte(colour)).save(os.path.join(out, 'color.jpg'), quality=92)
    Image.fromarray(byte(normal)).save(os.path.join(out, 'normal.jpg'), quality=92)
    r = byte(rough)  # glTF reads roughness from green and metalness from blue
    Image.merge('RGB', (Image.new('L', r.shape[::-1], 0), Image.fromarray(r), Image.new('L', r.shape[::-1], 255))).save(os.path.join(out, 'rough.jpg'), quality=92)
    average = '#%02x%02x%02x' % Image.open(os.path.join(out, 'color.jpg')).resize((1, 1), Image.BOX).getpixel((0, 0))
    print(name, average)
    return {**about, 'average': average}


def flat_normal(height, width):
    n = np.zeros((height, width, 3), np.float32)
    n[...] = (128, 128, 255)
    return n


def lay(boards, maps, metres, random):
    """boards: (x, y, long, wide, turned) in pixels on a SIZE square that repeats. Each takes its own cut of the veneer."""
    per_metre = SIZE / metres
    scale = per_metre / maps[0].shape[1]  # the veneer photograph covers one metre
    small = [np.asarray(Image.fromarray(np.clip(m, 0, 255).astype(np.uint8)).resize((round(per_metre),) * 2, Image.LANCZOS), np.float32) for m in maps]
    n = small[0].shape[0]
    colour, normal, rough = np.zeros((SIZE, SIZE, 3), np.float32), flat_normal(SIZE, SIZE), np.zeros((SIZE, SIZE), np.float32)
    for x, y, long, wide, turned in boards:
        along = (np.arange(long) + random.integers(n)) % n
        across = (np.arange(wide) + random.integers(n)) % n
        cut = [m[np.ix_(across, along)].copy() for m in small]
        tone = 1 + random.normal(0, 0.042)
        warmth = random.normal(0, 0.012)
        cut[0] *= tone * np.array([1 + warmth, 1, 1 - warmth], np.float32)
        cut[2] += random.normal(0, 7)
        # the joint: a hair of shadow, and the edge eased so that it catches the light
        edge = np.minimum(np.minimum(np.arange(long), long - 1 - np.arange(long))[None, :], np.minimum(np.arange(wide), wide - 1 - np.arange(wide))[:, None])
        cut[0][edge == 0] *= 0.62
        cut[2][edge == 0] = 200
        ease = 34
        for axis, size in ((1, long), (0, wide)):
            i = np.arange(size)
            tilt = np.where(i == 1, -ease, np.where(i == size - 2, ease, 0)).astype(np.float32)
            if axis == 1:
                cut[1][..., 0] += tilt[None, :]
            else:
                cut[1][..., 1] -= tilt[:, None]  # green points up the picture, which is down the rows
        if turned:  # stood on end: the picture turns a quarter, and so do the slopes it records
            cut = [np.rot90(c, -1, (0, 1)).copy() for c in cut]
            red, green = cut[1][..., 0].copy(), cut[1][..., 1].copy()
            cut[1][..., 0], cut[1][..., 1] = green, 255 - red
        h, w = cut[2].shape
        rows, cols = (np.arange(h) + y) % SIZE, (np.arange(w) + x) % SIZE
        for target, source in zip((colour, normal, rough), cut):
            target[np.ix_(rows, cols)] = source
    return colour, normal, rough


def planks(maps, about):
    """Wide boards of mixed length. Four metres a side, boards 180 mm wide."""
    metres, random = 4.0, np.random.default_rng(7)
    rows = round(metres / 0.18)
    boards = []
    for r in range(rows):
        y, high = round(r * SIZE / rows), round((r + 1) * SIZE / rows) - round(r * SIZE / rows)
        lengths = []
        while sum(lengths) < metres:
            lengths.append(random.uniform(0.8, 2.1))
        total, at = sum(lengths), random.uniform(0, metres)
        for length in lengths:
            x0, x1 = round(at / metres * SIZE), round((at + length * metres / total) / metres * SIZE)
            boards.append((x0, y, x1 - x0, high, False))
            at += length * metres / total
    colour, normal, rough = lay(boards, maps, metres, random)
    return save('floor_planks', colour, normal, rough, {**about, 'metres': metres})


def herringbone(maps, about):
    """Blocks 90 by 540 mm laid in herringbone, square to the picture; the renderer turns it 45 degrees to the room."""
    k, wide = 6, 0.09
    cells = 2 * k
    metres, random = cells * wide * 2, np.random.default_rng(11)
    cell = SIZE / (cells * 2)
    at = lambda i: round(i * cell)
    boards = []
    for j in range(cells * 2):
        for i in range(cells * 2):
            d = (i - j) % (2 * k)
            if d == 0:  # a block lying across begins here
                boards.append((at(i), at(j), at(i + k) - at(i), at(j + 1) - at(j), False))
            if d == 2 * k - 1:  # a block standing begins here
                boards.append((at(i), at(j), at(j + k) - at(j), at(i + 1) - at(i), True))
    colour, normal, rough = lay(boards, maps, metres, random)
    return save('floor_herringbone', colour, normal, rough, {**about, 'metres': metres})


def stone(downloads, about):
    z = zipfile.ZipFile(fetch(f'https://ambientcg.com/get?file={STONE}_2K-JPG.zip', os.path.join(downloads, STONE + '.zip')))
    pick = lambda end, mode: np.asarray(Image.open(io.BytesIO(z.read(next(m for m in z.namelist() if m.endswith(end))))).convert(mode).resize((SIZE, SIZE), Image.LANCZOS), np.float32)
    # polished: the veins show, the surface stays glassy
    return save('quartz', pick('_Color.jpg', 'RGB'), flat_normal(SIZE, SIZE), pick('_Roughness.jpg', 'L') * 0.25 + 20, about)


def linear(a):
    a = a / 255.0
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def tint(name):
    """The picture a chosen colour is multiplied into. A tint can only darken, so the picture is made neutral and
    bright: then a colour comes out, on average, the colour chosen, and the photograph gives only its grain. Every
    set is as bright (`MEAN`, linear light), so a pale choice stays pale; a contrasty photograph has its contrast
    eased until its highlights fit."""
    light = linear(np.asarray(Image.open(os.path.join(PBR, name, 'color.jpg')).convert('RGB'), np.float32))
    detail = light / light.reshape(-1, 3).mean(axis=0)  # each channel about 1: the photograph's own hue is taken out
    detail = detail @ np.array([0.2126, 0.7152, 0.0722])
    reach = float(np.percentile(detail, 99.3)) - 1
    detail = 1 + (detail - 1) * min(1.0, (1 / MEAN - 1) / max(reach, 1e-6))
    out = np.clip(detail * MEAN, 0, 1)
    coded = np.where(out <= 0.0031308, out * 12.92, 1.055 * out ** (1 / 2.4) - 0.055) * 255
    Image.fromarray((coded + 0.5).astype(np.uint8)).save(os.path.join(PBR, name, 'tint.jpg'), quality=93)
    return round(float(linear(np.asarray(Image.open(os.path.join(PBR, name, 'tint.jpg')), np.float32)).mean()), 3)


def main(downloads):
    os.makedirs(downloads, exist_ok=True)
    maps = veneer(downloads)
    wood = {'id': VENEER, 'source': f'Poly Haven {VENEER}', 'author': 'Poly Haven', 'evidence': 'tools/make_surfaces.py'}
    with open(os.path.join(PBR, 'sets.json'), encoding='utf8') as f:
        sets = json.load(f)
    sets['veneer'] = save('veneer', maps[0], maps[1], maps[2], {**wood, 'metres': 1.0})
    sets['floor_planks'] = planks(maps, wood)
    sets['floor_herringbone'] = herringbone(maps, wood)
    sets['quartz'] = stone(downloads, {'id': STONE, 'evidence': 'tools/make_surfaces.py', 'metres': 1.8})
    for name, about in sets.items():
        if name != 'foliage':  # leaf cards keep their own colour
            about['mean'] = tint(name)
            print(name, 'tint mean', about['mean'])
    with open(os.path.join(PBR, 'sets.json'), 'w', encoding='utf8') as f:
        json.dump(sets, f, indent=1)


if __name__ == '__main__':
    main(sys.argv[1])
