# R28: moves a rig from one Meshy model onto another build of the same character (Pink: the rigged meshy-6-lite preview
# onto the full textured build of the same three views). The textured mesh is fitted to the rigged mesh's bounds, takes
# its skin weights from the nearest surface, smoothed SMOOTH rounds (6) so joints bend without flaps, and is exported on
# the rigged model's armature. Prints how well the two meshes fit; a median gap past a few centimetres means they differ.
# usage (bpy): python -I scripts/reskin-glb.py <rigged.glb> <textured.glb> <out.glb>, then scripts/shrink-glb.py
import bpy, sys, numpy as np
from mathutils import Vector, kdtree
rigged, textured, out = sys.argv[-3:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=rigged)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
src = [o for o in bpy.data.objects if o.type == 'MESH' and o.vertex_groups]
for o in [o for o in bpy.data.objects if o.type == 'MESH' and not o.vertex_groups]: bpy.data.objects.remove(o)
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
arm.animation_data_clear()
for b in arm.pose.bones: b.location = (0,0,0); b.rotation_quaternion = (1,0,0,0); b.rotation_euler = (0,0,0); b.scale = (1,1,1)
bpy.context.view_layer.update()
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=textured)
new = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
def bounds(objs):
    pts = np.array([o.matrix_world @ v.co for o in objs for v in o.data.vertices])
    return pts.min(0), pts.max(0), pts
smin, smax, spts = bounds(src)
for o in new:
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    o.parent = None if o.parent is None else o.parent
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
tmin, tmax, tpts = bounds(new)
print('rigged bounds', smin.round(3), smax.round(3)); print('textured bounds', tmin.round(3), tmax.round(3))
s = (smax[2] - smin[2]) / (tmax[2] - tmin[2])
print('aspect rigged', ((smax - smin) / (smax[2] - smin[2])).round(3), 'textured', ((tmax - tmin) / (tmax[2] - tmin[2])).round(3))
for o in new:
    for v in o.data.vertices:
        v.co = Vector(((v.co.x - (tmin[0] + tmax[0]) / 2) * s + (smin[0] + smax[0]) / 2, (v.co.y - (tmin[1] + tmax[1]) / 2) * s + (smin[1] + smax[1]) / 2, (v.co.z - tmin[2]) * s + smin[2]))
tmin, tmax, tpts = bounds(new)
kd = kdtree.KDTree(len(spts))
for i, p in enumerate(spts): kd.insert(Vector(p), i)
kd.balance()
d = np.array([kd.find(Vector(p))[2] for p in tpts[::7]])
print('fit: median gap %.4f, 95%% %.4f, max %.4f of height %.3f' % (np.median(d), np.percentile(d, 95), d.max(), smax[2] - smin[2]))
s0 = src[0]
import os
SMOOTH = int(os.environ.get('SMOOTH', '6'))
def smooth(o, rounds):
    me = o.data; n = len(me.vertices); g = len(o.vertex_groups)
    W = np.zeros((n, g), dtype=np.float32)
    for v in me.vertices:
        for e in v.groups: W[v.index, e.group] = e.weight
    ed = np.array([e.vertices[:] for e in me.edges])
    # welds vertices that share a position (UV seams split them) so weights stay continuous across seams
    co = np.array([v.co[:] for v in me.vertices]).round(5)
    _, inv = np.unique(co, axis=0, return_inverse=True); inv = inv.ravel(); m = inv.max() + 1
    cnt = np.bincount(inv, minlength=m).astype(np.float32)
    Wm = np.zeros((m, g), dtype=np.float32); np.add.at(Wm, inv, W); Wm /= cnt[:, None]
    a, b = inv[ed[:, 0]], inv[ed[:, 1]]
    deg = np.bincount(np.concatenate([a, b]), minlength=m).astype(np.float32); deg[deg == 0] = 1
    for _ in range(rounds):
        acc = np.zeros_like(Wm); np.add.at(acc, a, Wm[b]); np.add.at(acc, b, Wm[a])
        Wm = 0.5 * Wm + 0.5 * acc / deg[:, None]
    W = Wm[inv]
    top = np.argsort(-W, axis=1)[:, :4]; val = np.take_along_axis(W, top, axis=1); val /= val.sum(1, keepdims=True)
    for vg in o.vertex_groups: vg.remove(range(n))
    for i in range(n):
        for k in range(4):
            if val[i, k] > 0.004: o.vertex_groups[int(top[i, k])].add([i], float(val[i, k]), 'REPLACE')
for o in new:
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    m = o.modifiers.new('dt', 'DATA_TRANSFER'); m.object = s0; m.use_vert_data = True; m.data_types_verts = {'VGROUP_WEIGHTS'}
    m.vert_mapping = 'POLYINTERP_NEAREST'; m.layers_vgroup_select_src = 'ALL'; m.layers_vgroup_select_dst = 'NAME'
    bpy.ops.object.datalayout_transfer(modifier='dt'); bpy.ops.object.modifier_apply(modifier='dt')
    smooth(o, SMOOTH)
    o.parent = arm; o.matrix_parent_inverse = arm.matrix_world.inverted()
    a = o.modifiers.new('Armature', 'ARMATURE'); a.object = arm
for o in src: bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=False, export_skins=True, export_yup=True, export_image_format='AUTO')
print('wrote', out)
