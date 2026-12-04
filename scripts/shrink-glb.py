# R16: shrinks a Meshy glb for the build: textures to 1024 px, re-encoded as JPEG (PNG where they carry alpha);
# tangents dropped when no material has a normal map; skin weights stored as normalised bytes; buffers repacked.
# Usage: python3 -I scripts/shrink-glb.py in.glb=out.glb[@texture size, 1024 by default] [...]
import json, struct, sys, io
import numpy as np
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
    normal_maps = any('normalTexture' in m for m in j.get('materials', []))
    for mesh in j.get('meshes', []):
        for prim in mesh['primitives']:
            at = prim['attributes']
            if 'TANGENT' in at and not normal_maps:
                del at['TANGENT']
            w = at.get('WEIGHTS_0')
            if w is not None and j['accessors'][w]['componentType'] == 5126:
                acc = j['accessors'][w]; v = acc['bufferView']
                f = np.frombuffer(data[v], dtype='<f4', count=acc['count'] * 4, offset=acc.get('byteOffset', 0)).reshape(-1, 4)
                q = np.floor(f * 255 + 0.5).astype(np.int32)
                fix = 255 - q.sum(axis=1)
                q[np.arange(len(q)), q.argmax(axis=1)] += fix
                data[v] = np.clip(q, 0, 255).astype(np.uint8).tobytes()
                acc['componentType'] = 5121; acc['normalized'] = True; acc.pop('byteOffset', None)
                views[v].pop('byteStride', None)
    refs = {a for mesh in j.get('meshes', []) for prim in mesh['primitives'] for a in [*prim['attributes'].values(), prim.get('indices')]}
    refs |= {sk.get('inverseBindMatrices') for sk in j.get('skins', [])}
    refs |= {x for an in j.get('animations', []) for sm in an['samplers'] for x in (sm['input'], sm['output'])}
    used = {j['accessors'][a].get('bufferView') for a in refs if a is not None} | {im.get('bufferView') for im in j.get('images', [])}
    for i in range(len(views)):
        if i not in used: data[i] = b''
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
    s, d = a.split('=')
    d, _, size = d.partition('@')
    shrink(s, d, int(size) if size else 1024)
