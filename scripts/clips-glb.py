# R18: keeps only a model's skeleton and moves (its animations), so the sharper rebuilt models, which come from Meshy
# without moves, can borrow the moves the old ones had (the game loads `clips:<name>` for `model:<name>`).
# Usage: python3 -I scripts/clips-glb.py in.glb=out.glb [...]
import json, struct, sys
def clips(src, dst):
    b = open(src, 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+jl])
    o = 20 + jl; bl = struct.unpack('<I', b[o:o+4])[0]; binc = b[o+8:o+8+bl]
    for n in j.get('nodes', []):
        n.pop('mesh', None); n.pop('skin', None)
    for k in ('meshes', 'materials', 'textures', 'images', 'samplers', 'skins'):
        j.pop(k, None)
    acc = j['accessors']; keep = sorted({x for an in j.get('animations', []) for sm in an['samplers'] for x in (sm['input'], sm['output'])})
    amap = {a: i for i, a in enumerate(keep)}; j['accessors'] = [acc[a] for a in keep]
    for an in j.get('animations', []):
        for sm in an['samplers']: sm['input'] = amap[sm['input']]; sm['output'] = amap[sm['output']]
    views = j['bufferViews']; vkeep = sorted({a['bufferView'] for a in j['accessors'] if 'bufferView' in a})
    vmap = {v: i for i, v in enumerate(vkeep)}
    for a in j['accessors']:
        if 'bufferView' in a: a['bufferView'] = vmap[a['bufferView']]
    nb = bytearray(); fb = 0; nv = []
    for v in vkeep:
        view = dict(views[v]); ext = view.get('extensions', {}).get('EXT_meshopt_compression')
        while len(nb) % 4: nb.append(0)
        if ext:
            nb += binc[ext.get('byteOffset', 0):ext.get('byteOffset', 0) + ext['byteLength']]
            ext['byteOffset'] = len(nb) - ext['byteLength']; ext['buffer'] = 0
            view['buffer'] = 1; view['byteOffset'] = fb; fb += view['byteLength']
            while fb % 4: fb += 1
        else:
            s = view.get('byteOffset', 0); nb += binc[s:s + view['byteLength']]
            view['buffer'] = 0; view['byteOffset'] = len(nb) - view['byteLength']
        nv.append(view)
    while len(nb) % 4: nb.append(0)
    j['bufferViews'] = nv
    j['buffers'] = [{'byteLength': len(nb)}] + ([{'byteLength': fb, 'extensions': {'EXT_meshopt_compression': {'fallback': True}}}] if fb else [])
    used = {'EXT_meshopt_compression', 'KHR_mesh_quantization'} if fb else set()
    for k in ('extensionsUsed', 'extensionsRequired'):
        left = [e for e in j.get(k, []) if e in used or (k == 'extensionsUsed' and e == 'KHR_mesh_quantization' and fb)]
        if left: j[k] = left
        else: j.pop(k, None)
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    total = 12 + 8 + len(js) + 8 + len(nb)
    open(dst, 'wb').write(b'glTF' + struct.pack('<II', 2, total) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(nb)) + b'BIN\x00' + bytes(nb))
for a in sys.argv[1:]:
    s, d = a.split('=')
    clips(s, d)
