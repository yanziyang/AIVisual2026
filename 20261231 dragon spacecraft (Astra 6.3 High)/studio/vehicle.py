"""Dragon, soft-capture assembly and the forward IDA. All dimensions in metres."""
import sys,os
sys.path.insert(0,'lib')
from math import *
import numpy as np
from PIL import Image,ImageDraw,ImageFont
V=np.array
X,Y,Z=np.eye(3)
O=X*0
def unit(a):return a/np.linalg.norm(a)
def rad(a):return Z*cos(a)+Y*sin(a)
def tanv(a):return Y*cos(a)-Z*sin(a)
def circle(n,a=0):return np.arange(n)*tau/n+a
def basis(n):
 u=unit(np.cross(n,X if abs(n[0])<.9 else Y))
 return u,np.cross(n,u)
def col(hex,m=0,r=.44,k=0):
 return [*(np.array(list(bytes.fromhex(hex)))/255),m,r,k]
ice=col('eeeae3',.06,.38)
white=col('fcfaf6',.08,.33)
gray=col('a6a6a3',.32)
black=col('14161b',.15,.41)
tps=col('282725',.11,.55)
dark=col('353b43',.6,.38)
chrome=col('c5c5c2',.86,.245)
steel=col('8b8783',.77,.34)
gold=col('ce8a39',.72,.28)
copper=col('926337',.64)
foil=col('c4bfb3',.57,.5,3)
glass=col('071327',.48,.1,4)
lamp=col('eaffff',.01,.25,5)
red=col('b92c1b',.22)
shell=col('f8f7f5',.035,.41,1)
solar=col('203352',.57,.24,2)
class Build:
 def __init__(self):
  self.parts=[];self.tris=[];self.n=0;self.mat=np.eye(3);self.offset=O
 def push(self,p,n,f,m,uv=None):
  p=np.asarray(p).reshape(-1,3);n=np.broadcast_to(np.array(n).reshape(-1,3),p.shape)
  if uv is None:uv=np.zeros((len(p),2))
  self.parts.append(np.hstack([p@self.mat.T+self.offset,n@self.mat.T,np.reshape(uv,(-1,2)),np.broadcast_to(m,(len(p),6))]).astype('f'))
  self.tris.append(np.asarray(f,dtype='u4').reshape(-1,3)+self.n);self.n+=len(p)
 def save(self,name):
  f=np.vstack(self.tris);print(name,self.n,len(f));np.savez(name,v=np.vstack(self.parts),f=f)
def grid(h,w):
 i=(np.arange(h-1)[:,None]*w+np.arange(w-1)).reshape(-1,1)
 return i+np.array([0,w,w+1,0,w+1,1])
def turn(o,n,prof,m,N=64,smooth=False,arc=(0,tau),uv=False):
 u,v=(Z,Y) if np.array_equal(n,X) else basis(n)
 a=np.linspace(*arc,N+1)[:,None]
 r=u*np.cos(a)+v*np.sin(a)
 t=np.array(prof,float)
 d=np.diff(t,axis=0);d/=np.maximum(1e-10,np.linalg.norm(d,axis=1)[:,None])
 if smooth:
  g=np.vstack([d[0],d[:-1]+d[1:],d[-1]]);g/=np.maximum(1e-10,np.linalg.norm(g,axis=1)[:,None])
 else:
  t=np.repeat(t,2,axis=0)[1:-1];g=np.repeat(d,2,axis=0)
 p=o+t[:,0,None,None]*n+t[:,1,None,None]*r
 norm=g[:,0,None,None]*r-g[:,1,None,None]*n
 coords=np.stack(np.broadcast_arrays(a[:,0][None,:]/tau,t[:,0,None]/4),axis=-1) if uv else None
 b.push(p,norm,grid(len(t),N+1),m,coords)
def rod(p,q,r,m,N=12,bevel=0):
 d=np.linalg.norm(q-p)
 if d<1e-7:return
 l=min(bevel,r*.8,d*.42)
 prof=[(0,0),(0,r-l),(l,r),(d-l,r),(d,r-l),(d,0)] if l else [(0,0),(0,r),(d,r),(d,0)]
 turn(p,(q-p)/d,prof,m,N)
def hoop(o,n,r,w,m,N=64,k=8):
 turn(o,n,[(w*sin(a),r+w*cos(a)) for a in np.linspace(0,tau,k+1)],m,N,True)
def box(o,d,m,axes=(X,Y,Z)):
 # Rolled edges pick up a narrow specular line at grazing angles.
 a=np.array(axes);d=np.array(d)*.5;bevel=min(.004,min(d)*.235)
 ps=[];ns=[];fs=[]
 for i in range(3):
  j=(i+1)%3;k=(i+2)%3
  for s in [-1,1]:
   p=a[i]*s*d[i];q=a[j]*d[j];r=a[k]*d[k]
   h=len(ps)
   for l,L in [(-1,-1),(-1,0),(1,0),(1,1)]:
    for w,W in [(-1,-1),(-1,0),(1,0),(1,1)]:
     normal=unit(a[i]*s+a[j]*L+a[k]*W)
     ps.append(o+p+l*q+w*r+bevel*(normal-(a[i]*s+a[j]*l+a[k]*w)))
     ns.append(normal)
   fs.extend(grid(4,4)+h)
 b.push(ps,ns,fs,m)
def path(points,w,m,N=8):
 for a,c in zip(points,points[1:]):rod(a,c,w,m,N)
def lug(p,n,r=.014,m=chrome):
 rod(p,p+n*r*.66,r,m,6)
 rod(p+n*r*.66,p+n*r*.71,r*.45,black,6)
def flange(p,n,ri,re,d,m,N=96):
 l=min(.008,d/3,(re-ri)/3)
 turn(p,n,[(0,ri),(0,re-l),(l,re),(d-l,re),(d,re-l),(d,ri),(0,ri)],m,N)
def panel(o,u,v,w,h,cr,th,m,steps=6):
 n=unit(np.cross(u,v));a=[]
 for i,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
  for t in np.linspace(i*pi/2,(i+1)*pi/2,steps):
   a.append((sx*(w/2-cr)+cos(t)*cr)*u+(sy*(h/2-cr)+sin(t)*cr)*v)
 a=np.array(a+[a[0]])
 g=np.array([unit(np.cross(d,n)) for d in np.diff(a,axis=0)])
 g=np.vstack([g,g[0]])
 pts=np.array([o+a,o+a+n*th*.7,o+a*.975+n*th])
 b.push(pts,[g,g,np.tile(n,(len(a),1))],grid(3,len(a)),m)
 b.push(np.vstack([pts[2],o+n*th]),n,[[j,j+1,len(a)] for j in range(len(a)-1)],m)
def port(sign):
 # Origin is the mating plane. Normal points into the vehicle.
 n=X*sign
 for x,ri,re,d,m in [(0,.558,.804,.038,chrome),(.038,.57,.784,.022,dark),(.060,.56,.775,.085,steel),(.145,.55,.765,.035,black),(.18,.555,.824,.055,chrome),(.235,.52,.895,.11,dark),(.345,.48,.939,.065,steel)]:
  flange(n*x,n,ri,re,d,m)
 for r,w,m in [(.58,.012,black),(.629,.008,steel),(.68,.007,black),(.77,.004,steel)]:
  hoop(n*.003,n,r,w,m,128)
 for j in range(6):hoop(n*(.076+j*.016),n,.778,.007,black,112)
 rod(n*.307,n*.43,.565,black,96)
 rod(n*.29,n*.307,.505,foil,96)
 hoop(n*.29,n,.485,.016,chrome,96)
 rod(n*.27,n*.31,.32,steel,80)
 rod(n*.261,n*.27,.298,ice,80)
 hoop(n*.259,n,.258,.005,steel,64)
 rod(n*.247,n*.267,.122,dark,64)
 hoop(n*.245,n,.115,.009,chrome,64)
 rod(n*.24,n*.245,.096,glass,48)
 for a in circle(8):
  lug(n*.26+rad(a)*.278,-n,.008)
  box(n*.248+rad(a)*.184,(.017,.044,.069),gray,(n,tanv(a),rad(a)))
 for a in circle(12,pi/12):
  r=rad(a);t=tanv(a)
  for k in [-1,1]:
   line=[n*(.18+.025*i)+r*(.807+.012*i)+t*(k*.013+.02*sin(i*.9)) for i in range(8)]
   path(line,.008,black if k==-1 else copper)
  box(n*.284+r*.896,(.087,.116,.049),dark,(n,t,r))
  for h in [-1,1]:lug(n*.29+r*.921+t*h*.044,r,.008)
  path([r*.765+n*.036+t*.045,r*.801+n*.084+t*.044,r*.815+n*.13+t*.037,r*.833+n*.17],.007,steel)
 for a in circle(6,pi/9):
  r=rad(a);t=tanv(a)
  box(n*.318+r*.908,(.11,.091,.058),steel,(n,t,r))
  box(n*.318+r*.94,(.071,.055,.009),black,(n,t,r))
  for j in range(5):box(n*(.293+j*.012)+r*.947,(.004,.045,.005),chrome,(n,t,r))
 for j,a in enumerate(circle(72)):
  r=rad(a);t=tanv(a)
  lug(.737*r+n*.001,-n,.0135)
  if j%2==0:lug(.805*r+n*.182,-n,.011)
  if j%3==0:
   box(n*.281+r*.89,(.124,.093,.07),chrome,(n,t,r))
   lug(n*.281+r*.927,r,.016)
  if j%6==0:
   box(n*.113+r*.797,(.133,.098,.038),dark,(n,t,r))
   box(n*.112+r*.821,(.078,.06,.016),gold if j%12 else steel,(n,t,r))
   for k in [-1,1]:lug(n*(.112+.05*k)+r*.817,r,.009)
   rod(n*.21+r*.823,n*.415+r*.88,.036,chrome)
   hoop(n*.404,n,.892,.009,black,24) if j==0 else None
   box(n*.265+r*.38,(.044,.065,.152),black,(n,t,r))
   lug(n*.242+r*.402,-n,.019)
 # Three interleaving alignment petals
 for a in circle(3,pi/2 if sign>0 else pi/6):
  t=tanv(a);r=rad(a)
  pts=[]
  for shift in [0,.032]:
   pts.extend([r*(.539-shift)+n*.116+t*.167,r*(.539-shift)+n*.116-t*.167,r*(.48-shift)-n*.129-t*.073,r*(.48-shift)-n*.129+t*.073])
  for f in [[0,1,2,3],[4,5,6,7],[0,3,7,4],[2,1,5,6],[2,3,7,6]]:
   q=V(pts)[f];b.push(q,unit(np.cross(q[1]-q[0],q[2]-q[1])),[0,1,2,2,3,0],chrome)
  rod(pts[2],pts[3],.008,steel)
def adapter():
 port(-1)
 turn(O,X,[(-.93,.77),(-.83,1.06),(-.72,1.12),(-.43,1.04),(-.405,.91)],foil,128)
 for x,r in [(-.9,1.03),(-.78,1.13),(-.46,1.08),(-.381,.973)]:flange(X*x,X,r-.12,r,.032,chrome)
 for j,a in enumerate(circle(24)):
  r=rad(a);t=tanv(a)
  box(-X*.613+r*1.082,(.264,.12,.083),gray,(X,t,r))
  for x in [-.706,-.52]:lug(X*x+r*1.125,r,.018)
  if j%3==0:
   box(-X*.63+r*1.16,(.27,.275,.094),ice,(X,t,r))
   box(-X*.47+r*1.16,(.086,.216,.082),black,(X,t,r))
   for h in [-1,1]:
    p=-X*.418+r*1.16+t*.049*h;rod(p-X*.03,p,.037,steel);rod(p,p+X*.01,.022,lamp)
   path([r*1.16-X*.72,r*1.18-X*.88+t*.12,r*1.11-X*1.19+t*.28,r*1.01-X*1.38+t*.36],.017,gold if j%2 else black)
  else:
   rod(r*1.08-X*.46,r*.89-X*.324,.025,chrome)
 # Conduits and hand rails on the pressurised mating adapter
 for a in circle(8):
  r=rad(a);t=tanv(a)
  for k in [-1,0,1]:
   path([r*1.07-X*.68+t*k*.048,r*1.08-X*1.07+t*k*.05,r*1.05-X*1.6+Y*.17+t*k*.05,r*1.29-X*2.43+Y*.53+t*k*.065],.019,gray if k else dark)
  path([r*1.1-X*.9,r*1.23-X*.96,r*1.24-X*1.47+Y*.17,r*1.01-X*1.51+Y*.17],.022,gold)
profile=np.array([(.41,.932),(.449,1.018),(.5,1.067),(.63,1.116),(.84,1.185),(1.2,1.301),(1.62,1.435),(2.08,1.57),(2.52,1.68),(2.94,1.773),(3.32,1.832),(3.52,1.846),(3.605,1.84),(3.7,1.803)])
def R(x):return np.interp(x,*profile.T)
def surface(x,a):
 r=rad(a);u=unit(X+r*(R(x+.06)-R(x-.06))/.12);v=tanv(a);n=np.cross(u,v)
 return x*X+r*R(x),u,v,n
def window(x,a,door=False):
 p,u,v,n=surface(x,a)
 if door:
  for i,(w,h,m) in enumerate([(1.27,1.12,black),(1.238,1.094,gray),(1.18,1.032,ice)]):
   panel(p+n*(i*.014-.093),u,v,w,h,.27,.021,m)
  p+=n*.004
 for i,(w,h,m) in enumerate([(.575,.512,gray),(.555,.493,black),(.482,.403,steel),(.463,.384,dark),(.43,.35,glass)]):
  panel(p+n*(i*.009-.006),u,v,w,h,.125,.012,m)
 for i in [-1,1]:
  for j in [-1,0,1]:lug(p+u*j*.142+v*i*.226+n*.018,n,.006)
def pod(a):
 # curved black thruster surround, two large throats and smaller control jets
 p,u,v,n=surface(2.75,a)
 def patch(l,w,h,m):
  outline=[]
  for j in range(73):
   t=tau*j/72;x=2.68+l*cos(t);ang=a+w*sin(t)*(1+.3*cos(t))
   outline.append((x,ang))
  q=[];ns=[]
  for f in [.001,.43,.76,.95,1.]:
   for x,ang in outline:
    s,_,_,nn=surface(2.68+f*(x-2.68),a+f*(ang-a))
    q.append(s+nn*(h+.064*(1-f**2)));ns.append(nn)
  b.push(q,ns,grid(5,len(outline)),m)
 patch(.834,.235,.006,gray);patch(.81,.227,.012,black)
 for k in [-1,1]:
  s,uu,vv,nn=surface(2.85,a+k*.095);npod=unit(nn+.4*uu)
  s+=nn*.051
  turn(s,npod,[(-.115,.155),(.024,.151),(.047,.138),(.048,.116),(.02,.11)],dark,48)
  rod(s+.002*npod,s+.041*npod,.119,black,48)
  hoop(s+.046*npod,npod,.123,.007,steel,48)
  hoop(s+.043*npod,npod,.088,.004,copper,36)
  hoop(s+.052*npod,npod,.15,.0035,chrome,48)
  turn(s,npod,[(.043,.063),(.066,.105),(.065,.114),(.039,.124)],copper,48)
  rod(s+.039*npod,s+.045*npod,.067,black,36)
  e1,e2=basis(npod)
  for h in circle(12):
   lug(s+.049*npod+.137*(e1*cos(h)+e2*sin(h)),npod,.004,steel)
 for j in range(3):
  s,uu,vv,nn=surface(2.25+.081*abs(j-1),a+(j-1)*.079)
  s+=nn*.072;rod(s-nn*.05,s,.06,steel,28);rod(s,s+nn*.002,.048,black,28)
 for k in [-1,1]:
  for j in range(7):
   x=2.1+j*.19;f=(x-2.68)/.81;s,_,_,nn=surface(x,a+k*.205*sqrt(1-f*f)*(1+.3*f))
   lug(s+nn*.026,nn,.007,steel)
def cap():
 # Hinge at upper lip. Rotation through ~138 degrees carries rim clear of the port.
 pivot=X*.5+Y*1.088;alpha=-2.35;c=cos(alpha);s=sin(alpha)
 b.mat=V([[c,-s,0],[s,c,0],[0,0,1]])
 b.offset=pivot-b.mat@pivot
 turn(O,X,[(-.225,0),(-.223,.14),(-.185,.35),(-.095,.565),(.026,.739),(.175,.886),(.348,1.009),(.481,1.068)],white,128,True)
 turn(O,X,[(-.164,0),(-.153,.17),(-.095,.393),(.0,.57),(.135,.732),(.305,.894),(.478,.991)],foil,112,True)
 flange(.454*X,X,.982,1.071,.029,black)
 for x,r in [(.45,.983),(.14,.726),(-.08,.39)]:hoop(X*x,X,r,.018,chrome,96)
 for j,a in enumerate(circle(16)):
  r=rad(a)
  path([X*.47+r*.988,X*.254+r*.822,X*.1+r*.666,X*.009+r*.523,-X*.085+r*.36],.012,steel)
  box(X*.481+r*1.027,(.042,.095,.053),steel,(X,tanv(a),r))
  lug(X*.504+r*1.027,X,.012)
 rod(X*-.146,X*-.09,.29,dark,48);rod(X*-.095,X*-.085,.227,chrome,48)
 b.mat=np.eye(3);b.offset=O
 for k in [-1,1]:
  s=pivot+k*Z*.19;rod(s-.094*Z,s+.094*Z,.119,dark,32)
  box(s+X*.156,(.21,.135,.079),gray)
  rod(s+.093*Z*k,s+.113*Z*k,.089,chrome,32)
  for a in circle(6):lug(s+.114*Z*k+.058*(X*sin(a)+Y*cos(a)),k*Z,.009)
  for j in [-1,0,1]:path([s+X*.53+Z*.02*j+Y*.13,s+X*.23+Y*.139+Z*.02*j,s+Y*.17+Z*.023*j,s-X*.05+Y*.3+Z*.024*j,s+X*.13+Y*.406+Z*.029*j],.008,dark if j else gold)
  path([s+X*.52+Y*.104,s+Y*.16,s+Y*.302+X*.31],.048,chrome)
  rod(s+X*.45+Y*.124,s+Y*.405+X*.35,.033,black)
def trunk():
 turn(O,X,[(3.77,1.735),(3.844,1.815),(6.982,1.815),(7.,1.805),(7.,1.72),(3.82,1.705)],ice,144)
 rod(X*3.75,X*3.86,1.733,dark,128)
 for x in [3.83,6.922]:flange(X*x,X,1.785,1.842,.066,gray)
 for j,a in enumerate(circle(40)):
  r=rad(a);t=tanv(a)
  if cos(a)>.01:
   turn(O,X,[(3.917,1.829),(6.908,1.829)],solar,8,False,(a-.077,a+.077),True)
  else:
   rod(X*3.927+r*1.816,X*6.91+r*1.816,.009,gray)
   if j%2:
    for k in range(4):
     box(X*(4.29+k*.74)+r*1.812,(.716,.198,.017),white,(X,t,r))
  rod(4*X+r*1.698,6.97*X+r*1.698,.018,steel)
  lug(X*6.965+r*1.842,r,.012)
 for a in circle(4,pi/4):
  r=rad(a);t=tanv(a)
  pts=[]
  for z in [-1,1]:
   pts.extend([X*x+y*r+t*z*w for x,y,w in [(3.92,1.802,.059),(6.14,2.198,.03),(6.994,2.203,.032),(6.995,1.794,.065)]])
  for l,ix in enumerate([[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6]]):
   q=V(pts)[ix];b.push(q,unit(np.cross(q[1]-q[0],q[2]-q[1])),[0,1,2,2,3,0],white if l!=4 else gray)
  for k in [-1,1]:
   rod(4*X+r*1.837+t*k*.064,6.96*X+r*1.837+t*k*.064,.021,ice)
 for x in [4.27,5.68,6.86]:hoop(X*x,X,1.69,.027,chrome,96)
 # Trunk interior, harness routing, equipment trays and aft heat shield
 rod(X*3.84,X*3.94,1.677,tps,128)
 for rad1 in [.45,1.,1.48,1.59]:hoop(X*3.947,X,rad1,.016,dark,80)
 for j,a in enumerate(circle(12)):
  r=rad(a);t=tanv(a)
  box(X*4.1+r*1.565,(.34,.54,.235),foil,(X,t,r))
  box(X*4.29+r*1.563,(.044,.291,.164),dark,(X,t,r))
  path([X*4.1+r*1.48,X*4.23+r*1.31,X*4.62+r*1.603,X*6.76+r*1.64],.024,steel)
  for k in [-1,1]:
   lug(X*4.312+r*1.56+t*.103*k,X,.02)
   rod(4.44*X+r*1.65+t*.069*k,6.92*X+r*1.65+t*.069*k,.018,black)
  if j%2==0:
   box(X*6.883+r*1.692,(.14,.19,.132),gray,(X,t,r))
   lug(X*6.955+r*1.69,X,.041)
   path([X*4.13+r*1.344,X*4.36+r*1.227+t*.331,X*4.85+r*1.495+t*.612,X*6.78+r*1.514+t*.61],.016,copper)
 for j,a in enumerate(circle(16,pi/16)):
  r=rad(a);t=tanv(a)
  if cos(a)<0.:
   for x in (4.05,5.41,6.8):
    box(X*x+r*1.819,(.054,.277,.012),gray,(X,t,r))
    for k in [-1,1]:lug(X*x+r*1.829+t*.109*k,r,.009)
 for a in [pi,pi+.346,pi-.346]:
  r=rad(a);t=tanv(a)
  for x in [4.5,6.34]:
   for k in range(12):box(X*(x+.019*k)+r*1.825,(.008,.127,.008),dark,(X,t,r))
def dragon():
 turn(O,X,profile,shell,192,True,uv=True)
 for x,r,d,m in [(.405,1.016,.027,black),(.438,1.028,.019,chrome),(.482,1.067,.014,black),(3.589,1.85,.03,black),(3.62,1.84,.09,tps),(3.712,1.81,.045,black)]:
  flange(X*x,X,r-.15,r,d,m,144)
 for j,a in enumerate(circle(16)):
  r=rad(a);t=tanv(a)
  if j%2==0:
   q=X*.398+r*.923
   rod(q+X*.06,q,.081,dark,28);rod(q,q-.007*X,.062,black,32);hoop(q,X,.068,.006,chrome,32)
  for k in [-1,1]:lug(X*.401+.984*rad(a+.13*k),-X,.01,steel)
  if j%4==0:
   p,u,v,n=surface(.756,a);panel(p,u,v,.182,.246,.042,.018,black)
   for k in [-1,1]:
    q=p+n*.02+v*.055*k;rod(q,q+n*.01,.042,glass,24);hoop(q+.011*n,n,.041,.004,steel,24)
 for a in circle(4,pi/4):pod(a)
 for a in [0,pi]:
  for k in [-1,1]:window(1.53,a+k*.282)
 window(2.43,pi/2,True)
 for a in circle(8,pi/8):
  p,u,v,n=surface(3.388,a);panel(p,u,v,.103,.22,.02,.011,steel);panel(p+n*.012,u,v,.072,.19,.02,.008,black)
  for k in [-1,1]:lug(p+n*.014+v*k*.099,n,.006)
 for a in circle(12,pi/12):
  r=rad(a);t=tanv(a)
  box(X*3.774+r*1.774,(.096,.109,.048),steel,(X,t,r))
  lug(X*3.772+r*1.799,r,.013)
  for j in range(7):
   h=a-.219+j*.073
   lug(X*3.61+rad(h)*1.846,rad(h),.009,gray)
 for a in [0,pi]:
  for k in [-1,1]:
   p,u,v,n=surface(1.123,a+.489*k)
   panel(p,u,v,.139,.19,.05,.009,gray)
   rod(p+n*.005,p+n*.016,.059,black,24)
   hoop(p+n*.017,n,.053,.004,steel,28)
   p,u,v,n=surface(2.634,a+.403*k)
   panel(p,u,v,.186,.094,.024,.012,gray)
   panel(p+n*.012,u,v,.158,.066,.014,.006,black)
   for j in [-1,1]:
    rod(p+n*.012+u*.044*j,p+n*.021+u*.044*j,.027,steel,18)
    rod(p+n*.021+u*.044*j,p+n*.022+u*.044*j,.021,black,18)
 trunk();cap()
if __name__=='__main__':
 for name,func in [('dragon',dragon),('adapter',adapter),('capture',lambda:port(1))]:
  b=Build();func();b.save(name)
