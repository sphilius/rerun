# R26.2: curl a rigged monster's tail down onto the floor and round to the front (Solvent, laugh-track).
# usage (numpy, scipy, pygltflib): python -I scripts/curl-tail.py <rigged.glb> <out.glb> R0 R1 bot tear ramp
#   made the shipped Solvent with: 0.12 0.18 5 2.5 9, then scripts/shrink-glb.py @2048wq
# R0/R1: inner/outer radius of the tail round its guide; bot: the tail joint the curl starts from (of 24);
# tear: triangles stretched past this many times are dropped (drips torn between segments);
# ramp: how many joints the weight moves from the hips to the floor bone over (longer = no stretched strips when he hunches).
import sys, json, os, numpy as np
from pygltflib import GLTF2
src, out = sys.argv[1], sys.argv[2]
g = GLTF2().load(src)
blob = bytearray(g.binary_blob())
CT = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def acc(i):
    a = g.accessors[i]; bv = g.bufferViews[a.bufferView]
    dt = np.dtype(CT[a.componentType]); n = NC[a.type]
    off = (bv.byteOffset or 0) + (a.byteOffset or 0)
    stride = bv.byteStride or dt.itemsize * n
    assert stride == dt.itemsize * n, 'interleaved'
    arr = np.frombuffer(blob, dtype=dt, count=a.count * n, offset=off).reshape(a.count, n).copy()
    return arr, off
def put(i, arr):
    a = g.accessors[i]; _, off = acc(i)
    b = arr.astype(CT[a.componentType]).tobytes(); blob[off:off + len(b)] = b
    if a.min is not None and a.type == 'VEC3' and a.componentType == 5126:
        a.min = arr.min(0).tolist(); a.max = arr.max(0).tolist()
p = g.meshes[0].primitives[0].attributes
P, _ = acc(p.POSITION); N, _ = acc(p.NORMAL); T, _ = acc(p.TANGENT); J, _ = acc(p.JOINTS_0); W, _ = acc(p.WEIGHTS_0)
# glTF cm -> blender metres: bx = x/100, by = -z/100, bz = y/100
def tob(v): return np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)
def tog(v): return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
B = tob(P)
Bn = tob(N); Bt = tob(T[:, :3])
y, z = B[:, 1], B[:, 2]
guide = np.array([[0, 0.06, 0.8], [0, 0.15, 0.68], [0, 0.28, 0.55], [0, 0.4, 0.47], [0, 0.52, 0.48], [0, 0.62, 0.55], [0, 0.72, 0.66], [0, 0.8, 0.8]])
def resample0(pts, k):
    sg = np.linalg.norm(np.diff(pts, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(sg)]); u = np.linspace(0, s[-1], k)
    return np.stack([np.interp(u, s, pts[:, d]) for d in range(3)], 1)
gd = resample0(guide, 300)
dist = np.linalg.norm(B[:, None, :] - gd[None, ::3, :], axis=2).min(1)
R0, R1 = float(sys.argv[3]) if len(sys.argv) > 3 and sys.argv[3][0] != '-' else 0.2, float(sys.argv[4]) if len(sys.argv) > 4 and sys.argv[4][0] != '-' else 0.28
tail = (dist < R1) & (y > 0.1)
soft = np.clip((R1 - dist) / (R1 - R0), 0, 1)
print('tail verts', tail.sum())
# refine the centerline: mean of the tail verts nearest each guide sample
near = np.linalg.norm(B[tail][:, None, :] - gd[None, ::6, :], axis=2).argmin(1)
cent = np.array([B[tail][near == i].mean(0) if (near == i).sum() > 8 else gd[i * 6] for i in range(gd[::6].shape[0])])
print('centerline', np.round(cent[[0, len(cent)//4, len(cent)//2, -1]], 2))
seg = np.linalg.norm(np.diff(cent, axis=0), axis=1); s_old = np.concatenate([[0], np.cumsum(seg)]); L = s_old[-1]
print('length', L)
def frames(pts):
    t = np.gradient(pts, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
    n = np.zeros_like(t); b = np.zeros_like(t)
    ref = np.array([1.0, 0, 0])
    bb = ref - t[0] * (ref @ t[0]); bb /= np.linalg.norm(bb)
    for i in range(len(pts)):
        if i: 
            bb = bb - t[i] * (bb @ t[i]); bb /= np.linalg.norm(bb)
        b[i] = bb; n[i] = np.cross(bb, t[i])
    return t, n, b
def resample(pts, k):
    sg = np.linalg.norm(np.diff(pts, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(sg)]); u = np.linspace(0, s[-1], k)
    return np.stack([np.interp(u, s, pts[:, d]) for d in range(3)], 1)
NJ = 24
old = resample(cent, NJ + 1)
seglen = np.linalg.norm(np.diff(old, axis=0), axis=1)
bot = int(sys.argv[5]) if len(sys.argv) > 5 and sys.argv[5][0] != '-' else int(np.argmin(old[:, 2]))
print('old pts', np.round(old[[0, 3, 5, 8, 11, 16, 24]], 2))
ctrl = np.array([old[bot], old[bot] + [0.03, 0.1, -0.2]] + json.loads(os.environ.get('TAIL_PATH', '[[0.16, 0.4, 0.07], [0.36, 0.32, 0.06], [0.44, 0.1, 0.06], [0.4, -0.06, 0.15]]')))
from scipy.interpolate import CubicSpline
u = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(ctrl, axis=0), axis=1))])
cs = CubicSpline(u, ctrl, bc_type='natural'); dense = cs(np.linspace(0, u[-1], 2000))
dl = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(dense, axis=0), axis=1))])
remain = seglen[bot:].sum(); scale = dl[-1] / remain; print("remain", remain, "curve", dl[-1], "scale", scale)
new = old.copy()
acc_len = 0.0
for i in range(bot + 1, NJ + 1):
    acc_len += seglen[i - 1] * scale
    j = min(np.searchsorted(dl, acc_len), len(dense) - 1); new[i] = dense[j]
def frames(pts):
    t = np.diff(pts, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
    F = []; bb = np.array([1.0, 0, 0])
    for i in range(len(t)):
        bb = bb - t[i] * (bb @ t[i]); bb /= np.linalg.norm(bb)
        F.append(np.stack([t[i], np.cross(bb, t[i]), bb], 1))
    return np.array(F)
Fo, Fn = frames(old), frames(new)
R = np.einsum('nij,nkj->nik', Fn, Fo)
idx = np.where(tail)[0]
P0 = B[idx]
# continuous parameter along the old polyline
a = old[:-1]; b = old[1:]; ab = b - a
tt = np.clip(np.einsum('vsd,sd->vs', P0[:, None, :] - a[None], ab) / (ab * ab).sum(1)[None], 0, 1)
proj = a[None] + tt[..., None] * ab[None]
dd = np.linalg.norm(P0[:, None, :] - proj, axis=2); sseg = dd.argmin(1)
upar = sseg + tt[np.arange(len(idx)), sseg]
# drips hung down the upright tail; lying on the floor they would stick out like spikes, so pull them in to blobs
pr = proj[np.arange(len(idx)), sseg]
tg = ab[sseg] / np.linalg.norm(ab[sseg], axis=1, keepdims=True)
off = P0 - pr; along = (off * tg).sum(1, keepdims=True) * tg; rad = off - along
rl = np.linalg.norm(rad, axis=1, keepdims=True); RMAX = 0.08
keep_r = np.where(rl > RMAX, RMAX + (rl - RMAX) * 0.1, rl)
drip = (upar > bot) & (upar < NJ - 0.6)
P0 = np.where(drip[:, None], pr + along + rad / np.maximum(rl, 1e-9) * keep_r, P0)
# a stretched tail would thin out: fatten it round its line by TAIL_FAT (R28), more toward the tip
fat = 1 + (float(os.environ.get('TAIL_FAT', '1')) - 1) * np.clip((upar - bot) / 3.0, 0, 1)
P0 = np.where((upar > bot)[:, None], pr + along + (P0 - pr - along) * fat[:, None], P0)
centers = np.arange(NJ) + 0.5
wseg = np.exp(-0.5 * ((upar[:, None] - centers[None]) / 0.8) ** 2); wseg /= wseg.sum(1, keepdims=True)
moved = np.zeros_like(P0); nrm = np.zeros_like(P0); tan = np.zeros_like(P0)
for i in range(NJ):
    w = wseg[:, i:i + 1]
    moved += w * ((P0 - old[i]) @ R[i].T + new[i])
    nrm += w * (Bn[idx] @ R[i].T); tan += w * (Bt[idx] @ R[i].T)
f = upar / NJ
blend = soft[idx] * np.clip((upar - (bot - 2)) / 2.0, 0, 1)
Bnew = B.copy(); Bnew[idx] = P0 * (1 - blend[:, None]) + moved * blend[:, None]
Bn[idx] = Bn[idx] * (1 - blend[:, None]) + nrm * blend[:, None]; Bn[idx] /= np.linalg.norm(Bn[idx], axis=1, keepdims=True)
Bt[idx] = Bt[idx] * (1 - blend[:, None]) + tan * blend[:, None]; Bt[idx] /= np.linalg.norm(Bt[idx], axis=1, keepdims=True)
print('bot joint', bot, 'of', NJ)
# a drip torn between two segments of the tail shows as a long thin stick: drop the torn triangles
pi_ = g.meshes[0].primitives[0].indices
ind_, ioff = acc(pi_); tri_ = ind_.reshape(-1, 3)
def elen(V): return np.stack([np.linalg.norm(V[tri_[:, a]] - V[tri_[:, b]], axis=1) for a, b in ((0, 1), (1, 2), (2, 0))], 1)
TR = float(sys.argv[6]) if len(sys.argv) > 6 and sys.argv[6][0] != '-' else 2.5
torn = (elen(Bnew) > TR * elen(B) + 0.01).any(1)
print('torn triangles', torn.sum(), 'of', len(tri_))
keep = tri_[~torn].reshape(-1)
kb = keep.astype(CT[g.accessors[pi_].componentType]).tobytes(); blob[ioff:ioff + len(kb)] = kb
g.accessors[pi_].count = len(keep)
assert not g.accessors[pi_].byteOffset; g.bufferViews[g.accessors[pi_].bufferView].byteLength = len(kb)
# the tail lies on the floor on its own bone, a child of the armature that no clip moves, so the body can hunch and sway over it
from pygltflib import Node, Accessor, BufferView
arm_i = next(i for i, n in enumerate(g.nodes) if n.name == 'Armature')
g.nodes.append(Node(name='TailRoot', translation=[0, 0, 0], rotation=[0, 0, 0, 1], scale=[1, 1, 1]))
tr = len(g.nodes) - 1
g.nodes[arm_i].children.append(tr)
sk = g.skins[0]
ibm, ibm_off = acc(sk.inverseBindMatrices)
arm_s = (g.nodes[arm_i].scale or [1, 1, 1])[0]
new_ibm = np.eye(4, dtype=np.float32) / arm_s; new_ibm[3, 3] = 1
allibm = np.concatenate([ibm, new_ibm.T.reshape(1, 16)])
data = allibm.astype(np.float32).tobytes()
while len(blob) % 4: blob.append(0)
off = len(blob); blob.extend(data)
g.bufferViews.append(BufferView(buffer=0, byteOffset=off, byteLength=len(data)))
g.accessors.append(Accessor(bufferView=len(g.bufferViews) - 1, componentType=5126, count=len(allibm), type='MAT4'))
sk.inverseBindMatrices = len(g.accessors) - 1
sk.joints.append(tr)
TJ = len(sk.joints) - 1
# the tail follows the hips: joint 0
RAMP = float(sys.argv[7]) if len(sys.argv) > 7 and sys.argv[7][0] != "-" else 2.0
w_h = np.clip((upar - (bot - 2)) / RAMP, 0, 1) ** 1.5
W2 = W.astype(np.float64).copy(); J2 = J.copy()
for vi, wh in zip(idx, w_h):
    w = W2[vi] * (1 - wh)
    slot = np.where((J2[vi] == TJ) & (W2[vi] > 0))[0]
    if len(slot): w[slot[0]] += wh
    else:
        s = w.argmin(); J2[vi, s] = TJ; w[s] = wh
    W2[vi] = w / w.sum()
put(p.POSITION, tog(Bnew)); put(p.NORMAL, tog(Bn))
T2 = T.copy(); T2[:, :3] = tog(Bt); put(p.TANGENT, T2)
put(p.JOINTS_0, J2); put(p.WEIGHTS_0, W2.astype(np.float32))
# R28: a glossy lime puddle of slime under the floor part of the tail and round the crystal, as the owner's target has it, on the floor bone
if os.environ.get('TAIL_PUDDLE', '1') == '1':
    from pygltflib import Primitive, Attributes, Material, PbrMetallicRoughness
    floor = dense[dense[:, 2] < 0.12][::22]
    blobs = [(q[0] + (hash_ - 0.5) * 0.06, q[1] + (hash2 - 0.5) * 0.06, 0.11 + hash_ * 0.06, 0.05 + hash2 * 0.03) for q, hash_, hash2 in zip(floor, np.random.default_rng(7).random(len(floor)), np.random.default_rng(9).random(len(floor)))]
    tip = dense[-1]
    blobs += [(tip[0], tip[1], 0.24, 0.035), (tip[0] - 0.12, tip[1] + 0.1, 0.13, 0.03), (tip[0] + 0.1, tip[1] - 0.08, 0.1, 0.025)]
    vp, vn, ix = [], [], []
    for bx, by, r, h in blobs:
        base = len(vp)
        for i in range(5):
            th = (i / 4) * (np.pi / 2)
            for j in range(16):
                ph = j / 16 * 2 * np.pi
                x, y, z = np.cos(th) * np.cos(ph), np.cos(th) * np.sin(ph), np.sin(th)
                vp.append([bx + x * r, by + y * r * 0.85, 0.004 + z * h]); n = np.array([x / r, y / (r * 0.85), z / h]); vn.append(n / np.linalg.norm(n))
        for i in range(4):
            for j in range(16):
                a_, b_ = base + i * 16 + j, base + i * 16 + (j + 1) % 16
                ix += [a_, b_, a_ + 16, b_, b_ + 16, a_ + 16]
    vp = tog(np.array(vp)).astype(np.float32); vn = tog(np.array(vn)).astype(np.float32)
    def add(arr, ctype, typ, target=None):
        data = arr.tobytes()
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(data)
        g.bufferViews.append(BufferView(buffer=0, byteOffset=o, byteLength=len(data), target=target))
        a = Accessor(bufferView=len(g.bufferViews) - 1, componentType=ctype, count=len(arr), type=typ)
        if typ == 'VEC3' and ctype == 5126: a.min = arr.min(0).tolist(); a.max = arr.max(0).tolist()
        g.accessors.append(a); return len(g.accessors) - 1
    jn = np.zeros((len(vp), 4), np.uint16); jn[:, 0] = TJ; wn = np.zeros((len(vp), 4), np.float32); wn[:, 0] = 1
    g.materials.append(Material(name='slime-puddle', alphaMode='BLEND', doubleSided=False, pbrMetallicRoughness=PbrMetallicRoughness(baseColorFactor=[0.2, 0.36, 0.06, 0.94], metallicFactor=0.0, roughnessFactor=0.08), emissiveFactor=[0.02, 0.04, 0.0]))
    prim = Primitive(attributes=Attributes(POSITION=add(vp, 5126, 'VEC3', 34962), NORMAL=add(vn, 5126, 'VEC3', 34962), JOINTS_0=add(jn, 5123, 'VEC4', 34962), WEIGHTS_0=add(wn, 5126, 'VEC4', 34962)), indices=add(np.array(ix, np.uint32), 5125, 'SCALAR', 34963), material=len(g.materials) - 1)
    g.meshes[0].primitives.append(prim)
    print('puddle blobs', len(blobs))
g.buffers[0].byteLength = len(blob)
g.set_binary_blob(bytes(blob)); g.save(out)
print('wrote', out)
if '--diag' in sys.argv:
    ind, _ = acc(g.meshes[0].primitives[0].indices); tri = ind.reshape(-1, 3)
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
    l0 = np.linalg.norm(B[e[:, 0]] - B[e[:, 1]], axis=1); l1 = np.linalg.norm(Bnew[e[:, 0]] - Bnew[e[:, 1]], axis=1)
    bad = e[(l1 > 3 * l0 + 0.02)]
    vs = np.unique(bad)
    print('bad edges', len(bad), 'verts', len(vs), 'in tail', tail[vs].sum())
    out_v = vs[~tail[vs]]
    print('non-tail bad verts pos pct', np.round(np.percentile(B[out_v], [5, 50, 95], axis=0), 2) if len(out_v) else None)
    in_v = vs[tail[vs]]
    print('tail bad verts pos pct', np.round(np.percentile(B[in_v], [5, 50, 95], axis=0), 2))
    print('dist of non-tail bad', np.round(np.percentile(dist[out_v], [5, 50, 95]), 3) if len(out_v) else None, 'y', np.round(np.percentile(y[out_v],[5,50,95]),2) if len(out_v) else None)
