import bpy as B
from pathlib import Path
scene=B.context.scene
assert len([o for o in scene.objects if o.type=='MESH'])==166
assert all(im.packed_file for im in B.data.images if im.source=='FILE')
assert scene.sequence_editor.strips[0].sound.packed_file
assert len(scene.timeline_markers)==6
for f in (1,136,241,361,421,526,600):
 scene.frame_set(f)
 assert B.data.objects['Goggles · glass'].hide_render==(241<=f<361)
 print(f,scene.camera.matrix_world.translation,scene.camera.data.lens)
scene.render.resolution_percentage=38
scene.cycles.samples=3
scene.cycles.use_denoising=True
for f in (102,186):
 scene.frame_set(f)
 scene.render.filepath=str(Path(B.data.filepath).parent/'checks'/('Cycles'+str(f)+'.png'))
 B.ops.render.render(write_still=True)
