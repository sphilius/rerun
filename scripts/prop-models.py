# Props swap (17 Dec): turns the Meshy toy props (meshy.ai Meshy Agent, Meshy 6 Lite image-to-3D + texture) into game
# props: simplifies each to TRIS triangles, turns it to the axes the game expects (see TURN) and puts its base centre
# at the origin. Scale is left to the game (modelCopy fits a model to the height asked). Then run scripts/shrink-glb.py
# (@256w) and gltfpack -cc (npm package gltfpack; -si 0.65 -sa for camera, operator and flatbed, -si 0.45 -sa for the fire escape).
# Usage: python3 -I scripts/prop-models.py <folder with <name>-raw.glb> <out folder> [name ...]
import importlib.util, json, os, struct, sys
import numpy as np
import meshoptimizer

TRIS = {'prop-studio-camera': 1800, 'prop-camera-operator': 2200, 'set-flatbed': 1400, 'set-fire-escape-landing': 1800, 'prop-foam-sword': 900,
        'prop-studio-light': 1600, 'set-exec-desk': 1800, 'set-sofa': 1800, 'set-arcade-cabinet': 1600, 'set-crates': 1200}
# Rotations (degrees about x, then y, then z) taking Meshy's export (+y up, front to +z) to the game's axes:
# camera lens to +z (the board camera's lens side); operator facing +z (toward the camera behind which he stands);
# flatbed long side along z; fire-escape rails on its -z (north) and +x (east) sides, ladder on +z (south);
# foam sword along y, pommel up.
# Meshy gave: camera lens +z, operator facing +z, fire-escape rails -z and +x with its ladder +z (all as wanted);
# flatbed long along x; sword lying flat along x (pommel +x, flat side up), so its axes are permuted: y <- x, x <- z, z <- y.
TURN = {'prop-studio-camera': (0, 0, 0), 'prop-camera-operator': (0, 0, 0), 'set-flatbed': (0, 90, 0), 'set-fire-escape-landing': (0, 0, 0), 'prop-foam-sword': [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
        'prop-studio-light': (0, 0, 0), 'set-exec-desk': (0, 0, 0), 'set-sofa': (0, 0, 0), 'set-arcade-cabinet': (0, 0, 0), 'set-crates': (0, 0, 0)}

spec = importlib.util.spec_from_file_location('wp', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'weapon-props.py'))
wp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(wp)


def rot(deg):
    x, y, z = np.radians(deg)
    rx = np.array([[1, 0, 0], [0, np.cos(x), -np.sin(x)], [0, np.sin(x), np.cos(x)]])
    ry = np.array([[np.cos(y), 0, np.sin(y)], [0, 1, 0], [-np.sin(y), 0, np.cos(y)]])
    rz = np.array([[np.cos(z), -np.sin(z), 0], [np.sin(z), np.cos(z), 0], [0, 0, 1]])
    return (rz @ ry @ rx).astype(np.float32)


def build(name, src, dst):
    j, binc = wp.glb_read(src)
    prims = [p for m in j['meshes'] for p in m['primitives']]
    assert len(prims) == 1, f'{name}: {len(prims)} primitives'
    prim = prims[0]
    pos = wp.accessor(j, binc, prim['attributes']['POSITION'], 3).astype(np.float32)
    nor = wp.accessor(j, binc, prim['attributes']['NORMAL'], 3).astype(np.float32)
    uv = wp.accessor(j, binc, prim['attributes']['TEXCOORD_0'], 2).astype(np.float32)
    idx = wp.accessor(j, binc, prim['indices'], 1).astype(np.uint32)
    # The node's own transform, if Meshy set one.
    node = next(n for n in j['nodes'] if 'mesh' in n)
    if 'rotation' in node or 'scale' in node or ('matrix' in node and node['matrix'] != [1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0]):
        raise SystemExit(f'{name}: node transform not handled: {node}')
    out = np.zeros(idx.size, np.uint32)
    n = meshoptimizer.simplify(out, idx, pos, target_index_count=min(idx.size, TRIS[name] * 3), target_error=0.05)
    idx = out[:n]
    used = np.unique(idx)
    remap = np.zeros(pos.shape[0], np.uint32)
    remap[used] = np.arange(used.size, dtype=np.uint32)
    idx, pos, nor, uv = remap[idx], pos[used], nor[used], uv[used]
    r = np.array(TURN[name], np.float32) if isinstance(TURN[name], list) else rot(TURN[name])
    pos, nor = pos @ r.T, nor @ r.T
    lo, hi = pos.min(0), pos.max(0)
    pos = (pos - np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2], np.float32)).astype(np.float32)
    nor = nor.astype(np.float32)
    images = [wp.view(j, binc, im['bufferView']) for im in j['images']]
    chunks, views = [], []

    def add(data, target=None):
        off = sum(len(c) for c in chunks)
        chunks.append(data + b'\0' * (-len(data) % 4))
        v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target:
            v['target'] = target
        views.append(v)
        return len(views) - 1

    acc = [
        {'bufferView': add(pos.tobytes(), 34962), 'componentType': 5126, 'count': len(pos), 'type': 'VEC3', 'min': pos.min(0).tolist(), 'max': pos.max(0).tolist()},
        {'bufferView': add(nor.tobytes(), 34962), 'componentType': 5126, 'count': len(nor), 'type': 'VEC3'},
        {'bufferView': add(uv.tobytes(), 34962), 'componentType': 5126, 'count': len(uv), 'type': 'VEC2'},
        {'bufferView': add(idx.astype(np.uint32).tobytes(), 34963), 'componentType': 5125, 'count': idx.size, 'type': 'SCALAR'},
    ]
    for im, data in zip(j['images'], images):
        im['bufferView'] = add(data)
    j['accessors'] = acc
    j['meshes'] = [{'name': name, 'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'mode': 4, 'material': prim.get('material', 0)}]}]
    j['nodes'] = [{'name': name, 'mesh': 0}]
    j['scenes'] = [{'nodes': [0]}]
    j['scene'] = 0
    j['bufferViews'] = views
    j.pop('animations', None)
    j.pop('skins', None)
    binb = b''.join(chunks)
    j['buffers'] = [{'byteLength': len(binb)}]
    js = json.dumps(j, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    with open(dst, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb)))
        f.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
        f.write(struct.pack('<II', len(binb), 0x004E4942) + binb)
    print(name, 'tris', idx.size // 3, 'size', [round(float(x), 3) for x in (pos.max(0) - pos.min(0))])


if __name__ == '__main__':
    for name in sys.argv[3:] or TURN:
        build(name, f'{sys.argv[1]}/{name}-raw.glb', f'{sys.argv[2]}/{name}.glb')
