# R22: packs chosen moves from Meshy animation files into one small clips file for the game (`clips:<name>`): the
# skeleton's nodes and, per clip, only what the game plays (every bone's turn and the hips' position, see `borrowed`
# in src/app/stage/models.ts). A bone that never turns keeps one key; turns are stored as 16-bit normalised
# quaternions and every buffer is meshopt-compressed (EXT_meshopt_compression, with KHR_mesh_quantization).
# Usage: python3 -I scripts/pack-clips.py out.glb in.glb:Clip,Clip[=NewName] [in2.glb:Clip ...]
import json, struct, sys
import numpy as np
import meshoptimizer as mo

def read_glb(p):
    b = open(p, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl])
    o = 20 + jl; bl = struct.unpack('<I', b[o:o + 4])[0]; return j, b[o + 8:o + 8 + bl]

def accessor(j, binc, a):
    x = j['accessors'][a]; v = j['bufferViews'][x['bufferView']]
    n = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[x['type']]
    assert x['componentType'] == 5126 and not v.get('byteStride')
    return np.frombuffer(binc, dtype='<f4', count=x['count'] * n, offset=v.get('byteOffset', 0) + x.get('byteOffset', 0)).reshape(x['count'], n)

def pack(out, specs):
    nodes = None; anims = []; arrays = []
    def add(arr, kind):
        arrays.append((arr, kind)); return len(arrays) - 1
    for spec in specs:
        src, _, names = spec.partition(':')
        j, binc = read_glb(src)
        if nodes is None:
            nodes = [{k: v for k, v in n.items() if k in ('name', 'children', 'translation', 'rotation', 'scale')} for n in j['nodes']]
            names_of = [n.get('name') for n in j['nodes']]
        else:
            assert [n.get('name') for n in j['nodes']] == names_of, f'{src}: another skeleton'
        by = {a['name']: a for a in j['animations']}
        for want in names.split(','):
            name, _, new = want.partition('=')
            an = by[name]; chans = []; samplers = []; inputs = {}
            for ch in an['channels']:
                node = j['nodes'][ch['target']['node']].get('name'); path = ch['target']['path']
                if not (path == 'rotation' or (path == 'translation' and node == 'Hips')): continue
                sm = an['samplers'][ch['sampler']]
                t = accessor(j, binc, sm['input']).reshape(-1).copy(); v = accessor(j, binc, sm['output']).copy()
                if np.abs(v - v[0]).max() < 1e-4: t, v = t[:1], v[:1]
                key = t.tobytes()
                if key not in inputs: inputs[key] = add(np.ascontiguousarray(t, dtype='<f4'), 'time')
                if path == 'rotation':
                    v = v / np.linalg.norm(v, axis=1, keepdims=True)
                    q = np.clip(np.round(v * 32767), -32767, 32767).astype('<i2')
                    oi = add(np.ascontiguousarray(q), 'rot')
                else:
                    oi = add(np.ascontiguousarray(v, dtype='<f4'), 'pos')
                samplers.append({'input': inputs[key], 'output': oi, 'interpolation': sm.get('interpolation', 'LINEAR')})
                chans.append({'sampler': len(samplers) - 1, 'target': {'node': ch['target']['node'], 'path': path}})
            anims.append({'name': new or name, 'channels': chans, 'samplers': samplers})
    acc = []; views = []; main = bytearray(); fb = 0
    for arr, kind in arrays:
        n = len(arr); stride = arr.dtype.itemsize * (arr.shape[1] if arr.ndim > 1 else 1)
        enc = mo.encode_vertex_buffer(arr.reshape(n, -1), n, stride)
        while len(main) % 4: main.append(0)
        off = len(main); main += enc
        views.append({'buffer': 1, 'byteOffset': fb, 'byteLength': arr.nbytes, 'extensions': {'EXT_meshopt_compression': {'buffer': 0, 'byteOffset': off, 'byteLength': len(enc), 'byteStride': stride, 'mode': 'ATTRIBUTES', 'count': n}}})
        fb += arr.nbytes
        while fb % 4: fb += 1
        a = {'bufferView': len(views) - 1, 'count': n}
        if kind == 'time': a.update(componentType=5126, type='SCALAR', min=[float(arr.min())], max=[float(arr.max())])
        elif kind == 'rot': a.update(componentType=5122, type='VEC4', normalized=True)
        else: a.update(componentType=5126, type='VEC3')
        acc.append(a)
    while len(main) % 4: main.append(0)
    roots = sorted(set(range(len(nodes))) - {c for n in nodes for c in n.get('children', [])})
    j = {'asset': {'version': '2.0', 'generator': 'rerun pack-clips'}, 'scene': 0, 'scenes': [{'nodes': roots}], 'nodes': nodes,
         'animations': anims, 'accessors': acc, 'bufferViews': views,
         'buffers': [{'byteLength': len(main)}, {'byteLength': fb, 'extensions': {'EXT_meshopt_compression': {'fallback': True}}}],
         'extensionsUsed': ['EXT_meshopt_compression', 'KHR_mesh_quantization'], 'extensionsRequired': ['EXT_meshopt_compression', 'KHR_mesh_quantization']}
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    total = 12 + 8 + len(js) + 8 + len(main)
    open(out, 'wb').write(b'glTF' + struct.pack('<II', 2, total) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(main)) + b'BIN\x00' + bytes(main))
    print(out, len(anims), 'clips', 12 + 8 + len(js) + 8 + len(main), 'bytes')

pack(sys.argv[1], sys.argv[2:])
