# R53.4: Retargets clips from a Meshy web rig (MeshyRig) onto one target model's own skeleton: each bone turns by the source's
# world turn from its rest, after its rest is first turned to point where the source bone points at rest, so the target
# copies the source pose whatever its bind orientations or rest pose. Usage: python3 -I scripts/retarget-clips.py web.glb target.glb out.glb [prefix]
import sys, numpy as np, pygltflib
from scipy.spatial.transform import Rotation as Rot, Slerp
web, ref, out = sys.argv[1:4]; prefix = sys.argv[4] if len(sys.argv) > 4 else 'M_'
g = pygltflib.GLTF2().load(web); r = pygltflib.GLTF2().load(ref)
def acc(gl, i):
    a = gl.accessors[i]; v = gl.bufferViews[a.bufferView]; n = {'SCALAR':1,'VEC3':3,'VEC4':4}[a.type]
    return np.frombuffer(gl.binary_blob(), '<f4', a.count*n, (v.byteOffset or 0)+(a.byteOffset or 0)).reshape(a.count, n)
def trs(t, q, s):
    m = np.eye(4); m[:3,:3] = Rot.from_quat(q).as_matrix() * np.array(s); m[:3,3] = t; return m
def rest(n): return (np.array(n.translation or [0,0,0],float), np.array(n.rotation or [0,0,0,1],float), np.array(n.scale or [1,1,1],float))
gpar = {c:i for i,n in enumerate(g.nodes) for c in (n.children or [])}
rpar = {c:i for i,n in enumerate(r.nodes) for c in (n.children or [])}
gname = {n.name:i for i,n in enumerate(g.nodes)}; rname = {n.name:i for i,n in enumerate(r.nodes)}
def worlds(gl, par, loc):
    W = {}
    def w(i):
        if i not in W: W[i] = (w(par[i]) if i in par else np.eye(4)) @ trs(*loc[i])
        return W[i]
    for i in range(len(gl.nodes)): w(i)
    return W
grest = {i: rest(n) for i,n in enumerate(g.nodes)}; rrest = {i: rest(n) for i,n in enumerate(r.nodes)}
Wg0 = worlds(g, gpar, grest); Wr0 = worlds(r, rpar, rrest)
def rot(M): return M[:3,:3] / np.linalg.norm(M[:3,:3], axis=0)
bones = [n.name for n in r.nodes if n.name in gname and n.name in {m.name for m in r.nodes if any(m is r.nodes[j] for sk in r.skins for j in sk.joints)}]
CHAIN = {'Hips': 'Spine02', 'Spine': 'neck', 'Head': 'head_end'}
def minrot(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = float(np.dot(a, b))
    if np.linalg.norm(v) < 1e-9: return np.eye(3)
    return Rot.from_rotvec(v / np.linalg.norm(v) * np.arccos(np.clip(c, -1, 1))).as_matrix()
def kid(name):
    if name in CHAIN and CHAIN[name] in gname and CHAIN[name] in rname: return CHAIN[name]
    ks = [r.nodes[c].name for c in (r.nodes[rname[name]].children or []) if r.nodes[c].name in gname]
    return ks[0] if len(ks) == 1 else None
Cfix = {}
def cfix(b):
    if b in Cfix: return Cfix[b]
    k = kid(b)
    if k is not None:
        C = minrot(Wr0[rname[k]][:3,3] - Wr0[rname[b]][:3,3], Wg0[gname[k]][:3,3] - Wg0[gname[b]][:3,3])
    else:
        p = rpar.get(rname[b]); C = cfix(r.nodes[p].name) if p is not None and r.nodes[p].name in gname else np.eye(3)
    Cfix[b] = C; return C
hips_h_g = Wg0[gname['Hips']][1,3]; hips_h_r = Wr0[rname['Hips']][1,3]; k = hips_h_r / hips_h_g
blob = bytearray(); r.animations = []
r.accessors = []; r.bufferViews = []; r.buffers = []
for n in r.nodes: n.mesh = None; n.skin = None
r.nodes = r.nodes
r.meshes = []; r.skins = []; r.materials = []; r.textures = []; r.images = []; r.samplers = []
def put(arr, typ):
    arr = np.ascontiguousarray(arr, '<f4'); off = len(blob); blob.extend(arr.tobytes())
    while len(blob) % 4: blob.append(0)
    r.bufferViews.append(pygltflib.BufferView(buffer=0, byteOffset=off, byteLength=arr.nbytes))
    a = pygltflib.Accessor(bufferView=len(r.bufferViews)-1, componentType=5126, count=len(arr), type=typ)
    if typ == 'SCALAR': a.min = [float(arr.min())]; a.max = [float(arr.max())]
    r.accessors.append(a); return len(r.accessors)-1
for an in g.animations:
    tracks = {}; times = set()
    for ch in an.channels:
        sm = an.samplers[ch.sampler]; t = acc(g, sm.input).reshape(-1); v = acc(g, sm.output)
        tracks[(ch.target.node, ch.target.path)] = (t, v); times.update(np.round(t, 4).tolist())
    T = np.array(sorted(times)); T = np.linspace(0, T.max(), int(round(T.max()*30))+1)
    def sample(node, path, base):
        if (node, path) not in tracks: return np.repeat(base[None], len(T), 0)
        t, v = tracks[(node, path)]
        if path == 'rotation':
            if len(t) == 1: return np.repeat(v[:1], len(T), 0)
            return Slerp(t, Rot.from_quat(v))(np.clip(T, t[0], t[-1])).as_quat()
        return np.stack([np.interp(T, t, v[:,c]) for c in range(3)], 1)
    loc = {i: (sample(i,'translation',grest[i][0]), sample(i,'rotation',grest[i][1]), grest[i][2]) for i in range(len(g.nodes))}
    outq = {b: [] for b in bones}; hipsT = []
    for f in range(len(T)):
        W = worlds(g, gpar, {i: (loc[i][0][f], loc[i][1][f], loc[i][2]) for i in loc})
        Wt = {}
        for b in bones:
            gi, ri = gname[b], rname[b]
            Wt[b] = rot(W[gi]) @ rot(Wg0[gi]).T @ cfix(b) @ rot(Wr0[ri])
        for b in bones:
            ri = rname[b]; p = rpar.get(ri); pn = r.nodes[p].name if p is not None else None
            P = Wt[pn] if pn in Wt else rot(Wr0[p])
            outq[b].append(Rot.from_matrix(P.T @ Wt[b]).as_quat())
        d = (W[gname['Hips']][:3,3] - Wg0[gname['Hips']][:3,3]) * k
        P = Wr0[rpar[rname['Hips']]]
        hipsT.append(rrest[rname['Hips']][0] + np.linalg.inv(P[:3,:3]) @ d)
    ti = put(T, 'SCALAR'); samplers = []; chans = []
    for b in bones:
        q = np.array(outq[b]); q[1:] *= np.sign(np.sum(q[1:]*q[:-1], 1))[:, None]
        q = np.cumprod(np.r_[[1], np.sign(np.sum(q[1:]*q[:-1],1))])[:,None] * np.array(outq[b])
        samplers.append(pygltflib.AnimationSampler(input=ti, output=put(q,'VEC4')))
        chans.append(pygltflib.AnimationChannel(sampler=len(samplers)-1, target=pygltflib.AnimationChannelTarget(node=rname[b], path='rotation')))
    samplers.append(pygltflib.AnimationSampler(input=ti, output=put(np.array(hipsT),'VEC3')))
    chans.append(pygltflib.AnimationChannel(sampler=len(samplers)-1, target=pygltflib.AnimationChannelTarget(node=rname['Hips'], path='translation')))
    r.animations.append(pygltflib.Animation(name=prefix+an.name, samplers=samplers, channels=chans))
    print(an.name, len(T))
r.buffers = [pygltflib.Buffer(byteLength=len(blob))]; r.set_binary_blob(bytes(blob)); r.save(out)
