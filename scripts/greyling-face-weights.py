# R64: a Greyling's mask, ears and hood follow the head alone. The auto-rig bled shoulder and arm weights into the lower
# half of the mask, split down the middle, so every arm move bent the mouth at the crack. Every vertex above halfway up
# the neck hands its shoulder, arm, spine and hip weight to the Head bone.
# Usage (headless Blender): python3 scripts/bpy-run.py scripts/greyling-face-weights.py rigged.glb out.glb
import bpy, sys
a=sys.argv[sys.argv.index('--')+1:]; src,dst=a[0],a[1]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
arm=[o for o in bpy.context.scene.objects if o.type=='ARMATURE'][0]
m=[o for o in bpy.context.scene.objects if o.type=='MESH'][0]; mw=m.matrix_world
neck=arm.matrix_world@arm.data.bones['neck'].head_local; head=arm.matrix_world@arm.data.bones['Head'].head_local
cut=neck.z+0.5*(head.z-neck.z)
bad={'LeftShoulder','RightShoulder','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand','Spine','Spine01','Spine02','Hips'}
names={g.index:g.name for g in m.vertex_groups}
hg=m.vertex_groups['Head']; n=0
for v in m.data.vertices:
    p=mw@v.co
    if p.z<cut: continue
    moved=sum(g.weight for g in v.groups if names[g.group] in bad)
    if moved<=0: continue
    for g in list(v.groups):
        if names[g.group] in bad: m.vertex_groups[g.group].remove([v.index])
    hg.add([v.index],moved,'ADD'); n+=1
print('neck z',round(neck.z,3),'head z',round(head.z,3),'cut',round(cut,3),'verts moved',n)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_animations=False, export_skins=True)
