# Makes the silver chest shield and shoulder pads of a rigged suit move as rigid armour: shield verts bound to Spine,
# pad verts to their shoulder (70%) and Spine (30%). Silver = low-saturation light texels of the colour map.
# Usage: python3 -I rigid-armour.py in.glb out.glb [preview.png]
import sys, io, numpy as np, pygltflib
from PIL import Image
src, dst = sys.argv[1:3]
g = pygltflib.GLTF2().load(src); blob = bytearray(g.binary_blob())
pr = g.meshes[0].primitives[0]; at = pr.attributes
def view(i, dt, n):
    a = g.accessors[i]; bv = g.bufferViews[a.bufferView]; off = (bv.byteOffset or 0) + (a.byteOffset or 0)
    return off, np.frombuffer(bytes(blob[off:off + a.count * n * np.dtype(dt).itemsize]), dtype=dt).reshape(a.count, n).copy()
_, P = view(at.POSITION, '<f4', 3); _, UV = view(at.TEXCOORD_0, '<f4', 2)
jo, J = view(at.JOINTS_0, 'u1', 4); wo, Wt = view(at.WEIGHTS_0, '<f4', 4)
tex = g.textures[g.materials[pr.material].pbrMetallicRoughness.baseColorTexture.index].source
bv = g.bufferViews[g.images[tex].bufferView]; img = Image.open(io.BytesIO(bytes(blob[(bv.byteOffset or 0):(bv.byteOffset or 0) + bv.byteLength]))).convert('RGB')
hsv = np.asarray(img.convert('HSV')).astype(float) / 255; H, Wd = hsv.shape[:2]
px = np.clip((UV[:, 0] % 1) * Wd, 0, Wd - 1).astype(int); py = np.clip((UV[:, 1] % 1) * H, 0, H - 1).astype(int)
sat = hsv[py, px, 1]; val = hsv[py, px, 2]; silver = (sat < 0.2) & (val > 0.4)
joints = g.skins[0].joints; jn = [g.nodes[j].name for j in joints]; ix = {n: k for k, n in enumerate(jn)}
import importlib.util
def world(name):
    par = {c: i for i, n in enumerate(g.nodes) for c in (n.children or [])}
    from scipy.spatial.transform import Rotation as R
    i = next(k for k, n in enumerate(g.nodes) if n.name == name); M = np.eye(4)
    chain = []
    while True:
        chain.append(i)
        if i not in par: break
        i = par[i]
    for i in reversed(chain):
        n = g.nodes[i]; T = np.eye(4); T[:3, :3] = R.from_quat(n.rotation or [0, 0, 0, 1]).as_matrix() * np.array(n.scale or [1, 1, 1]); T[:3, 3] = n.translation or [0, 0, 0]; M = M @ T
    return M[:3, 3]
sp01 = world('Spine01'); lsh = world('LeftArm'); rsh = world('RightArm'); neck = world('neck')
cx = (lsh[0] + rsh[0]) / 2; half = abs(lsh[0] - rsh[0]) / 2
top = neck[1] + 0.02
ax = np.abs(P[:, 0] - cx); arm_y = (lsh[1] + rsh[1]) / 2
padzone = (ax > half * 0.55) & (P[:, 1] > arm_y - 0.06) & (ax < half + 0.17)
body = silver & (P[:, 1] > sp01[1]) & (P[:, 1] < top) & ((ax < half + 0.05) | padzone)
pads = body & padzone
shield = body & ~pads
def setw(mask, pairs):
    J[mask] = 0; Wt[mask] = 0
    for k, (n, w) in enumerate(pairs): J[mask, k] = ix[n]; Wt[mask, k] = w
setw(shield, [('Spine', 1.0)])
left = pads & ((P[:, 0] - cx) * np.sign(lsh[0] - cx) > 0)
setw(left, [('LeftShoulder', 0.7), ('Spine', 0.3)]); setw(pads & ~left, [('RightShoulder', 0.7), ('Spine', 0.3)])
blob[jo:jo + J.nbytes] = J.astype('u1').tobytes(); blob[wo:wo + Wt.nbytes] = Wt.astype('<f4').tobytes()
g.set_binary_blob(bytes(blob)); g.save(dst)
print('shield', int(shield.sum()), 'pads', int(pads.sum()), 'silver', int(silver.sum()), 'of', len(P))
if len(sys.argv) > 3:
    im = Image.new('RGB', (600, 800), (20, 20, 20)); d = np.asarray(im).copy()
    s = 380; X = ((P[:, 0] - cx) * s + 300).astype(int); Y = (800 - P[:, 1] * s - 40).astype(int)
    ok = (X >= 0) & (X < 600) & (Y >= 0) & (Y < 800) & (P[:, 2] > np.median(P[:, 2]))
    col = np.where(shield[:, None], [255, 80, 80], np.where(pads[:, None], [80, 160, 255], np.where(silver[:, None], [200, 200, 200], [90, 60, 60])))
    d[Y[ok], X[ok]] = col[ok]; Image.fromarray(d.astype('uint8')).save(sys.argv[3])
