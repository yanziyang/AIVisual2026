"""Depth checks against each staged camera view, including animated traffic."""
import render as g
import numpy as np
from route import cuts,route
from math import pi,tan
import time
for start,end in zip(cuts,cuts[1:]):
    tiles=[]
    for frame in range(start*30,end*30):
        t=(frame+.5)/30
        d=route(t);z=d['zone'];g.load(z)
        eye=d['eye'];cam=g.camera(d['at']-eye,d['roll'])
        g.main.use();g.main.clear()
        g.setv(g.geo,tm=t,car=d['p'],day=d['day'],zone=z,boost=d['boost'],ground=g.ground)
        g.stage(d,0,eye,cam,tan(d['f']*pi/360),(g.w,g.h))
        data=np.frombuffer(g.main.read(components=4,dtype='f2'),np.float16).reshape(g.h,g.w,4)
        depth=data[:,:,3]
        tiles.append([t,float(np.min(depth)),float(np.median(depth)),float(np.mean(depth<1.))])
    a=np.array(tiles);np.savetxt(f'review/z{start}.txt',a,fmt='%.4f')
    print(start,'min at',a[a[:,1].argmin()],'max cover',a[a[:,3].argmax()],flush=True)
