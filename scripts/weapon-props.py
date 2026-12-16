# R62.4: turns the five Meshy weapon props (meshy.ai, image-to-3D + texture, muzzle along -X, grip down) into game props:
# paints out logo-like emblems in the colour and normal maps, simplifies to about TRIS triangles, turns the muzzle to +Z,
# scales the longest side to weaponProps.ts LENGTH and puts the grip where the code-built props have it.
# Then run scripts/shrink-glb.py on the outputs.
# Usage: python3 -I scripts/weapon-props.py <folder with {torch,reel,sparkler,mortar,lens}-raw.glb> <out folder>
import io, json, struct, sys
import numpy as np
import meshoptimizer
from PIL import Image, ImageFilter

LENGTH = 0.42
TRIS = 12000
GRIP_AT = np.array([0, -0.1, -0.08])
GRIP = {'torch': (0.55, -0.2), 'reel': (0.65, -0.2), 'sparkler': (0.65, -0.15), 'mortar': (0.3, -0.2), 'lens': (0.6, -0.25)}
# Boxes in the 2048 px colour map (x0, y0, x1, y1) to repaint in the body colour around them: the crests Meshy put on
# Blue read like a known franchise insignia; Red's gold badges carried a faint bird and become plain plates.
PAINT = {'reel': [(160, 544, 320, 670), (1086, 1130, 1224, 1280)], 'torch': [(1478, 386, 1604, 512), (326, 1616, 456, 1744)]}


def glb_read(path):
    b = open(path, 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + jl])
    o = 20 + jl
    bl = struct.unpack('<I', b[o:o + 4])[0]
    return j, b[o + 8:o + 8 + bl]


def view(j, binc, i):
    v = j['bufferViews'][i]
    return binc[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]


def accessor(j, binc, i, width):
    a = j['accessors'][i]
    dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']]
    v = j['bufferViews'][a['bufferView']]
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    arr = np.frombuffer(binc, dt, a['count'] * width, off)
    return arr.reshape(-1, width) if width > 1 else arr


def repaint(img, boxes):
    img = img.convert('RGB')
    a = np.asarray(img).astype(np.float32).copy()
    for x0, y0, x1, y1 in boxes:
        patch = a[y0:y1, x0:x1]
        ring = np.concatenate([a[y0 - 6:y0, x0:x1].reshape(-1, 3), a[y1:y1 + 6, x0:x1].reshape(-1, 3), a[y0:y1, x0 - 6:x0].reshape(-1, 3), a[y0:y1, x1:x1 + 6].reshape(-1, 3)])
        body = np.median(ring, axis=0)
        gold = np.median(patch.reshape(-1, 3), axis=0)
        fill = gold if np.abs(gold - body).sum() > 60 and gold[0] > gold[2] + 40 else body
        far = np.abs(patch - body).sum(axis=2) > 20
        patch[far] = fill
    out = Image.fromarray(a.clip(0, 255).astype(np.uint8))
    soft = out.filter(ImageFilter.GaussianBlur(2))
    for x0, y0, x1, y1 in boxes:
        out.paste(soft.crop((x0, y0, x1, y1)), (x0, y0))
    return out


def flatten(img, boxes):
    img = img.convert('RGB')
    for x0, y0, x1, y1 in boxes:
        img.paste((128, 128, 255), (x0, y0, x1, y1))
    return img


def build(name, src, dst):
    j, binc = glb_read(src)
    prim = j['meshes'][0]['primitives'][0]
    pos = accessor(j, binc, prim['attributes']['POSITION'], 3).astype(np.float32)
    nor = accessor(j, binc, prim['attributes']['NORMAL'], 3).astype(np.float32)
    uv = accessor(j, binc, prim['attributes']['TEXCOORD_0'], 2).astype(np.float32)
    idx = accessor(j, binc, prim['indices'], 1).astype(np.uint32)
    out = np.zeros(idx.size, np.uint32)
    n = meshoptimizer.simplify(out, idx, pos, target_index_count=min(idx.size, TRIS * 3), target_error=0.02)
    idx = out[:n]
    used = np.unique(idx)
    remap = np.full(pos.shape[0], 0, np.uint32)
    remap[used] = np.arange(used.size, dtype=np.uint32)
    idx, pos, nor, uv = remap[idx], pos[used], nor[used], uv[used]
    gx, gy = GRIP[name]
    s = LENGTH / float((pos.max(0) - pos.min(0)).max())
    rot = lambda p: np.stack([p[:, 2], p[:, 1], -p[:, 0]], axis=1)
    pos = (rot(pos - np.array([gx, gy, 0], np.float32)) * s + GRIP_AT).astype(np.float32)
    nor = rot(nor).astype(np.float32)
    images = []
    colour = j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
    normal = j['textures'][j['materials'][0]['normalTexture']['index']]['source']
    for k, im in enumerate(j['images']):
        data = view(j, binc, im['bufferView'])
        if k in (colour, normal) and name in PAINT:
            img = Image.open(io.BytesIO(data))
            img = repaint(img, PAINT[name]) if k == colour else flatten(img, PAINT[name])
            b = io.BytesIO()
            img.save(b, 'PNG')
            data, im['mimeType'] = b.getvalue(), 'image/png'
        images.append(data)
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
    j['meshes'] = [{'name': f'weapon-{name}', 'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'mode': 4, 'material': 0}]}]
    j['nodes'] = [{'name': f'weapon-{name}', 'mesh': 0}]
    j['scenes'] = [{'nodes': [0]}]
    j['scene'] = 0
    j['bufferViews'] = views
    binb = b''.join(chunks)
    j['buffers'] = [{'byteLength': len(binb)}]
    js = json.dumps(j, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    with open(dst, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb)))
        f.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
        f.write(struct.pack('<II', len(binb), 0x004E4942) + binb)
    print(name, 'tris', idx.size // 3, 'size', [round(x, 3) for x in (pos.max(0) - pos.min(0))])


if __name__ == '__main__':
    for w in GRIP:
        build(w, f'{sys.argv[1]}/{w}-raw.glb', f'{sys.argv[2]}/weapon-{w}.glb')
