import sys,os
sys.path.insert(0,'lib')
import numpy as np
from PIL import Image
for i in range(45):
 a=np.load('mesh%d.npz'%i);v=a['v'];f=a['f']
 v[:,:3]+=[-16.94,5.56,0]
 # Divide large meshes into spatially coherent batches for view frustum culling
 if len(f)>60000:
  p=np.floor(v[f[:,0],:3]/6).astype(int)
  key=p[:,0]*10000+p[:,1]*100+p[:,2]
  ix=np.argsort(key);f=f[ix]
  cuts=np.flatnonzero(np.diff(key[ix]))+1
 else:cuts=[]
 ranges=[];start=0
 for h in np.split(f,cuts):
  if not len(h):continue
  p=v[h.flatten(),:3];ranges.append([start,h.size,*p.min(0),*p.max(0)]);start+=h.size
 np.savez('batch%d.npz'%i,v=v,f=f,ranges=ranges)
 if os.path.exists('tex%d.png'%i):
  im=Image.open('tex%d.png'%i);im.thumbnail((2048 if i in (0,1,2,23,26) else 1024,)*2)
  im.save('map%d.tga'%i)
 print(i,len(ranges),flush=True)
