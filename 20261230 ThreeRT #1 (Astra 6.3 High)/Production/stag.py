import numpy as np
from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter
step=.011
lo=np.array([-1.78,-.09,-.55])
x,y,z=np.ogrid[-1.78:1.29:step,-.09:2.49:step,-.55:.55:step]
x=x.astype('f');y=y.astype('f');z=z.astype('f')
field=np.full((len(x),y.shape[1],z.shape[2]),1,np.float32)
def o(X,Y,Z,A,B,C,a=0,k=.057,b=0):
 i,j,r=np.where(abs(x[:,0,0]-X)<max(A,B,C)+k*2)[0],np.where(abs(y[0,:,0]-Y)<max(A,B,C)+k*2)[0],np.where(abs(z[0,0,:]-Z)<max(A,B,C)+k*2)[0]
 s=np.s_[i[0]:i[-1]+1,j[0]:j[-1]+1,r[0]:r[-1]+1]
 xx=x[s[0]]-X;yy=y[:,s[1]]-Y;zz=z[:,:,s[2]]-Z
 u=xx*np.cos(a)+yy*np.sin(a);v=yy*np.cos(a)-xx*np.sin(a)
 d=(np.sqrt((u/A)**2+((v*np.cos(b)+zz*np.sin(b))/B)**2+((zz*np.cos(b)-v*np.sin(b))/C)**2)-1)*min(A,B,C)
 f=field[s];field[s]=np.minimum(f,d)-np.maximum(k-abs(f-d),0)**2/(4*k)
def bone(p,q,r,w):
 X,Y,Z=np.array(p);a,b,c=np.subtract(q,p)
 o(X+a*.5,Y+b*.5,Z+c*.5,np.linalg.norm([a,b,c])*.52+r*.42,r,w,np.arctan2(b,a),min(.032,r*.8))
o(.08,1.097,0,.828,.338,.322,.046)
o(-.402,1.137,0,.382,.411,.303)
o(.604,1.16,0,.369,.354,.317)
o(.173,1.367,0,.692,.118,.181,-.015)
o(-.658,1.481,0,.52,.268,.237,-1.05)
o(-.829,1.727,0,.365,.204,.174,-1.19)
o(-.79,1.343,0,.383,.163,.18,-1.242)
o(-.985,1.962,0,.245,.178,.145,.39,.034)
o(-1.077,1.896,0,.213,.14,.132,.425,.034)
o(-1.252,1.858,0,.222,.091,.097,.413,.025)
o(-1.216,1.79,0,.209,.056,.083,.32,.018)
o(-1.399,1.792,0,.083,.068,.092,.35,.018)
o(.93,1.226,0,.172,.073,.067,-1.14,.02)
for s in [-1,1]:
 o(-.826,2.063,s*.192,.16,.065,.068,.42,.019)
 o(-.768,2.113,s*.232,.12,.049,.061,.5,.019)
 o(-1.103,1.989,s*.094,.069,.057,.058,.22,.02)
 t=.103*s;Z=.173*s
 o(-.41,1.119,Z,.191,.353,.116,.252)
 p=[(-.42,.996,Z),(-.52+t,.522,Z),(-.537+t*1.63,.139,Z),(-.58+t*1.63,.059,Z)]
 q=[(.638,1.09,Z),(.454+t,.729,Z),(.784+t,.472,Z),(.697+t*1.84,.136,Z),(.646+t*1.84,.054,Z)]
 o(.63,1.08,Z,.253,.394,.158,-.14)
 for pts,rs in [(p,[.082,.038,.038]),(q,[.16,.069,.035,.038])]:
  for a,b,r in zip(pts,pts[1:],rs):
   bone(a,b,r,r*.923)
   o(*b,min(.078,r*1.28),min(.09,r*1.54),min(.066,r*1.13),k=.014)
  o(pts[-1][0]-.015,.039,Z,.081,.049,.048,.116,.016)
v,f,n,_=marching_cubes(gaussian_filter(field,.79),0,allow_degenerate=False)
v=v*step+lo
np.savez('maps/stag.npz',v=v,f=f,n=n)
np.column_stack([v,-n]).astype('f').tofile('maps/stag.bin')
f.astype('uint32').tofile('maps/index.bin')
print(len(v),len(f))

