# The open city's far-away pictures: every image used on its boards, tiny, on one sheet, with its real
# shape. Run after adding images to src/content/billboards.json: python3 tools/open_thumbs.py
import json, os
from PIL import Image
ROOT = os.path.join(os.path.dirname(__file__), '..')
b = json.load(open(f'{ROOT}/src/content/billboards.json'))
extra = [
    ('ai-works', 'assets/img/ai/ai-works-cover.jpg'), ('ai-works', 'assets/img/ai/dance-of-the-creator.jpg'), ('ai-works', 'assets/img/ai/where-did-all-the-time-go.jpg'),
    ('habitats', 'work/habitats-02.jpg'), ('habitats', 'work/habitats-05.jpg'), ('habitats', 'work/habitats-08.jpg'),
    ('absolut', 'work/absolut-4.jpg'), ('absolut', 'work/absolut-1.jpg'),
    ('afsaane', 'behance/afsaane/cover.jpg'), ('unskippable', 'behance/unskippable/cover.jpg'),
    ('intl', 'work/intl-cover.jpg'), ('grofers', 'work/grofers-cover.jpg'), ('grofers', 'work/grofers-2.jpg'),
    ('social-gen', 'work/social-1.jpg'), ('social-gen', 'work/social-posts.jpg'), ('social-gen', 'work/social-flow.jpg'), ('razorbae', 'work/social-posts.jpg'),
] + [(f[:-4], f'work/launch/{f}') for f in sorted(os.listdir(f'{ROOT}/public/work/launch')) if f.endswith('.jpg')]
items = [(x['slug'], x['src']) for x in b['land'] + b['port']] + extra
W, H = 96, 72
cols = 2048 // W
seen, out = {}, []
sheet = Image.new('RGB', (2048, ((len(items) - 1) // cols + 1) * H))
for slug, src in items:
    if src not in seen:
        im = Image.open(f'{ROOT}/public/{src}').convert('RGB')
        k = len(seen)
        seen[src] = [k, round(im.width / im.height, 3)]
        sheet.paste(im.resize((W, H), Image.LANCZOS), ((k % cols) * W, (k // cols) * H))
    out.append({'slug': slug, 'src': src, 'at': seen[src][0], 'aspect': seen[src][1]})
rows = (len(seen) - 1) // cols + 1
sheet.crop((0, 0, 2048, rows * H)).save(f'{ROOT}/public/assets/img/open-thumbs.webp', quality=78)
json.dump({'cols': cols, 'w': W, 'h': H, 'sw': 2048, 'sh': rows * H, 'items': out}, open(f'{ROOT}/src/content/open-boards.json', 'w'))
print(len(out), len(seen), rows)
