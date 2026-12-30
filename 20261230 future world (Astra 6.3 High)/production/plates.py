import gzip,json
from pathlib import Path
from car import vehicle
import numpy as np
from PIL import Image
out=Path('plates');out.mkdir(exist_ok=True)
a=vehicle()
v,idx=a.arrays()
print('mesh',len(v),'vertices',len(idx)//3,'triangles',flush=True)
with gzip.open(out/'body.gz','wb',compresslevel=7) as f:
    # 16 bytes per vertex, six for position, three for normal, three for color, material and padding
    pos=np.int16(v[:,:3]*10000)
    normal=np.int8(v[:,3:6]*126.)
    color=np.uint8(np.clip(v[:,8:11],0,1)*255)
    m=np.uint8(v[:,11:12])
    raw=np.zeros((len(v),16),'u1')
    raw[:,:6]=pos.view('u1');raw[:,6:9]=normal.view('u1');raw[:,9:12]=color;raw[:,12:13]=m
    f.write(np.array([len(v),len(idx)],'u4').tobytes()+raw.tobytes()+idx.tobytes())
import render as g
def plate(t,name,n=9):
    rgb=g.render(t,n)
    im=Image.frombytes('RGB',(g.w,g.h),rgb).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    im.save(out/(name+'.webp'),quality=93)
    print(name,g.ctx.error,flush=True)
for t in [24.15,67.3,36.39,7.7,28.4,57.1,88.46]:
    plate(t,'light'+str(int(t)),12)
# Alternate clay override using identical camera, shutter and projection.
src=g.source('mesh.frag')
src=src.replace('frag=vec4(haze(c,v,dist,P),dist);','''
    vec3 baseClay=vec3(.36,.421,.477);
    float lambert=max(dot(n,normalize(vec3(.63,.9,.41))),0.);
    float fill=max(dot(n,normalize(vec3(-.5,.8,-.43))),0.);
    float rim=pow(1.-abs(dot(n,v)),3.);
    vec3 clay=baseClay*(.09+.81*lambert+.31*fill+.13*rim);
    frag=vec4(haze(clay,v,dist,P),dist);
''')
# Keep all vertex inputs live in clay mode.
src=src.replace('haze(clay,v,dist,P)','haze(clay+.000001*c,v,dist,P)')
g.geo=g.ctx.program(vertex_shader=g.source('mesh.vert'),fragment_shader=src)
g.car=g.GPU(vehicle());g.taxi=g.GPU(g.world.shuttle());g.current=None
for t in (24.15,67.3):plate(t,'clay'+str(int(t)),12)
