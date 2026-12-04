# R24: aims chosen bones of one clip in a Meshy animation file at directions in the model's space (x the model's
# left, y up, z its front), parent first, by the shortest turn from where each bone points in every key, and writes a
# copy for scripts/pack-clips.py. Needs numpy, scipy and pygltflib.
# usage: python3 -I scripts/aim-clip.py in.glb out.glb <clip> 'Bone:x,y,z;Bone:x,y,z'
# Keisha's stance: stance-red2.glb 'LeftArm:0.85,0.05,0.5;LeftForeArm:0.75,0.35,0.55;LeftHand:0.3,0.9,0.3'
# Dolly's stance: stance-blue.glb 'RightArm:-0.45,-0.7,0.45;RightForeArm:-0.85,0.3,0.4;RightHand:-0.85,0.3,0.4;
#   LeftArm:0.2,-0.8,0.55;LeftForeArm:-0.9,0.3,0.3;LeftHand:-0.9,0.3,0.3'
import sys, numpy as np, pygltflib
from scipy.spatial.transform import Rotation as R
src, dst, clipname, spec = sys.argv[1:5]
aims = [(b.split(':')[0], np.array([float(v) for v in b.split(':')[1].split(',')])) for b in spec.split(';') if b]
g = pygltflib.GLTF2().load(src); blob = bytearray(g.binary_blob())
names = [n.name for n in g.nodes]
parent = {c: i for i, n in enumerate(g.nodes) for c in (n.children or [])}
def acc_arr(ai, comps):
    a = g.accessors[ai]; bv = g.bufferViews[a.bufferView]; off = bv.byteOffset + (a.byteOffset or 0)
    return off, np.frombuffer(bytes(blob[off:off + a.count * comps * 4]), dtype='<f4').reshape(a.count, comps).copy()
anim = next(a for a in g.animations if a.name == clipname)
rot = {}
for c in anim.channels:
    if c.target.path == 'rotation':
        off, arr = acc_arr(anim.samplers[c.sampler].output, 4); rot[c.target.node] = (off, arr)
def local_q(i, k):
    if i in rot: return rot[i][1][min(k, len(rot[i][1]) - 1)]
    return np.array(g.nodes[i].rotation or [0, 0, 0, 1], float)
def world(i, k):
    q = R.from_quat(local_q(i, k)); p = parent.get(i)
    while p is not None:
        q = R.from_quat(local_q(p, k)) * q; p = parent.get(p)
    return q
keys = max(len(v[1]) for v in rot.values())
for name, d in aims:
    i = names.index(name); d = d / np.linalg.norm(d)
    kids = g.nodes[i].children or []; t = np.array(g.nodes[kids[0]].translation, float) if kids else np.array([0, 1.0, 0]); t /= np.linalg.norm(t)
    for k in range(keys):
        W = world(i, k); cur = W.apply(t)
        axis = np.cross(cur, d); s = np.linalg.norm(axis); ang = np.arctan2(s, np.dot(cur, d))
        turn = R.from_rotvec(axis / s * ang) if s > 1e-9 else R.identity()
        pw = world(parent[i], k)
        newl = (pw.inv() * turn * W).as_quat()
        off, arr = rot[i]; arr[min(k, len(arr) - 1)] = newl
for i, (off, arr) in rot.items():
    blob[off:off + arr.nbytes] = arr.astype('<f4').tobytes()
g.set_binary_blob(bytes(blob)); g.save(dst)
print('aimed', [a[0] for a in aims], 'keys', keys)
