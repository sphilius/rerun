# Bake-off normaliser, run in Blender 4+/5 in the background:
#   blender -b --factory-startup -P normalize.py -- in.glb out.glb <height m> <max tris> report.json
# Joins the meshes, records the raw numbers (tris, parts, UVs, materials, size, pivot, facing), applies the
# transforms, collapses to the triangle budget, scales to the height, puts the pivot at the feet's centre and
# exports a GLB with its textures. Nothing is hand-edited: any manual fix is a separate rescue pass.
import bpy, bmesh, sys, json, time
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
src, dst, height, max_tris, report = a[0], a[1], float(a[2]), int(a[3]), a[4]
t0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

def numbers(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    tris = sum(len(f.verts) - 2 for f in bm.faces)
    non_manifold = sum(1 for e in bm.edges if not e.is_manifold)
    parts = 0
    seen = set()
    for v in bm.verts:
        if v.index in seen:
            continue
        parts += 1
        stack = [v]
        while stack:
            x = stack.pop()
            if x.index in seen:
                continue
            seen.add(x.index)
            stack.extend(e.other_vert(x) for e in x.link_edges)
    bm.free()
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    lo = Vector((min(p.x for p in bb), min(p.y for p in bb), min(p.z for p in bb)))
    hi = Vector((max(p.x for p in bb), max(p.y for p in bb), max(p.z for p in bb)))
    return {
        'tris': tris, 'verts': len(o.data.vertices), 'parts': parts, 'nonManifoldEdges': non_manifold,
        'uvLayers': len(o.data.uv_layers), 'materials': len(o.data.materials),
        'sizeXYZ': [round(v, 4) for v in (hi - lo)], 'minXYZ': [round(v, 4) for v in lo],
    }

raw = numbers(obj)
# Weld vertices the importer split at UV and normal seams, so parts and edges count real geometry and the
# collapse can work across seams (UVs live on loops, so welding keeps them).
bm = bmesh.new()
bm.from_mesh(obj.data)
before = len(bm.verts)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
welded = before - len(bm.verts)
bm.to_mesh(obj.data)
bm.free()
raw['weldedVerts'] = welded
raw['afterWeld'] = {k: v for k, v in numbers(obj).items() if k in ('parts', 'nonManifoldEdges', 'verts')}
if raw['tris'] > max_tris:
    m = obj.modifiers.new('dec', 'DECIMATE')
    m.decimate_type = 'COLLAPSE'
    m.ratio = max_tris / raw['tris'] * 0.98
    m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=m.name)
# Blender is Z up; the glTF exporter turns it back to Y up.
size = raw['sizeXYZ']
k = height / size[2] if size[2] > 0 else 1
obj.scale = (k, k, k)
bpy.ops.object.transform_apply(scale=True)
bb = [Vector(c) for c in obj.bound_box]
centre = Vector(((min(p.x for p in bb) + max(p.x for p in bb)) / 2, (min(p.y for p in bb) + max(p.y for p in bb)) / 2, min(p.z for p in bb)))
obj.data.transform(__import__('mathutils').Matrix.Translation(-centre))
norm = numbers(obj)
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', use_selection=False, export_yup=True, export_apply=True)
json.dump({'src': src, 'dst': dst, 'raw': raw, 'normalised': norm, 'scale': round(k, 5), 'pivotMoved': [round(v, 4) for v in centre], 'seconds': round(time.time() - t0, 1)}, open(report, 'w'), indent=2)
print('normalised', dst, raw['tris'], '->', norm['tris'])
