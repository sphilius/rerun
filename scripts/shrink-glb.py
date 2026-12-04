# R16: shrinks a Meshy glb for the build: textures to 1024 px, re-encoded as JPEG (PNG where they carry alpha);
# tangents dropped when no material has a normal map; skin weights stored as normalised bytes; buffers repacked.
# R18: a size ending in w (`@2048w`) stores WebP instead (EXT_texture_webp), sharper for its bytes, normal maps included.
# R18: q (`@2048wq`) also quantises (normals and tangents dropped to bytes or dropped, UVs to 16 bits, indices to 16 bits;
# KHR_mesh_quantization) and compresses vertices and indices with meshopt (EXT_meshopt_compression, which the game
# already decodes). Normal, metallic-roughness and occlusion maps are kept at half the colour map's size.
# Usage: python3 -I scripts/shrink-glb.py in.glb=out.glb[@texture size, 1024 by default, w for WebP, q to quantise] [...]
import json, struct, sys, io
import numpy as np
WEBP_Q = 80
from PIL import Image
def shrink(src, dst, size=1024, q=85, webp=False, quant=False):
    b = open(src, 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+jl])
    o = 20 + jl; bl = struct.unpack('<I', b[o:o+4])[0]; binc = b[o+8:o+8+bl]
    views = j['bufferViews']; data = [binc[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']] for v in views]
    colour = {j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source'] for m in j.get('materials', []) if 'baseColorTexture' in m.get('pbrMetallicRoughness', {})}
    full = size
    for n, im in enumerate(j.get('images', [])):
        if 'bufferView' not in im: continue
        size = full if (not quant or n in colour) else full // 2
        i = im['bufferView']; img = Image.open(io.BytesIO(data[i]))
        has_a = img.mode in ('RGBA','LA') and img.getchannel('A').getextrema()[0] < 250
        if max(img.size) > size: img = img.resize((size, size) if img.size[0]==img.size[1] else (size, int(img.size[1]*size/img.size[0])), Image.LANCZOS)
        out = io.BytesIO()
        if webp: img.save(out, 'WEBP', quality=WEBP_Q, method=6); im['mimeType'] = 'image/webp'
        elif has_a: img.save(out, 'PNG', optimize=True); im['mimeType'] = 'image/png'
        else: img.convert('RGB').save(out, 'JPEG', quality=q); im['mimeType'] = 'image/jpeg'
        data[i] = out.getvalue()
    if webp:
        for t in j.get('textures', []):
            if 'source' in t: t.setdefault('extensions', {})['EXT_texture_webp'] = {'source': t['source']}
        j['extensionsUsed'] = sorted(set(j.get('extensionsUsed', [])) | {'EXT_texture_webp'})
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
    if quant:
        j['animations'] = [a for a in j.get('animations', []) if 'baselayer' not in (a.get('name') or '')]
        if not j['animations']: j.pop('animations')
        quantise(j, data)
    refs = {a for mesh in j.get('meshes', []) for prim in mesh['primitives'] for a in [*prim['attributes'].values(), prim.get('indices')]}
    refs |= {sk.get('inverseBindMatrices') for sk in j.get('skins', [])}
    refs |= {x for an in j.get('animations', []) for sm in an['samplers'] for x in (sm['input'], sm['output'])}
    used = {j['accessors'][a].get('bufferView') for a in refs if a is not None} | {im.get('bufferView') for im in j.get('images', [])}
    for i in range(len(views)):
        if i not in used: data[i] = b''
    nb = bytearray(); fb = 0
    packed = j.pop('_meshopt', {})
    for i, (v, d) in enumerate(zip(views, data)):
        while len(nb) % 4: nb.append(0)
        if i in packed and d:
            mode, stride, count, raw = packed[i]
            v['buffer'] = 1; v['byteOffset'] = fb; v['byteLength'] = raw; fb += raw
            while fb % 4: fb += 1
            v['extensions'] = {'EXT_meshopt_compression': {'buffer': 0, 'byteOffset': len(nb), 'byteLength': len(d), 'byteStride': stride, 'count': count, 'mode': mode}}
            nb += d
        else:
            v['buffer'] = 0; v['byteOffset'] = len(nb); v['byteLength'] = len(d); nb += d
    while len(nb) % 4: nb.append(0)
    j['buffers'] = [{'byteLength': len(nb)}]
    if packed:
        j['buffers'].append({'byteLength': fb, 'extensions': {'EXT_meshopt_compression': {'fallback': True}}})
        for k in ('extensionsUsed', 'extensionsRequired'):
            j[k] = sorted(set(j.get(k, [])) | {'EXT_meshopt_compression', 'KHR_mesh_quantization'})
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    total = 12 + 8 + len(js) + 8 + len(nb)
    open(dst, 'wb').write(b'glTF' + struct.pack('<II', 2, total) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(nb)) + b'BIN\x00' + bytes(nb))
def quantise(j, data):
    import meshoptimizer as mo
    mo.encode_vertex_version(0)
    acc, views = j['accessors'], j['bufferViews']
    def read(a):
        x = acc[a]; v = x['bufferView']; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[x['type']]
        dt = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1', 5120: 'i1', 5122: '<i2'}[x['componentType']]
        st = views[v].get('byteStride'); size = np.dtype(dt).itemsize * n
        if st and st != size:
            raw = np.frombuffer(data[v], dtype='u1')[x.get('byteOffset', 0):].copy()
            rows = np.lib.stride_tricks.as_strided(raw, (x['count'], size), (st, 1))
            return np.frombuffer(rows.copy().tobytes(), dtype=dt).reshape(x['count'], n)
        return np.frombuffer(data[v], dtype=dt, count=x['count'] * n, offset=x.get('byteOffset', 0)).reshape(x['count'], n)
    def put(a, arr, ctype, normalized, stride, mode='ATTRIBUTES'):
        x = acc[a]; v = len(views); views.append({'buffer': 0, 'byteLength': arr.nbytes}); data.append(None)
        if mode == 'ATTRIBUTES': views[v]['byteStride'] = stride
        x['bufferView'] = v; x.pop('byteOffset', None); x['componentType'] = ctype
        if normalized: x['normalized'] = True
        else: x.pop('normalized', None)
        if mode == 'ATTRIBUTES': enc = mo.encode_vertex_buffer(arr, x['count'], stride)
        else: enc = mo.encode_index_buffer(arr.astype(np.uint32).reshape(-1), x['count'], int(arr.max()) + 1)
        data[v] = enc
        j.setdefault('_meshopt', {})[v] = (mode, stride, x['count'], arr.nbytes)
    done = set()
    for mesh in j.get('meshes', []):
        for prim in mesh['primitives']:
            at = prim['attributes']; at.pop('TANGENT', None)
            ix = prim.get('indices'); order = None
            if ix is not None and ix not in done and not any(a in done for a in at.values()):
                tri = read(ix).reshape(-1).astype(np.uint32); nv = acc[at['POSITION']]['count']
                opt = np.zeros_like(tri); mo.optimize_vertex_cache(opt, tri, len(tri), nv)
                remap = np.zeros(nv, np.uint32); mo.optimize_vertex_fetch_remap(remap, opt, len(opt), nv)
                unused = remap == 0xFFFFFFFF; remap[unused] = np.arange(nv - unused.sum(), nv, dtype=np.uint32)
                order = np.zeros(nv, np.int64); order[remap] = np.arange(nv)
                newtri = remap[opt]
            for k, a in list(at.items()):
                if a in done: continue
                done.add(a); f = read(a)
                if order is not None: f = np.ascontiguousarray(f[order])
                if k == 'NORMAL':
                    q8 = np.clip(np.round(f.astype(np.float32) * 127), -127, 127).astype(np.int8)
                    put(a, np.hstack([q8, np.zeros((len(q8), 1), np.int8)]), 5120, True, 4)
                elif k.startswith('TEXCOORD') and f.dtype == np.float32 and f.min() >= 0 and f.max() <= 1:
                    put(a, np.round(f * 65535).astype(np.uint16), 5123, True, 4)
                elif f.dtype.itemsize * f.shape[1] % 4 == 0:
                    put(a, np.ascontiguousarray(f), acc[a]['componentType'], acc[a].get('normalized', False), f.dtype.itemsize * f.shape[1])
            ix = prim.get('indices')
            if ix is not None and ix not in done:
                done.add(ix); f = newtri if order is not None else read(ix).reshape(-1)
                small = f.max() < 65535
                arr = f.astype(np.uint16 if small else np.uint32)
                put(ix, arr, 5123 if small else 5125, False, 2 if small else 4, 'TRIANGLES')
                if not small: j['_meshopt'][acc[ix]['bufferView']] = ('TRIANGLES', 4, acc[ix]['count'], arr.nbytes)
for a in sys.argv[1:]:
    s, d = a.split('=')
    d, _, size = d.partition('@')
    flags = size.lstrip('0123456789'); n = size[:len(size) - len(flags)]
    shrink(s, d, int(n) if n else 1024, webp='w' in flags, quant='q' in flags)
