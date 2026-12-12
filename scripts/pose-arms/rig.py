# R50: small posing kit. Loads a rigged hero GLB and a stance clip, poses the skeleton, skins the mesh,
# and solves an arm (upper arm free, elbow hinge + forearm twist, wrist) so the palm lands on a target
# while the forearm and hand stay outside the body.
import json, numpy as np
from pygltflib import GLTF2
from scipy.spatial.transform import Rotation as R
from scipy.spatial import cKDTree

class Rig:
    def __init__(s, path):
        g = GLTF2().load(path); b = g.binary_blob(); s.g = g
        def acc(i):
            a = g.accessors[i]; bv = g.bufferViews[a.bufferView]
            n = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a.type]
            dt = {5126:'<f4',5123:'<u2',5121:'u1',5125:'<u4'}[a.componentType]
            off = (bv.byteOffset or 0) + (a.byteOffset or 0)
            st = bv.byteStride or (n*np.dtype(dt).itemsize)
            raw = np.frombuffer(b, dtype='u1', count=st*(a.count-1)+n*np.dtype(dt).itemsize, offset=off)
            if st == n*np.dtype(dt).itemsize: arr = raw.view(dt).reshape(a.count, n)
            else: arr = np.stack([raw[i*st:i*st+n*np.dtype(dt).itemsize].view(dt) for i in range(a.count)])
            if a.normalized: arr = arr.astype(float)/{'u1':255,'<u2':65535}[dt]
            return arr.astype(float) if dt=='<f4' or a.normalized else arr
        s.names = [n.name for n in g.nodes]; s.idx = {n:i for i,n in enumerate(s.names)}
        s.parent = {c:i for i,n in enumerate(g.nodes) for c in (n.children or [])}
        s.T = [np.array(n.translation or [0,0,0], float) for n in g.nodes]
        s.Rr = [R.from_quat(n.rotation or [0,0,0,1]) for n in g.nodes]
        s.S = [np.array(n.scale or [1,1,1], float) for n in g.nodes]
        sk = g.skins[0]; s.joints = sk.joints; s.ibm = acc(sk.inverseBindMatrices).reshape(-1,4,4).transpose(0,2,1)
        p = g.meshes[0].primitives[0]
        s.V = acc(p.attributes.POSITION); s.N = acc(p.attributes.NORMAL)
        s.J = acc(p.attributes.JOINTS_0).astype(int); s.W = acc(p.attributes.WEIGHTS_0)
        s.W = s.W / s.W.sum(1, keepdims=True)
        s.order = []
        def walk(i):
            s.order.append(i)
            for c in (g.nodes[i].children or []): walk(c)
        for r in g.scenes[0].nodes: walk(r)
        # per-vertex weight by bone name
        s.jn = [s.names[j] for j in s.joints]
    def wof(s, bones):
        ids = [k for k,n in enumerate(s.jn) if n in bones]
        return sum(((s.J==k)*s.W).sum(1) for k in ids)
    def world(s, local=None, hips=None):
        local = local or {}; M = {}
        for i in s.order:
            n = s.names[i]; m = np.eye(4)
            r = local.get(n, s.Rr[i]); m[:3,:3] = r.as_matrix() * s.S[i]
            m[:3,3] = hips if (n=='Hips' and hips is not None) else s.T[i]
            M[i] = M[s.parent[i]] @ m if i in s.parent else m
        return M
    def skin(s, M, mask=None):
        V = s.V if mask is None else s.V[mask]; N = s.N if mask is None else s.N[mask]
        J = s.J if mask is None else s.J[mask]; W = s.W if mask is None else s.W[mask]
        B = np.stack([M[j] @ s.ibm[k] for k,j in enumerate(s.joints)])
        Vh = np.c_[V, np.ones(len(V))]
        out = np.zeros((len(V),3)); on = np.zeros((len(V),3))
        for c in range(4):
            m = B[J[:,c]]; w = W[:,c:c+1]
            out += w * np.einsum('nij,nj->ni', m[:,:3,:], Vh)
            on += w * np.einsum('nij,nj->ni', m[:,:3,:3], N)
        return out, on/np.linalg.norm(on,axis=1,keepdims=True)

def clip_local(rig, clips, name, key=0):
    c = clips[name]; loc = {}; hips = None
    for k,v in c.items():
        b, prop = k.rsplit('.',1)
        if prop=='quaternion':
            q = np.array(v['values']).reshape(-1,4); loc[b] = R.from_quat(q[min(key,len(q)-1)])
        elif prop=='position' and b=='Hips':
            p = np.array(v['values']).reshape(-1,3); hips = p[min(key,len(p)-1)]
    return loc, hips
