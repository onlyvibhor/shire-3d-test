"""One sheet of small copies of every billboard picture, for hoardings too far off to need the real one
(src/gallery.js). Run after changing src/content/billboards.json: python tools/thumbs.py"""
import json, os
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
m = json.load(open(f'{R}/src/content/billboards.json'))
W = 2048
sheet = Image.new('RGB', (W, 1024))
at, x, y = {}, 0, 0
for pool, (w, h) in (('land', (128, 72)), ('port', (72, 108))):
    if x:
        x, y = 0, y + row
    row = h
    for it in m[pool]:
        if it['src'] in at:
            continue
        if x + w > W:
            x, y = 0, y + h
        im = Image.open(f"{R}/public/{it['src']}").convert('RGB').resize((w, h), Image.LANCZOS)
        sheet.paste(im, (x, y))
        at[it['src']] = [x, y, w, h]
        x += w
H = y + row
sheet = sheet.crop((0, 0, W, H))
sheet.save(f'{R}/public/assets/img/bb/thumbs.webp', quality=80)
json.dump({'w': W, 'h': H, 'at': at}, open(f'{R}/src/content/bb-thumbs.json', 'w'), separators=(',', ':'))
print(W, H, len(at), os.path.getsize(f'{R}/public/assets/img/bb/thumbs.webp'))
