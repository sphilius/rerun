# recentre.py in.glb out.glb old.glb : move the mesh so its box is centred on the origin and scale it so its
# largest side matches the old model's (the single mechs are placed by their centre, as Meshy's raw output was).
import sys, numpy as np
from pygltflib import GLTF2
src,dst,old=sys.argv[1:4]
def box(g):
    lo=np.full(3,1e9); hi=-lo
    for m in g.meshes:
        for p in m.primitives:
            a=g.accessors[p.attributes.POSITION]; lo=np.minimum(lo,a.min); hi=np.maximum(hi,a.max)
    return lo,hi
olo,ohi=box(GLTF2().load(old)); g=GLTF2().load(src); lo,hi=box(g)
s=float((ohi-olo).max()/(hi-lo).max()); c=(lo+hi)/2
blob=bytearray(g.binary_blob()); seen=set()
for m in g.meshes:
    for p in m.primitives:
        i=p.attributes.POSITION
        if i in seen: continue
        seen.add(i); a=g.accessors[i]; bv=g.bufferViews[a.bufferView]; assert a.componentType==5126 and not bv.byteStride
        off=(bv.byteOffset or 0)+(a.byteOffset or 0)
        v=np.frombuffer(blob,dtype='<f4',count=a.count*3,offset=off).reshape(-1,3).copy(); v=((v-c)*s).astype('<f4')
        blob[off:off+v.nbytes]=v.tobytes(); a.min=v.min(0).tolist(); a.max=v.max(0).tolist()
assert all(n.rotation is None and n.scale is None and n.translation is None and n.matrix is None for n in g.nodes), 'node transforms present'
g.set_binary_blob(bytes(blob)); g.save(dst); print(dst,'scale',round(s,4),'box',box(g))
