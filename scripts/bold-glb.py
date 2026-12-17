# R45: makes a glb's colour map bolder: saturation times a factor (hue and brightness kept), for a generated body that
# came out paler than the drawing it was made from (owner rule: no washed-out colours).
# Usage: python3 -I bold-glb.py in.glb out.glb factor [brightness]  (brightness scales HSV value, default 1)
import json, struct, sys, io
import numpy as np
from PIL import Image
src, dst, factor = sys.argv[1], sys.argv[2], float(sys.argv[3])
bright = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
b = open(src, 'rb').read()
jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl])
o = 20 + jl; bl = struct.unpack('<I', b[o:o + 4])[0]; binc = bytearray(b[o + 8:o + 8 + bl])
done = set()
for m in j['materials']:
    t = m.get('pbrMetallicRoughness', {}).get('baseColorTexture')
    if t is None: continue
    si = j['textures'][t['index']]['source']
    if si in done: continue
    done.add(si)
    v = j['bufferViews'][j['images'][si]['bufferView']]
    img = Image.open(io.BytesIO(bytes(binc[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])))
    alpha = img.getchannel('A') if 'A' in img.getbands() else None
    hsv = np.asarray(img.convert('RGB').convert('HSV')).astype(np.float32)
    before = hsv[..., 1].mean()
    hsv[..., 1] = (hsv[..., 1] * factor).clip(0, 255)
    hsv[..., 2] = (hsv[..., 2] * bright).clip(0, 255)
    out = Image.fromarray(hsv.astype(np.uint8), 'HSV').convert('RGB')
    if alpha is not None: out.putalpha(alpha)
    print('image', si, f'saturation {before:.0f} -> {hsv[..., 1].mean():.0f}')
    buf = io.BytesIO(); out.save(buf, 'PNG'); data = buf.getvalue()
    binc += b'\0' * ((-len(binc)) % 4)
    j['bufferViews'].append({'buffer': 0, 'byteOffset': len(binc), 'byteLength': len(data)})
    binc += data
    j['images'][si] = {'bufferView': len(j['bufferViews']) - 1, 'mimeType': 'image/png'}
binc += b'\0' * ((-len(binc)) % 4)
j['buffers'][0]['byteLength'] = len(binc)
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binc)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binc), 0x004E4942) + bytes(binc)
open(dst, 'wb').write(out)
