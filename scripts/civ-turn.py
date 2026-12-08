# prep-render.py in.glb out_base turn_deg: rotate about Z, feet to z=0 centred, export GLB, and render front (-Y camera looking +Y) with Cycles CPU
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
src, base, turn = a[0], a[1], float(a[2])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
o = [x for x in bpy.context.scene.objects if x.type == 'MESH'][0]
bpy.context.view_layer.objects.active = o; o.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
from mathutils import Matrix
o.data.transform(Matrix.Rotation(math.radians(turn), 4, 'Z')); o.data.update()
bb = [Vector(c) for c in o.bound_box]
c = Vector(((min(p.x for p in bb)+max(p.x for p in bb))/2, (min(p.y for p in bb)+max(p.y for p in bb))/2, min(p.z for p in bb)))
o.data.transform(__import__('mathutils').Matrix.Translation(-c))
bpy.ops.export_scene.gltf(filepath=base + '.glb', export_format='GLB', use_selection=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16
sc.render.resolution_x, sc.render.resolution_y = 480, 640
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (0, -4.2, 0.95); cam.rotation_euler = (math.radians(90), 0, 0); cam.data.lens = 50
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 1.2
for loc in [(-2,-3,3),(2,-3,2)]:
    L = bpy.data.objects.new('l', bpy.data.lights.new('l','AREA')); L.data.energy = 400; L.location = loc; sc.collection.objects.link(L)
    L.rotation_euler = (Vector((0,0,1))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
sc.render.filepath = base + '-front.png'; bpy.ops.render.render(write_still=True)
cam.location = (4.2, 0, 0.95); cam.rotation_euler = (math.radians(90), 0, math.radians(90))
sc.render.filepath = base + '-side.png'; bpy.ops.render.render(write_still=True)
print('prep', base, [round(v,3) for v in o.dimensions])
