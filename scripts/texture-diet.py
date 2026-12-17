# R63: the texture diet. Caps the maps inside already-shrunk game glbs (shrink-glb.py output: WebP, meshopt) without
# touching the meshes: colour and emissive maps to COLOUR px, every other map (normal, metallic-roughness, occlusion)
# to OTHER px, re-encoded as WebP. Only maps over their cap are re-encoded. Buffer 0 is laid out again, and the
# EXT_meshopt_compression ranges that live in it are moved with it.
# Why: at 1080p a hero stands about 165 px tall on the battle board, so a 2048 px colour map draws the same as a
# 1024 px one (look sheet F, 16 Dec), while each 2048 map costs about 21 MB of GPU memory.
# Usage: python3 -I scripts/texture-diet.py [--colour 1024] [--other 512] file.glb [...]   (rewrites in place)
import io, json, struct, sys
from PIL import Image
WEBP_Q = 80

def diet(path, colour_cap, other_cap):
    b = open(path, 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + jl])
    o = 20 + jl
    bl = struct.unpack('<I', b[o:o + 4])[0]
    bin0 = b[o + 8:o + 8 + bl]
    src = lambda t: t.get('source', t.get('extensions', {}).get('EXT_texture_webp', {}).get('source'))
    texs = j.get('textures', [])
    colour = set()
    for m in j.get('materials', []):
        for ref in (m.get('pbrMetallicRoughness', {}).get('baseColorTexture'), m.get('emissiveTexture')):
            if ref: colour.add(src(texs[ref['index']]))
    new = {}
    for n, im in enumerate(j.get('images', [])):
        v = j['bufferViews'][im['bufferView']]
        raw = bin0[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
        img = Image.open(io.BytesIO(raw))
        cap = colour_cap if n in colour else other_cap
        if max(img.size) <= cap: continue
        w, h = img.size
        k = cap / max(w, h)
        img = img.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
        out = io.BytesIO()
        img.save(out, 'WEBP', quality=WEBP_Q, method=6)
        im['mimeType'] = 'image/webp'
        new[im['bufferView']] = out.getvalue()
    if not new: return 0
    # Every range of buffer 0: views stored in it, and meshopt payloads (whose views live in the fallback buffer).
    ranges = []
    for i, v in enumerate(j['bufferViews']):
        if v.get('buffer', 0) == 0: ranges.append((v.get('byteOffset', 0), v['byteLength'], ('view', i)))
        ext = v.get('extensions', {}).get('EXT_meshopt_compression')
        if ext and ext.get('buffer', 0) == 0: ranges.append((ext.get('byteOffset', 0), ext['byteLength'], ('mesh', i)))
    ranges.sort(key=lambda r: r[0])
    nb = bytearray()
    for off, ln, (kind, i) in ranges:
        while len(nb) % 4: nb.append(0)
        data = new.get(i, bin0[off:off + ln]) if kind == 'view' else bin0[off:off + ln]
        target = j['bufferViews'][i] if kind == 'view' else j['bufferViews'][i]['extensions']['EXT_meshopt_compression']
        target['byteOffset'] = len(nb)
        target['byteLength'] = len(data)
        nb += data
    while len(nb) % 4: nb.append(0)
    j['buffers'][0]['byteLength'] = len(nb)
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    total = 12 + 8 + len(js) + 8 + len(nb)
    before = len(b)
    with open(path, 'wb') as f:
        f.write(b'glTF' + struct.pack('<II', 2, total))
        f.write(struct.pack('<I', len(js)) + b'JSON' + js)
        f.write(struct.pack('<I', len(nb)) + b'BIN\0' + bytes(nb))
    return before - total

args = sys.argv[1:]
colour_cap, other_cap = 1024, 512
while args and args[0].startswith('--'):
    flag, val = args[0], int(args[1]); args = args[2:]
    if flag == '--colour': colour_cap = val
    elif flag == '--other': other_cap = val
saved = 0
for p in args:
    s = diet(p, colour_cap, other_cap)
    if s: print(f'{p}: {s / 1e6:.2f} MB smaller')
    saved += s
print(f'total {saved / 1e6:.2f} MB smaller')
