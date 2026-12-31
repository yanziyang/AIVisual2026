import json,struct,os,sys,io
sys.path.insert(0,'lib')
import DracoPy,numpy as np
from PIL import Image
f=open('station.glb','rb');f.seek(12);l=struct.unpack('<II',f.read(8))[0];j=json.loads(f.read(l));base=f.tell()+8
def get(i):
 b=j['bufferViews'][i];f.seek(base+b.get('byteOffset',0));return f.read(b['byteLength'])
for i,p in enumerate(j['meshes'][0]['primitives']):
 a=j['accessors'][p['attributes']['POSITION']];m=j['materials'][p['material']] if 'material' in p else {}
 print(i,m.get('name'),a['count'],np.round(a['min'],2),np.round(a['max'],2),flush=True)
 if str(i) not in sys.argv and 'all' not in sys.argv: continue
 if os.path.exists('mesh%d.npz'%i):continue
 ext=p['extensions']['KHR_draco_mesh_compression']
 geo=DracoPy.decode(get(ext['bufferView']))
 def attr(key):return geo.get_attribute_by_unique_id(ext['attributes'][key])['data']
 g=np.hstack([attr(k) for k in ['POSITION','NORMAL','TEXCOORD_0']]).astype('f')
 print(g[:2],geo.faces.shape,flush=True)
 mat=m.get('pbrMetallicRoughness',{})
 if 'baseColorTexture' in mat:
  tex=mat['baseColorTexture'];im=Image.open(io.BytesIO(get(j['images'][j['textures'][tex['index']]['source']]['bufferView'])))
  im.thumbnail((4096,4096));im.convert('RGBA').save('tex%d.png'%i,compress_level=1)
  print(tex,im.size)
 np.savez('mesh%d.npz'%i,v=g,f=geo.faces.astype('u4'))
 del geo,g
