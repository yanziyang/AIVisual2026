"""Small, self-contained browser model. Quantized interleaved vertices and indexed triangles."""
import os,sys,gzip,json,struct
from pathlib import Path
sys.path.insert(0,'lib')
import numpy as np
def meshdata():
 data=bytearray()
 for fname in ['adapter','capture','dragon']:
  a=np.load(fname+'.npz');v=a['v'];f=a['f']
  # 20 bytes per vertex, including unused padding on the normal and colour.
  z=np.zeros((len(v),20),dtype='u1')
  def pack(i,x,kind,scale):
   q=np.round(x*scale).astype(kind).view('u1')
   z[:,i:i+q.shape[1]]=q
  pack(0,v[:,:3],'<i2',4000)
  pack(6,v[:,3:6],'i1',127)
  pack(10,v[:,6:8],'<i2',16000)
  pack(14,v[:,8:11],'u1',255)
  pack(17,v[:,11:13],'u1',255)
  z[:,19]=v[:,13]
  data+=struct.pack('<II',len(v),f.size)+z.tobytes()+f.tobytes()
 Path('ship.gz').write_bytes(gzip.compress(data,6))
 print('Packed WebGL model',len(data),Path('ship.gz').stat().st_size)
if __name__=='__main__':meshdata()
