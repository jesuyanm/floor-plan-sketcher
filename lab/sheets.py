"""Puts the four engines side by side: one sheet for each view and graphics chip.  python -P lab/sheets.py"""
import json, os
from PIL import Image, ImageDraw, ImageFont

OUT, TO = 'lab/out', 'audit/phase1'
W, H, BAR = 960, 540, 44
font = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 24)
read = lambda name: json.load(open(f'{OUT}/{name}.json'))
os.makedirs(TO, exist_ok=True)
for view in ('kitchen', 'outside'):
    for gpu, chip in (('nvidia', 'RTX 4060'), ('intel', 'Intel UHD')):
        c = read(f'{view}-cycles')
        tiles = [(f'{view}-cycles', f"Cycles reference, RTX 4060, {c['reached']} samples in 10 min, denoised")]
        for engine, label in (('current', "Today's tracer"), ('webgl', 'three.js WebGL path tracer'), ('webgpu', 'three.js WebGPU path tracer')):
            r = read(f'{view}-{engine}-{gpu}')
            tiles.append((f'{view}-{engine}-{gpu}', f"{label}, {chip}, {round(r['samples'])} samples in 2 min"))
        sheet = Image.new('RGB', (W * 2 + 8, (H + BAR) * 2 + 8), 'white')
        draw = ImageDraw.Draw(sheet)
        for i, (name, label) in enumerate(tiles):
            x, y = (i % 2) * (W + 8), (i // 2) * (H + BAR + 8)
            draw.text((x + 10, y + 6), label, fill='black', font=font)
            sheet.paste(Image.open(f'{OUT}/{name}.png').convert('RGB').resize((W, H), Image.LANCZOS), (x, y + BAR))
        sheet.save(f'{TO}/{view}-{gpu}.jpg', quality=92)
