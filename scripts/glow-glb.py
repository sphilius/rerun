# R45: adds an emissive map to a glb from its colour map: pixels of a saturated, bright hue band (default violet)
# glow, the rest stay dark. Usage: python3 -I glow-glb.py in.glb out.glb [hue_lo hue_hi sat_min val_min strength] [mask.png]
import json, struct, sys, io
import numpy as np
from PIL import Image
a = sys.argv[1:]
src, dst = a[0], a[1]
lo, hi, smin, vmin, strength = (float(x) for x in (a[2:7] if len(a) >= 7 else (255, 310, 0.45, 0.5, 2.0)))
maskout = a[7] if len(a) > 7 else None
b = open(src, 'rb').read()
jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl])
o = 20 + jl; bl = struct.unpack('<I', b[o:o + 4])[0]; binc = bytearray(b[o + 8:o + 8 + bl])
m = j['materials'][0]
ti = m['pbrMetallicRoughness']['baseColorTexture']['index']
iv = j['images'][j['textures'][ti]['source']]['bufferView']
v = j['bufferViews'][iv]
img = Image.open(io.BytesIO(bytes(binc[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]))).convert('RGB')
hsv = np.asarray(img.convert('HSV')).astype(np.float32) / 255.0
h, s, val = hsv[..., 0] * 360, hsv[..., 1], hsv[..., 2]
mask = (h >= lo) & (h <= hi) & (s >= smin) & (val >= vmin)
print('glow pixels', int(mask.sum()), 'of', mask.size, f'{100 * mask.mean():.3f}%')
rgb = np.asarray(img).astype(np.float32)
em = (rgb * mask[..., None]).clip(0, 255).astype(np.uint8)
emi = Image.fromarray(em)
if maskout: emi.save(maskout)
buf = io.BytesIO(); emi.save(buf, 'PNG'); data = buf.getvalue()
pad = (-len(binc)) % 4; binc += b'\0' * pad
j['bufferViews'].append({'buffer': 0, 'byteOffset': len(binc), 'byteLength': len(data)})
binc += data; binc += b'\0' * ((-len(binc)) % 4)
j['images'].append({'bufferView': len(j['bufferViews']) - 1, 'mimeType': 'image/png'})
j['textures'].append({'source': len(j['images']) - 1, **({'sampler': j['textures'][ti]['sampler']} if 'sampler' in j['textures'][ti] else {})})
m['emissiveTexture'] = {'index': len(j['textures']) - 1}
m['emissiveFactor'] = [1, 1, 1]
m.setdefault('extensions', {})['KHR_materials_emissive_strength'] = {'emissiveStrength': strength}
j.setdefault('extensionsUsed', [])
if 'KHR_materials_emissive_strength' not in j['extensionsUsed']: j['extensionsUsed'].append('KHR_materials_emissive_strength')
j['buffers'][0]['byteLength'] = len(binc)
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binc)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binc), 0x004E4942) + bytes(binc)
open(dst, 'wb').write(out)
