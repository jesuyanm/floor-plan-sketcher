"""Fetches the surfaces of the material library, all CC0: photographs from Poly Haven (https://polyhaven.com/license)
and computer-made stone from ambientCG (https://docs.ambientcg.com/license/),
into assets/pbr/<name> (colour and normal, 1K), records them in assets/pbr/sets.json, and writes js/matsets.js with
each picture's true size and average colour.   Run:  python -P tools/get_library_assets.py <download folder>
Add --stones to fetch only the ambientCG stones and leave the rest as they are."""
import io, json, os, re, sys, urllib.request, zipfile
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PBR = os.path.join(ROOT, 'assets', 'pbr')
UA = {'User-Agent': 'asset-fetch/1.0'}
# our set name -> Poly Haven id. The name of each material comes from what Poly Haven says the photograph is of.
SETS = {
    'white_oak': 'white_oak_veneer', 'red_oak': 'red_oak_veneer', 'black_oak': 'black_oak_veneer', 'silver_oak': 'silver_oak_veneer_01',
    'washed_oak': 'washed_grey_oak_veneer', 'mocha_oak': 'mocha_oak_veneer', 'american_walnut': 'american_walnut_veneer',
    'black_walnut': 'black_walnut_veneer_01', 'european_walnut': 'european_walnut_veneer_04', 'smoked_walnut': 'smoked_walnut_veneer',
    'natural_walnut': 'natural_walnut_veneer', 'ash': 'ash_veneer', 'white_maple': 'white_maple_veneer', 'cherry': 'cherry_veneer',
    'teak': 'teak_veneer', 'bamboo': 'bamboo_veneer', 'sapele': 'sapele_veneer_02', 'rosewood': 'rosewood_veneer_02', 'olive': 'olive_veneer',
    'plywood': 'plywood', 'linen': 'rough_linen', 'boucle': 'wool_boucle', 'velvet': 'velour_velvet', 'denim': 'denim_fabric_03',
    'herringbone_wool': 'poly_wool_herringbone', 'leather_brown': 'brown_leather', 'leather_white': 'leather_white',
}
# floors, stored under their Poly Haven names
SETS.update({n: n for n in (
    'herringbone_parquet diagonal_parquet rectangular_parquet plank_flooring plank_flooring_02 wood_floor laminate_floor '
    'laminate_floor_02 laminate_floor_03 granite_tile marble_01 interior_tiles long_white_tiles floor_tiles_06 floor_tiles_08 '
    'slate_floor brown_floor_tiles patterned_terracotta_tiling mixed_stone_tiles square_tiles_02').split()})
# our set name -> (ambientCG id, metres one copy covers). ambientCG states no size for most, so the size is our estimate.
STONES = {
    'granite_sand': ('Granite001A', 0.6),
    'granite_salt': ('Granite002A', 0.6),
    'granite_blue': ('Granite003A', 0.6),
    'granite_brown': ('Granite004A', 0.6),
    'granite_mauve': ('Granite005A', 0.6),
    'granite_red': ('Granite006A', 0.6),
    'granite_gold': ('Granite007A', 0.6),
    'marble_cloud': ('Marble005', 1.5),
    'marble_black': ('Marble006', 1.5),
    'marble_taupe': ('Marble007', 1.5),
    'marble_beige': ('Marble014', 1.5),
    'marble_cream': ('Marble015', 1.5),
    'marble_charcoal': ('Marble016', 1.5),
    'marble_fine_white': ('Marble019', 1.5),
    'marble_fine_beige': ('Marble020', 1.5),
    'marble_bright': ('Marble021', 1.5),
    'marble_blue': ('Marble023', 1.5),
    'onyx_grey': ('Onyx001', 1.6),
    'onyx_amber': ('Onyx003', 1.6),
    'onyx_blue': ('Onyx006', 1.6),
    'onyx_red': ('Onyx010', 1.6),
    'onyx_white': ('Onyx015', 1.6),
    'travertine_beige': ('Travertine001', 1.2),
    'travertine_gold': ('Travertine006', 1.2),
    'travertine_ivory': ('Travertine009', 1.2),
    'terrazzo_grey': ('Terrazzo001', 0.8),
    'terrazzo_black': ('Terrazzo003', 0.8),
    'terrazzo_multi': ('Terrazzo009', 0.8),
    'terrazzo_white': ('Terrazzo013', 0.8),
    'terrazzo_warm': ('Terrazzo018', 0.8),
}
UPRIGHT = {'white_oak'}  # photographed with the grain running up the picture


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
        return r.read()


def fetch(url, to):
    if not os.path.exists(to):
        data = get(url)
        with open(to, 'wb') as f:
            f.write(data)
    return to


def linear(a):
    a = a / 255.0
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def average_of(path):
    light = linear(np.asarray(Image.open(path), np.float32)).reshape(-1, 3).mean(axis=0)
    coded = np.where(light <= 0.0031308, light * 12.92, 1.055 * light ** (1 / 2.4) - 0.055) * 255
    return '#%02x%02x%02x' % tuple(int(v + 0.5) for v in coded), [round(float(v), 4) for v in light]


def stones(downloads, sets, table):
    for name, (aid, metres) in STONES.items():
        with zipfile.ZipFile(fetch(f'https://ambientcg.com/get?file={aid}_1K-JPG.zip', os.path.join(downloads, f'{aid}.zip'))) as z:
            out = os.path.join(PBR, name)
            os.makedirs(out, exist_ok=True)
            # polished stone is all but flat, so half the normal picture is plenty
            for kind, map_, size, quality in (('Color', 'color', 1024, 84), ('NormalGL', 'normal', 512, 82)):
                picture = Image.open(io.BytesIO(z.read(f'{aid}_1K-JPG_{kind}.jpg'))).convert('RGB')
                picture.resize((size, size), Image.LANCZOS).save(os.path.join(out, map_ + '.jpg'), quality=quality)
        average, light = average_of(os.path.join(out, 'color.jpg'))
        table[name] = {'tile': metres, 'average': average, 'light': light}
        sets[name] = {'id': aid, 'source': f'ambientCG {aid}', 'author': 'ambientCG', 'evidence': 'tools/get_library_assets.py',
                      'metres': metres, 'metres_from': 'estimate', 'average': average}
        print(name, aid, metres, average)


def known():
    """The rows already in js/matsets.js, for a run that fetches only some."""
    with open(os.path.join(ROOT, 'js', 'matsets.js'), encoding='utf8') as f:
        found = re.findall(r"^    (\w+): \{ tile: ([\d.]+), average: '(#\w+)', light: (\[[^\]]*\]) \},$", f.read(), re.M)
    return {n: {'tile': float(t), 'average': a, 'light': json.loads(l)} for n, t, a, l in found}


def main(downloads, only_stones=False):
    os.makedirs(downloads, exist_ok=True)
    with open(os.path.join(PBR, 'sets.json'), encoding='utf8') as f:
        sets = json.load(f)
    table = known() if only_stones else {}
    for name, pid in ({} if only_stones else SETS).items():
        files = json.loads(get(f'https://api.polyhaven.com/files/{pid}'))
        info = json.loads(get(f'https://api.polyhaven.com/info/{pid}'))
        metres = round(info['dimensions'][0] / 1000, 3)
        out = os.path.join(PBR, name)
        os.makedirs(out, exist_ok=True)
        for kind, map_, mode, quality in (('Diffuse', 'color', 'RGB', 84), ('nor_gl', 'normal', 'RGB', 86)):
            url = files[kind]['1k']['jpg']['url']
            picture = Image.open(fetch(url, os.path.join(downloads, f'{pid}_{map_}.jpg'))).convert(mode)
            if name in UPRIGHT:  # turned so that every veneer's grain runs across; the recorded slopes turn with it
                picture = Image.fromarray(np.rot90(np.asarray(picture), -1).copy())
                if map_ == 'normal':
                    a = np.asarray(picture).copy()
                    red, green = a[..., 0].copy(), a[..., 1].copy()
                    a[..., 0], a[..., 1] = green, 255 - red
                    picture = Image.fromarray(a)
            picture.save(os.path.join(out, map_ + '.jpg'), quality=quality)
        average, light = average_of(os.path.join(out, 'color.jpg'))
        table[name] = {'tile': metres, 'average': average, 'light': light}
        sets[name] = {'id': pid, 'source': f'Poly Haven {pid}', 'author': ', '.join(info.get('authors', {})) or 'Poly Haven',
                      'evidence': 'tools/get_library_assets.py', 'metres': metres, 'average': average}
        print(name, pid, metres, average)
    stones(downloads, sets, table)
    with open(os.path.join(PBR, 'sets.json'), 'w', encoding='utf8') as f:
        json.dump(sets, f, indent=1)
    rows = ',\n'.join(f"    {name}: {{ tile: {v['tile']}, average: '{v['average']}', light: {v['light']} }}" for name, v in table.items())
    with open(os.path.join(ROOT, 'js', 'matsets.js'), 'w', encoding='utf8', newline='\n') as f:
        f.write("""/* Written by tools/get_library_assets.py: the library's pictured surfaces. `tile` is the metres one copy of the
   picture covers, `average` its colour to the eye and `light` the same in linear light. */
(function (root) {
  'use strict';
  const MatSets = {
""" + rows + """,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = MatSets;
  else root.MatSets = MatSets;
})(this);
""")


if __name__ == '__main__':
    main(sys.argv[1], '--stones' in sys.argv[2:])
