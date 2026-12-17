# R64: sweeps the rebuilt Solvent's tail round his left side to the front, the crystal tip down on the floor (the locked
# A1 look; owner, 17 Dec). Each tail vertex turns about a vertical axis at the tail's root by an angle that grows with
# its distance from the root, and sinks towards the floor the same way, so the tube keeps its section; the swept part
# follows the Hips bone (its leg weights would drag it about). The R26 curl-tail.py needs tail bones this rig lacks.
# Usage (headless Blender): python3 scripts/bpy-run.py scripts/solvent-tail.py in.glb out.glb [turn_deg drop root_y]
import bpy, sys, math
from mathutils import Vector, Matrix
a = sys.argv[sys.argv.index('--') + 1:]
src, dst = a[0], a[1]
turn = math.radians(float(a[2]) if len(a) > 2 else 132); drop = float(a[3]) if len(a) > 3 else 0.16; y0 = float(a[4]) if len(a) > 4 else 0.08
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
m = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]; mw = m.matrix_world; mi = mw.inverted()
names = {g.index: g.name for g in m.vertex_groups}; hips = m.vertex_groups['Hips']
pts = [(v, mw @ v.co) for v in m.data.vertices]
tail = [(v, p) for v, p in pts if p.y > y0 and p.z < 1.0]
rmax = max(math.hypot(p.x, p.y - y0) for _, p in tail)
n = 0
for v, p in tail:
    r = math.hypot(p.x, p.y - y0)
    s = max(0.0, min(1.0, (r - 0.05) / (rmax - 0.05)))
    th = turn * s * s * (3 - 2 * s) if s < 0.5 else turn * s
    c, sn = math.cos(th), math.sin(th)
    x, y = p.x, p.y - y0
    q = Vector((c * x - sn * y, sn * x + c * y + y0, max(0.0, p.z - drop * s ** 0.7)))
    v.co = mi @ q
    w = min(1.0, s * 3)
    if w > 0:
        for g in list(v.groups):
            if names[g.group] != 'Hips': g.weight *= (1 - w)
        hips.add([v.index], w, 'ADD'); n += 1
print('tail verts', len(tail), 'reweighted', n, 'rmax', round(rmax, 3))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_animations=False, export_skins=True)
