# R16: shrinks a Meshy glb for the build: textures to 1024 px, re-encoded as JPEG (PNG where they carry alpha), buffers repacked.
# Usage: python3 -I scripts/shrink-glb.py in.glb=out.glb [...]
import json, struct, sys, io
from PIL import Image
def shrink(src, dst, size=1024, q=85):
    b = open(src, 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+jl])
    o = 20 + jl; bl = struct.unpack('<I', b[o:o+4])[0]; binc = b[o+8:o+8+bl]
    views = j['bufferViews']; data = [binc[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']] for v in views]
    for im in j.get('images', []):
        if 'bufferView' not in im: continue
        i = im['bufferView']; img = Image.open(io.BytesIO(data[i]))
        has_a = img.mode in ('RGBA','LA') and img.getchannel('A').getextrema()[0] < 250
        if max(img.size) > size: img = img.resize((size, size) if img.size[0]==img.size[1] else (size, int(img.size[1]*size/img.size[0])), Image.LANCZOS)
        out = io.BytesIO()
        if has_a: img.save(out, 'PNG', optimize=True); im['mimeType'] = 'image/png'
        else: img.convert('RGB').save(out, 'JPEG', quality=q); im['mimeType'] = 'image/jpeg'
        data[i] = out.getvalue()
    nb = bytearray()
    for v, d in zip(views, data):
        while len(nb) % 4: nb.append(0)
        v['byteOffset'] = len(nb); v['byteLength'] = len(d); nb += d
    while len(nb) % 4: nb.append(0)
    j['buffers'][0]['byteLength'] = len(nb)
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    total = 12 + 8 + len(js) + 8 + len(nb)
    open(dst, 'wb').write(b'glTF' + struct.pack('<II', 2, total) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(nb)) + b'BIN\x00' + bytes(nb))
for a in sys.argv[1:]:
    s, d = a.split('='); shrink(s, d)
