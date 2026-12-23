"""Run in background mode using Blender 4.5, after node checks/make.cjs scene."""
import bpy as B, numpy as np, json, base64, math, os
from mathutils import Matrix, Vector
from pathlib import Path
base=Path(__file__).resolve().parent.parent
work=base/'checks/work'
D=json.loads((work/'scene.json').read_text())
B.ops.wm.read_factory_settings(use_empty=True)
scene=B.context.scene
scene.name='RIFT 27 | North woods'
scene.frame_start=1
scene.frame_end=600
scene.render.fps=30
scene.render.resolution_x=1920
scene.render.resolution_y=1080
scene.render.resolution_percentage=100
scene.render.engine='CYCLES'
scene.cycles.samples=24
scene.cycles.use_denoising=True
scene.cycles.max_bounces=4
scene.cycles.transparent_max_bounces=24
scene.cycles.preview_samples=8
scene.render.film_transparent=False
scene.render.image_settings.file_format='PNG'
scene.render.filepath='//renders/RIFT_'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world=B.data.worlds.new('Overcast sky')
scene.world.use_nodes=True
bg=scene.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.57,.7,.86,1)
bg.inputs[1].default_value=.96
groups={}
for k in ['Bike','Rider','Stage','Cinematography']:
 c=B.data.collections.new(k)
 scene.collection.children.link(c)
 groups[k]=c
def obj(name,data=None,section='Cinematography'):
 o=B.data.objects.new(name,data)
 groups[section].objects.link(o)
 if not data:
  o.empty_display_type='PLAIN_AXES'
  o.empty_display_size=.078
 return o
def vec(p):
 return Vector(p)
for name,dirn,color,energy,size in [('Sun between trees',(-.52,.81,1),(1,.735,.47),4.2,.19),('Sky bounce',(1,.44,-.65),(.71,.86,1),1.67,.7)]:
 l=B.data.lights.new(name,'SUN')
 l.energy=energy;l.angle=size;l.color=color
 light=obj(name,l)
 light.rotation_euler=(-vec((dirn[0],-dirn[2],dirn[1]))).to_track_quat('-Z','Y').to_euler()
 light.location=(0,0,15)
def new(kind,x,y):
 a=tree.nodes.new('ShaderNode'+kind);a.location=(x,y);return a
def link(a,ia,b,ib):
 tree.links.new(a.outputs[ia],b.inputs[ib])
materials={}
for d in D['materials']:
 k=d['name']
 mat=materials[k]=B.data.materials.new(k)
 mat.use_nodes=True
 tree=mat.node_tree
 p=tree.nodes.get('Principled BSDF')
 p.location=(100,150)
 tree.nodes.get('Material Output').location=(470,150)
 col=tuple(d.get('color',(.91,.29,.044) if k=='glass' else (.076,.046,.024)))+(1,)
 mat.diffuse_color=col
 p.inputs['Base Color'].default_value=col
 p.inputs['Roughness'].default_value=.39
 if k in ('iron','alloy','gold','steel','glass'):
  p.inputs['Metallic'].default_value=.98 if k=='glass' else .78
  p.inputs['Roughness'].default_value=.045 if k=='glass' else .235
 if k in ('white','red','black','glass','deep','wetBeads'):
  p.inputs['Coat Weight'].default_value=.42
  p.inputs['Coat Roughness'].default_value=.1
 if k in ('led','tail'):
  p.inputs['Emission Color'].default_value=col
  p.inputs['Emission Strength'].default_value=5.
 if k in D['images'] or k=='woodMat':
  if k=='woodMat':
   path=base/'src/trees.webp'
   mat.diffuse_color=(.06,.13,.045,1)
  else:
   path=work/(k+'.png')
   path.write_bytes(base64.b64decode(D['images'][k]))
  im=B.data.images.load(str(path));im.pack()
  n=new('TexImage',-700,300);n.image=im
  link(n,'Alpha',p,'Alpha')
  if k=='woodMat':
   vc=new('VertexColor',-700,0);vc.layer_name='Tint'
   mult=new('MixRGB',-300,300);mult.blend_type='MULTIPLY';mult.inputs[0].default_value=1
   link(n,0,mult,1);link(vc,0,mult,2)
   link(mult,0,p,'Base Color')
   link(mult,0,p,'Emission Color');p.inputs['Emission Strength'].default_value=.34
   p.inputs['Specular IOR Level'].default_value=.08
  else:link(n,0,p,'Base Color')
 elif k=='furniture':
  n=new('VertexColor',-400,300);n.layer_name='Tint';link(n,0,p,'Base Color')
 elif k=='terrainMat':
  uv=new('TexCoord',-1100,200)
  noise=new('TexNoise',-830,200);noise.inputs['Scale'].default_value=1.28;noise.inputs['Detail'].default_value=8
  link(uv,'UV',noise,0)
  colr=new('ValToRGB',-480,300)
  colr.color_ramp.elements[0].color=(.012,.006,.003,1)
  colr.color_ramp.elements[1].color=(.159,.105,.072,1)
  link(noise,0,colr,0);link(colr,0,p,'Base Color')
  rough=new('ValToRGB',-480,0)
  for e,v,r in zip(rough.color_ramp.elements,[.49,.573],[.65,.074]):
   e.position=v;e.color=(r,r,r,1)
  link(noise,0,rough,0);link(rough,0,p,'Roughness')
  b=new('Bump',-170,-260);b.inputs['Strength'].default_value=.32;b.inputs['Distance'].default_value=.027
  link(noise,0,b,'Height');link(b,0,p,'Normal')
  p.inputs['Coat Weight'].default_value=.165
 elif k not in ['glass','led','tail','wetBeads','alloy','gold']:
  uv=new('TexCoord',-1180,120)
  noise=new('TexNoise',-920,120);noise.inputs['Scale'].default_value=49;noise.inputs['Detail'].default_value=5
  link(uv,'Object',noise,0)
  mask=new('ValToRGB',-580,200)
  mask.color_ramp.elements[0].position=.586
  mask.color_ramp.elements[0].color=col
  mask.color_ramp.elements[1].position=.646
  mask.color_ramp.elements[1].color=(.063,.033,.014,1)
  link(noise,0,mask,0);link(mask,0,p,'Base Color')
  b=new('Bump',-220,-140);b.inputs['Strength'].default_value=.15;b.inputs['Distance'].default_value=.002
  link(noise,0,b,'Height');link(b,0,p,'Normal')
rot=Matrix.Rotation(math.pi/2,4,'X')
def mat4(a):
 return Matrix(np.asarray(a).reshape(4,4).T.tolist())
nodes=[]
for d in D['nodes']:
 o=obj(d['name'],None,d['section'])
 if d['parent']>=0:o.parent=nodes[d['parent']]
 nodes.append(o)
def arr(d,k,fmt='f4'):
 return np.frombuffer(base64.b64decode(d[k]),dtype=fmt)
for m in D['meshes']:
 key=m['mat']
 name=m['name']+' · '+key
 data=B.data.meshes.new(name)
 vert=arr(m,'p')
 ids=arr(m,'i','u'+str(m['bytes'])).astype('i4')
 data.vertices.add(len(vert)//3)
 data.vertices.foreach_set('co',vert)
 data.loops.add(len(ids));data.loops.foreach_set('vertex_index',ids)
 data.polygons.add(len(ids)//3)
 data.polygons.foreach_set('loop_start',np.arange(0,len(ids),3,dtype='i4'))
 data.update(calc_edges=True)
 if m.get('u'):
  u=data.uv_layers.new(name='UV')
  u.data.foreach_set('uv',arr(m,'u').reshape(-1,2)[ids].flatten())
 if m.get('n'):
  data.polygons.foreach_set('use_smooth',np.ones(len(ids)//3,dtype=bool))
  data.normals_split_custom_set_from_vertices(arr(m,'n').reshape(-1,3).tolist())
 if m.get('c'):
  c=data.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='POINT')
  color=arr(m,'c').reshape(-1,3)
  if key=='furniture':color=color**2.2
  c.data.foreach_set('color',np.column_stack((color,np.ones(len(color),dtype='f4'))).flatten())
 data.materials.append(materials[key])
 o=obj(name,data,m['section']);o.parent=nodes[m['parent']]
 if key=='woodMat':o.visible_shadow=False
 if m['name'] in ('Helmet','Goggles','Torso','Upper arm R','Upper arm L'):
  for f,hide in [(1,False),(241,True),(361,False)]:
   o.hide_render=o.hide_viewport=hide
   o.keyframe_insert('hide_render',frame=f);o.keyframe_insert('hide_viewport',frame=f)
print('Built',len(D['meshes']),'meshes',flush=True)
tracks=D['tracks']
camera=B.data.cameras.new('Film camera')
camera.sensor_fit='VERTICAL';camera.sensor_height=24;camera.clip_start=.015;camera.clip_end=180
camera.dof.use_dof=True;camera.dof.aperture_fstop=6.3
cam=obj('Film camera',camera);scene.camera=cam
def animate(o,matrices):
 o.rotation_mode='QUATERNION'
 prev=None
 for frame,m in enumerate(matrices,1):
  loc,q,scale=m.decompose()
  if prev and prev.dot(q)<0:q.negate()
  o.location=loc;o.rotation_quaternion=q;o.scale=scale
  prev=q
  if len(matrices)>1:
   for key in ('location','rotation_quaternion','scale'):o.keyframe_insert(key,frame=frame)
for i,o in enumerate(nodes):
 raw=[t['m'][i] for t in tracks]
 if all(x==raw[0] for x in raw):raw=raw[:1]
 animate(o,[(rot@mat4(t) if o.parent is None else mat4(t)) for t in raw])
animate(cam,[rot@mat4(t['cam'])@Matrix.Rotation(-.022 if t['shot'] in (1,4,5) else 0,4,'X') for t in tracks])
last=0
for frame,t in enumerate(tracks,1):
 if t['shot']!=last:
  last=t['shot'];scene.timeline_markers.new(['','Tracking','Goggles','Onboard','Chase','Pass','Axle'][last],frame=frame)
  camera.lens=(10.52 if last in (1,4,5) else 12)/math.tan(math.radians(t['lens'])/2)
  camera.keyframe_insert('lens',frame=frame)
 camera.dof.focus_distance=t['focus'] if t['shot']!=3 else 2.5
 camera.keyframe_insert('dof.focus_distance',frame=frame)
for action in B.data.actions:
 for fc in action.fcurves:
  for k in fc.keyframe_points:k.interpolation='CONSTANT' if fc.data_path in ('lens','hide_render','hide_viewport') else 'LINEAR'
# Mist in camera space. Cycles still sees the actual forest in the goggle reflection.
scene.view_layers[0].use_pass_mist=True
mist=scene.world.mist_settings
mist.start=3;mist.depth=68;mist.falloff='LINEAR'
scene.use_nodes=True
nt=scene.node_tree
nt.nodes.clear()
rl=nt.nodes.new('CompositorNodeRLayers');rl.location=(-620,250)
output=nt.nodes.new('CompositorNodeComposite');output.location=(240,250)
haze=nt.nodes.new('CompositorNodeMixRGB');haze.location=(-100,250)
haze.inputs[2].default_value=(.49,.594,.624,1)
soft=nt.nodes.new('CompositorNodeBlur');soft.location=(-372,0)
soft.filter_type='GAUSS';soft.size_x=4;soft.size_y=4
nt.links.new(rl.outputs['Mist'],soft.inputs[0]);nt.links.new(soft.outputs[0],haze.inputs[0])
nt.links.new(rl.outputs['Image'],haze.inputs[1])
nt.links.new(haze.outputs[0],output.inputs[0])
# A looping local set of ballistic droplets follows each axle.
rand=np.random.default_rng(572)
for rear in [True,False]:
 N=720 if rear else 210
 size=rand.uniform(.001,.006,(N,1,1))
 seed=rand.random(N)
 height=rand.uniform(.24,1.15 if rear else .27,N)
 extent=rand.uniform(.7,3.48,N) if rear else rand.uniform(.23,1.13,N)
 spread=rand.uniform(-.49,.49,N)
 grain=np.array([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1.7],[0,0,-1.7]])
 def plume(frame):
  t=(seed+frame/17)%1
  loc=np.stack((spread*(.048+t),.012+height*t*(1-t)*3.5,(.794 if rear else -.64)+extent*t),axis=1)
  return (loc[:,None,:]+size*grain[None,:,:]*(1-t[:,None,None])**.55).reshape(-1,3).astype('f4')
 faces=np.array([[0,2,4],[2,1,4],[1,3,4],[3,0,4],[2,0,5],[1,2,5],[3,1,5],[0,3,5]])
 faces=(faces[None,:,:]+6*np.arange(N)[:,None,None]).reshape(-1,3)
 name='Roost' if rear else 'Spray'
 me=B.data.meshes.new(name);me.from_pydata(plume(0).tolist(),[],faces.tolist());me.update()
 o=obj(name,me,'Bike');o.parent=nodes[0]
 me.materials.append(materials['mud']);me.materials.append(materials['wetBeads'])
 me.polygons.foreach_set('material_index',np.repeat(rand.integers(0,2,N,dtype='i4'),8))
 o.shape_key_add(name='Basis')
 for j in range(1,17):
  key=o.shape_key_add(name='Plume %02d'%j);key.data.foreach_set('co',plume(j).ravel())
  for f,v in [(1,0),(j+1,1),(j+2,0),(18,0)]:
   key.value=v;key.keyframe_insert('value',frame=f)
  if j>1:
   key.value=0;key.keyframe_insert('value',frame=j)
 for curve in me.shape_keys.animation_data.action.fcurves:
  curve.modifiers.new('CYCLES')
  for k in curve.keyframe_points:k.interpolation='CONSTANT'
# A packed sound strip for timeline playback.
import wave
with wave.open(str(work/'motor.wav'),'wb') as wav:
 wav.setparams((2,2,48000,0,'NONE','not compressed'))
 wav.writeframes((work/'motor.pcm').read_bytes())
seq=scene.sequence_editor_create()
soundstrip=seq.strips.new_sound(name='RIFT 450 | engine, tyre spray and wind',filepath=str(work/'motor.wav'),channel=1,frame_start=1)
soundstrip.volume=1.38
B.ops.file.pack_all()
scene.sync_mode='AUDIO_SYNC'

scene.frame_set(105)
for screen in B.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   s=area.spaces.active;s.region_3d.view_perspective='CAMERA';s.overlay.show_overlays=False
   s.shading.color_type='MATERIAL';s.shading.show_cavity=True
   s.region_3d.view_camera_zoom=9
scene['Notes']='30 fps, 20 s. Camera markers indicate cuts. Cycles materials approximate the realtime grade. The browser version uses custom rain, environment and finishing shaders.'
B.context.preferences.filepaths.save_version=0
(base/'model').mkdir(exist_ok=True)
B.ops.wm.save_as_mainfile(filepath=str(base/'model'/'Enduro.blend'),compress=True)


