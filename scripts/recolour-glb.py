# R64: recolours a glb's colour map by hue band (owner, 17 Dec: richer, bolder monster colours, never pastel).
# Usage: python3 -I recolour-glb.py in.glb out.glb RULE [RULE ...]
# A RULE is BAND:EDITS. BAND is `all`, `grey` (saturation under 0.15) or `lo-hi` in hue degrees (lo > hi wraps past 0),
# optionally `/smin` for a lowest saturation (0 to 1). EDITS are comma-separated: s*F and v*F scale saturation and value,
# s=F sets saturation, h+D shifts hue, h=D sets it. Bands are picked on the colours as they were before any rule, and the
# rules run in order. Glowing (emissive) maps are left as they are.
import json, struct, sys, io
import numpy as np
from PIL import Image

def band(spec, h, s):
    spec, _, smin = spec.partition('/')
    if spec == 'all': m = np.ones_like(h, bool)
    elif spec == 'grey': m = s < 0.15
    else:
        lo, hi = (float(x) for x in spec.split('-'))
        m = (h >= lo) & (h <= hi) if lo <= hi else (h >= lo) | (h <= hi)
    if smin: m &= s >= float(smin)
    return m

def recolour(img, rules):
    alpha = img.getchannel('A') if 'A' in img.getbands() else None
    hsv = np.asarray(img.convert('RGB').convert('HSV')).astype(np.float32) / 255.0
    h0, s0 = hsv[..., 0] * 360, hsv[..., 1].copy()
    h, s, v = hsv[..., 0] * 360, hsv[..., 1], hsv[..., 2]
    for rule in rules:
        spec, edits = rule.split(':', 1)
        m = band(spec, h0, s0)
        for e in edits.split(','):
            k, op, x = e[0], e[1], float(e[2:])
            arr = {'h': h, 's': s, 'v': v}[k]
            if op == '*': arr[m] *= x
            elif op == '=': arr[m] = x
            elif op == '+': arr[m] += x
            elif op == '-': arr[m] -= x
        print(f'{rule}: {100 * m.mean():.1f}% of pixels')
    out = np.stack([(h % 360) / 360, s.clip(0, 1), v.clip(0, 1)], -1)
    res = Image.fromarray((out * 255).round().astype(np.uint8), 'HSV').convert('RGB')
    if alpha is not None: res.putalpha(alpha)
    return res

if __name__ == '__main__':
    src, dst, rules = sys.argv[1], sys.argv[2], sys.argv[3:]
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
        out = recolour(img, rules)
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
