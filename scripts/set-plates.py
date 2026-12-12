# R60: packs the toy-photo backdrop plates (Gemini 21:9 paintings, second-game/r60) for the battle sets: crops away
# what the picture copied from its reference card (the Pilot plate's figures, the park plate's dark title third),
# blurs them like the cards' shallow depth of field, and stores them as WebP in public/assets/sets.
# Usage: python3 -I scripts/set-plates.py <folder with plate-<set>.png>
import os, sys
from PIL import Image, ImageFilter
SPEC = {'backlot': (0, 1390, 9), 'garden': (880, 3168, 5), 'lobby': (0, 3168, 3)}
src = sys.argv[1]
for name, (x0, x1, blur) in SPEC.items():
    im = Image.open(os.path.join(src, f'plate-{name}.png')).convert('RGB')
    im = im.crop((x0, 0, x1, im.size[1]))
    k = min(1.0, 2048 / im.size[0])
    im = im.resize((int(im.size[0] * k), int(im.size[1] * k)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(blur * k))
    out = os.path.join('public/assets/sets', f'set-{name}-plate.webp')
    im.save(out, 'WEBP', quality=78, method=6)
    print(out, im.size, os.path.getsize(out))
