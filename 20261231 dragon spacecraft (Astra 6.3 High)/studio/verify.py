"""Validate deliverables without networking. Requires Node, FFmpeg and the build libraries."""
from pathlib import Path
import sys, subprocess, os, re, struct, base64, gzip, json, io
os.chdir(Path(__file__).resolve().parent)
sys.path.insert(0,'lib')
import numpy as np
from PIL import Image
import moderngl
page=Path('../Soft Capture - Making Of.html').read_text(encoding='utf8')
assert not re.findall(r'@@[A-Z]+@@',page)
assert all(u.startswith('data:') for u in re.findall(r' src="([^"]+)"',page))
for img in re.findall(r'data:image/(?:jpeg|png);base64,([a-zA-Z0-9+/=]+)',page):
 Image.open(io.BytesIO(base64.b64decode(img,validate=True))).verify()
def embedded(name):
 marker='<script id="'+name+'" type="application/octet-stream">'
 return base64.b64decode(page.split(marker,1)[1].split('</script>',1)[0],validate=True)
script=page.rsplit('<script>',1)[1].split('</script>')[0]
subprocess.run(['node','--check','-'],input=script.encode('utf8'),check=True)
assert set(re.findall(r"getElementById\('([^']+)'\)",script)).issubset(set(re.findall(r' id="([^"]+)"',page)))
assert len(re.findall(r'<button data-play="[^"]+" aria-label="Play from',page))==8
assert all(0<=float(t)<48 for t in re.findall(r'data-play="([.\d]+)"',page))
geometry=gzip.decompress(embedded('mesh'))
offset=triangles=0
for _ in range(3):
 nv,ni=struct.unpack_from('<II',geometry,offset);offset+=8+nv*20
 assert ni%3==0 and np.frombuffer(geometry,dtype='<u4',count=ni,offset=offset).max()<nv
 offset+=ni*4;triangles+=ni//3
assert offset==len(geometry) and triangles==458316
ctx=moderngl.create_standalone_context()
vert,frag=[s.replace('#version 300 es','#version 330') for s in re.findall(r'shader\(gl\.\w+_SHADER,`(.*?)`\);',script,re.S)]
ctx.program(vertex_shader=vert,fragment_shader=frag)
print('Checked JS syntax, images, control IDs, eight chapter links, GLSL desktop compilation, and',triangles,'indexed triangles')
for name,dur,file in [('full',48,'../Soft Capture.mp4'),('short',14,'../Soft Capture - 14s.mp4')]:
 for data,w in [(embedded(name),1280),(Path(file).read_bytes(),1920)]:
  streams=json.loads(subprocess.run(['ffprobe','-v','error','-of','json','-show_streams','-i','pipe:0'],input=data,stdout=subprocess.PIPE,check=True).stdout)['streams']
  v,a=streams
  assert v['codec_name']=='h264' and v['width']==w and v['height']==w*9//16 and v['r_frame_rate']=='24/1' and int(v['nb_frames'])==dur*24
  assert a['codec_name']=='aac' and a['channels']==2 and abs(float(a['duration'])-dur)<.01
  subprocess.run(['ffmpeg','-v','error','-xerror','-i','pipe:0','-f','null','-'],input=data,check=True)
  print(name,w,dur,'seconds',v['nb_frames'],'frames verified')
