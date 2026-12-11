# R50: puts Ground Knight's sword back in its right hand. The rebuilt model was made from an A-pose picture with
# empty fists (a held weapon fuses to the body in the build), so the blade is the old model's, cut out of it and
# kept here in its own frame (blade.json, blade-colour.webp), with a plain guard, grip and pommel made here. It is
# added as two more primitives of the same mesh, every vertex bound to RightHand alone, so it moves as one piece.
# Usage: python3 -I scripts/ground-knight-sword/add-sword.py rigged.glb out.glb [lean forward, degrees] [turn, degrees]
#   then scripts/shrink-glb.py out.glb=public/assets/models/combo-ground-knight.glb@1536wq
import json, sys, os, numpy as np
from pygltflib import GLTF2, Accessor, BufferView, Primitive, Attributes, Material, PbrMetallicRoughness, TextureInfo, Texture, Image as GImage
here = os.path.dirname(os.path.abspath(__file__))
src, dst = sys.argv[1:3]; lean = float(sys.argv[3]) if len(sys.argv) > 3 else 0.0; turn = float(sys.argv[4]) if len(sys.argv) > 4 else 0.0
b = json.load(open(os.path.join(here, 'blade.json')))
g = GLTF2().load(src); raw = g.binary_blob(); blob = bytearray(raw); prim = g.meshes[0].primitives[0]; skin = g.skins[0]
hand = [g.nodes[j].name for j in skin.joints].index('RightHand')
def read(i, dt, n):
    a = g.accessors[i]; v = g.bufferViews[a.bufferView]
    return np.frombuffer(raw, dtype=dt, count=a.count * n, offset=(v.byteOffset or 0) + (a.byteOffset or 0)).reshape(-1, n)
pos = read(prim.attributes.POSITION, '<f4', 3); joints = read(prim.attributes.JOINTS_0, 'u1', 4); weights = read(prim.attributes.WEIGHTS_0, '<f4', 4)
unit = float(pos[:, 1].max() - pos[:, 1].min()) / 1.75
fist = pos[joints[np.arange(len(pos)), weights.argmax(1)] == hand].mean(0)
def rot(axis, deg):
    c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg)); x, y, z = axis
    return np.array([[c + x*x*(1-c), x*y*(1-c) - z*s, x*z*(1-c) + y*s], [y*x*(1-c) + z*s, c + y*y*(1-c), y*z*(1-c) - x*s], [z*x*(1-c) - y*s, z*y*(1-c) + x*s, c + z*z*(1-c)]])
f = b['frame_in_old_model']; frame = np.array([f['width'], f['normal'], f['axis']]).T
frame = rot((1, 0, 0), lean) @ frame @ rot((0, 0, 1), turn)
def box(lo, hi):
    c = np.array([[x, y, z] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])], float)
    q = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    v = np.concatenate([c[list(a)] for a in q]); t = np.concatenate([[[4*i, 4*i+1, 4*i+2], [4*i, 4*i+2, 4*i+3]] for i in range(6)])
    return v, t
def join(parts):
    vs, ts, n = [], [], 0
    for v, t in parts: vs.append(v); ts.append(np.asarray(t) + n); n += len(v)
    return np.concatenate(vs), np.concatenate(ts)
def normals(v, t):
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); n = np.zeros_like(v)
    for k in range(3): np.add.at(n, t[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def add(data, target=None):
    while len(blob) % 4: blob.append(0)
    g.bufferViews.append(BufferView(buffer=0, byteOffset=len(blob), byteLength=len(data), target=target)); blob.extend(data); return len(g.bufferViews) - 1
def accessor(arr, ctype, kind, target=34962, bounds=False):
    g.accessors.append(Accessor(bufferView=add(arr.tobytes(), target), componentType=ctype, count=len(arr), type=kind, min=arr.min(0).tolist() if bounds else None, max=arr.max(0).tolist() if bounds else None)); return len(g.accessors) - 1
def primitive(v, t, uv, material):
    world = (v @ frame.T) * unit + fist; n = normals(world, t)
    j = np.zeros((len(v), 4), np.uint8); j[:, 0] = hand; w = np.zeros((len(v), 4), np.float32); w[:, 0] = 1
    at = Attributes(POSITION=accessor(world.astype('<f4'), 5126, 'VEC3', bounds=True), NORMAL=accessor(n.astype('<f4'), 5126, 'VEC3'), TEXCOORD_0=accessor(uv.astype('<f4'), 5126, 'VEC2'), JOINTS_0=accessor(j, 5121, 'VEC4'), WEIGHTS_0=accessor(w, 5126, 'VEC4'))
    g.meshes[0].primitives.append(Primitive(attributes=at, indices=accessor(t.astype('<u2').reshape(-1), 5123, 'SCALAR', 34963), material=material, mode=4))
colour = open(os.path.join(here, 'blade-colour.webp'), 'rb').read()
g.images.append(GImage(bufferView=add(colour), mimeType='image/webp')); g.textures.append(Texture(sampler=0, source=len(g.images) - 1))
g.materials.append(Material(name='sword-blade', doubleSided=True, pbrMetallicRoughness=PbrMetallicRoughness(baseColorTexture=TextureInfo(index=len(g.textures) - 1), metallicFactor=0.2, roughnessFactor=0.5)))
g.materials.append(Material(name='sword-hilt', doubleSided=True, pbrMetallicRoughness=PbrMetallicRoughness(baseColorFactor=[0.3, 0.31, 0.34, 1], metallicFactor=0.4, roughnessFactor=0.45)))
bv = np.array(b['pos']); primitive(bv, np.array(b['tri']), np.array(b['uv']), len(g.materials) - 2)
hv, ht = join([box((-0.13, -0.03, 0.09), (0.13, 0.03, 0.125)), box((-0.024, -0.024, -0.17), (0.024, 0.024, 0.09)), box((-0.045, -0.04, -0.23), (0.045, 0.04, -0.17))])
primitive(hv, ht, np.full((len(hv), 2), 0.5), len(g.materials) - 1)
g.buffers[0].byteLength = len(blob); g.set_binary_blob(bytes(blob)); g.save(dst)
tip = ((np.array([0, 0, bv[:, 2].max()]) @ frame.T) * unit + fist) / unit
print(dst, 'fist', (fist / unit).round(3), 'tip', tip.round(3), 'blade', len(b['tri']), 'triangles')
