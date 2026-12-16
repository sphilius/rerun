# Gives a newly rigged glb the bone rest orientations of a reference rig (same bone names), keeping every joint's
# world position and the bound mesh unchanged (inverse bind matrices recomputed), so clips made for the reference play the same.
# Feet keep the reference orientation exactly (their toe joint sits elsewhere on a new rig, and aligning to it tips the feet).
# Usage: python3 -I match-rest.py new.glb reference.glb out.glb
import sys, numpy as np, pygltflib
from scipy.spatial.transform import Rotation as Rot
new, ref, out = sys.argv[1:4]
g = pygltflib.GLTF2().load(new); r = pygltflib.GLTF2().load(ref)
def trs(n):
    m = np.eye(4); s = np.array(n.scale or [1,1,1]); q = n.rotation or [0,0,0,1]
    m[:3,:3] = Rot.from_quat(q).as_matrix() * s; m[:3,3] = n.translation or [0,0,0]; return m
def worlds(gl):
    par = {c: i for i, n in enumerate(gl.nodes) for c in (n.children or [])}
    W = {}
    def w(i):
        if i not in W: W[i] = (w(par[i]) if i in par else np.eye(4)) @ trs(gl.nodes[i])
        return W[i]
    for i in range(len(gl.nodes)): w(i)
    return W, par
Wg, pg = worlds(g); Wr, _ = worlds(r)
rrot = {r.nodes[i].name: Rot.from_matrix(Wr[i][:3,:3] / np.linalg.norm(Wr[i][:3,0])).as_matrix() for i in range(len(r.nodes))}
rname = {n.name: k for k, n in enumerate(r.nodes)}; gname = {n.name: k for k, n in enumerate(g.nodes)}
CHAIN = {'Hips': 'Spine02', 'Spine': 'neck'}
def main_child(name):
    if name in CHAIN: return CHAIN[name]
    kids = [r.nodes[c].name for c in (r.nodes[rname[name]].children or []) if r.nodes[c].name in gname]
    return kids[0] if len(kids) == 1 else None
def minrot(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = float(np.dot(a, b))
    if np.linalg.norm(v) < 1e-9: return np.eye(3)
    return Rot.from_rotvec(v / np.linalg.norm(v) * np.arccos(np.clip(c, -1, 1))).as_matrix()
joints = g.skins[0].joints
align = {}
def get_align(i):
    if i in align: return align[i]
    nm = g.nodes[i].name; ch = main_child(nm) if nm in rrot else None
    if nm.endswith('Foot') or nm.endswith('ToeBase'):
        A = np.eye(3)
    elif ch is not None:
        d_old = rrot[nm] @ r.nodes[rname[ch]].translation
        d_new = Wg[gname[ch]][:3,3] - Wg[i][:3,3]
        A = minrot(d_old, d_new)
    else:
        A = get_align(pg[i]) if i in pg else np.eye(3)
    align[i] = A; return A
target = {}
for i in range(len(g.nodes)):
    M = Wg[i].copy(); sc = np.linalg.norm(M[:3,0])
    if i in joints and g.nodes[i].name in rrot: M[:3,:3] = get_align(i) @ rrot[g.nodes[i].name] * sc
    target[i] = M
# rebuild locals top-down from the target worlds
for i in range(len(g.nodes)):
    if i not in joints: continue
    P = target[pg[i]] if i in pg else np.eye(4)
    L = np.linalg.inv(P) @ target[i]
    s = np.linalg.norm(L[:3,:3], axis=0)
    n = g.nodes[i]; n.translation = L[:3,3].tolist(); n.rotation = Rot.from_matrix(L[:3,:3] / s).as_quat().tolist()
    n.scale = None if np.allclose(s, 1, atol=1e-4) else s.tolist(); n.matrix = None
# inverse bind matrices: keep jointWorld' @ ibm' == jointWorld @ ibm
acc = g.accessors[g.skins[0].inverseBindMatrices]; bv = g.bufferViews[acc.bufferView]
blob = bytearray(g.binary_blob()); off = (bv.byteOffset or 0) + (acc.byteOffset or 0)
ibm = np.frombuffer(bytes(blob[off:off+64*len(joints)]), dtype='<f4').reshape(-1,4,4).transpose(0,2,1)
new_ibm = np.stack([np.linalg.inv(target[j]) @ Wg[j] @ ibm[k] for k, j in enumerate(joints)])
blob[off:off+64*len(joints)] = new_ibm.transpose(0,2,1).astype('<f4').tobytes()
g.set_binary_blob(bytes(blob)); g.save(out)
moved = [g.nodes[j].name for j in joints if g.nodes[j].name in rrot]
print('matched', len(moved), 'of', len(joints), 'bones')
