from PIL import Image
from pathlib import Path
import numpy as np,sys
start,end=map(int,sys.argv[1:])
xs=[]
for i in range(start,end):
    with Image.open(Path('frames')/('%04d.png'%i)) as im:
        im.load()
        xs.append(np.array(im.resize((112,63),Image.Resampling.BOX)))
x=np.array(xs,dtype=float)
mean=x.mean((1,2,3));diff=np.abs(np.diff(x,axis=0)).mean((1,2,3))
for name,k in [('mean',mean),('step',diff)]:
    print(name,'extremes',[(start+int(i),round(float(k[i]),3)) for i in [*np.argsort(k)[:10],*np.argsort(k)[-10:]]])
print('jump relative to neighbor',[(start+i,round(float(v),1))for i,v in enumerate(diff[1:-1],1) if v>1.8*max(diff[i-1],diff[i+1])])
