# CS.5: packs the cutscene room backdrops (Gemini 21:9 paintings, second-game/props-swap/cutplates) like
# set-plates.py: blurred like the toy cards' shallow depth of field, stored as WebP in public/assets/sets.
# Usage: python3 -I scripts/cut-plates.py <folder with <room>.png>
import os, sys
from PIL import Image, ImageFilter
ROOMS = ['studio', 'office', 'flat', 'storage', 'garage', 'arcade', 'bleachers', 'party']
src = sys.argv[1]
for name in ROOMS:
    im = Image.open(os.path.join(src, f'{name}.png')).convert('RGB')
    k = 2048 / im.size[0]
    im = im.resize((2048, int(im.size[1] * k)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(3))
    out = os.path.join('public/assets/sets', f'cut-{name}-plate.webp')
    im.save(out, 'WEBP', quality=78, method=6)
    print(out, im.size, os.path.getsize(out))
