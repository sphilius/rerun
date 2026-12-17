# R64: smaller Greyling heads (owner, 17 Dec: heads in proportion to the body, about 25 % smaller). The skeleton is
# untouched, so every Greyling clip still fits: only the bind-pose mesh changes. Each vertex is pulled toward the Head
# bone's root (the top of the neck) by the share of its weight that belongs to Head or a bone under it, so the neck
# blends into the smaller head without a seam.
# Usage (headless Blender): python3 scripts/bpy-run.py scripts/greyling-head-scale.py in.glb out.glb [scale=0.75]
import bpy, sys
a=sys.argv[sys.argv.index('--')+1:]; src,dst=a[0],a[1]; k=float(a[2]) if len(a)>2 else 0.75
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
arm=[o for o in bpy.context.scene.objects if o.type=='ARMATURE'][0]
head=arm.data.bones['Head']; under={b.name for b in head.children_recursive}|{'Head'}
piv=arm.matrix_world@head.head_local
n=0
for m in [o for o in bpy.context.scene.objects if o.type=='MESH']:
    mw=m.matrix_world; inv=mw.inverted(); names={g.index:g.name for g in m.vertex_groups}
    for v in m.data.vertices:
        w=sum(g.weight for g in v.groups if names.get(g.group) in under)
        if w<=0: continue
        p=mw@v.co; s=1-(1-k)*min(w,1.0)
        v.co=inv@(piv+(p-piv)*s); n+=1
print('pivot',tuple(round(c,3) for c in piv),'bones',sorted(under),'verts scaled',n)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_animations=False, export_skins=True)
