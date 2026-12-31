"""Fetches the CC0 materials and sky used by the renderer comparison, into assets/pbr and assets/hdri.
ambientCG (https://docs.ambientcg.com/license/) and Poly Haven (https://polyhaven.com/license) release them as CC0.
Run:  python -P tools/get_render_assets.py <download folder>
Also writes assets/pbr/sets.json with each picture's average colour, used to tint it toward the chosen colour."""
import io, json, os, sys, urllib.request, zipfile
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
UA = {'User-Agent': 'floor-plan-sketcher asset fetcher'}
# set name -> ambientCG id
SETS = {'oakfloor': 'WoodFloor051', 'wood': 'Wood049', 'marble': 'Marble012', 'fabric': 'Fabric030', 'plaster': 'Plaster001',
        'grass': 'Grass001', 'concrete': 'Concrete034', 'siding': 'WoodSiding009', 'roof': 'RoofingTiles013A'}
SKY = 'kloofendal_48d_partly_cloudy_puresky'


def fetch(url, to):
    if not os.path.exists(to):
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
            data = r.read()
        with open(to, 'wb') as f:
            f.write(data)
    return to


def main(downloads):
    os.makedirs(downloads, exist_ok=True)
    sets = {}
    for name, pid in SETS.items():
        z = zipfile.ZipFile(fetch(f'https://ambientcg.com/get?file={pid}_1K-JPG.zip', os.path.join(downloads, pid + '.zip')))
        out = os.path.join(ROOT, 'assets', 'pbr', name)
        os.makedirs(out, exist_ok=True)
        for map_, suffix in (('color', 'Color'), ('normal', 'NormalGL'), ('rough', 'Roughness')):
            member = next((m for m in z.namelist() if m.endswith(f'_{suffix}.jpg')), None)
            if member is None:
                continue
            picture = Image.open(io.BytesIO(z.read(member)))
            if map_ == 'rough':  # glTF reads roughness from green and metalness from blue
                grey = picture.convert('L')
                picture = Image.merge('RGB', (Image.new('L', grey.size, 0), grey, Image.new('L', grey.size, 255)))
            picture.convert('RGB').save(os.path.join(out, map_ + '.jpg'), quality=90)
        average = Image.open(os.path.join(out, 'color.jpg')).resize((1, 1), Image.BOX).getpixel((0, 0))
        sets[name] = {'id': pid, 'average': '#%02x%02x%02x' % average}
        print(name, pid, sets[name]['average'])
    # leaf cards: the app's foliage picture keeps colour in its top half and the cut-out in its bottom half
    atlas = Image.open(os.path.join(ROOT, 'textures', 'foliage.webp')).convert('RGB')
    half = atlas.height // 2
    leaves = atlas.crop((0, 0, atlas.width, half)).convert('RGBA')
    leaves.putalpha(atlas.crop((0, half, atlas.width, atlas.height)).getchannel('R').point(lambda v: 255 if v >= 102 else 0))
    os.makedirs(os.path.join(ROOT, 'assets', 'pbr', 'foliage'), exist_ok=True)
    leaves.resize((1024, half // 2), Image.LANCZOS).save(os.path.join(ROOT, 'assets', 'pbr', 'foliage', 'color.png'))
    sets['foliage'] = {'id': 'LeafSet014, LeafSet019', 'average': '#808080'}
    with open(os.path.join(ROOT, 'assets', 'pbr', 'sets.json'), 'w', encoding='utf8') as f:
        json.dump(sets, f, indent=1)
    sky = os.path.join(ROOT, 'assets', 'hdri')
    os.makedirs(sky, exist_ok=True)
    fetch(f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/{SKY}_2k.hdr', os.path.join(sky, 'sky.hdr'))
    print('sky', os.path.getsize(os.path.join(sky, 'sky.hdr')))


if __name__ == '__main__':
    main(sys.argv[1])
