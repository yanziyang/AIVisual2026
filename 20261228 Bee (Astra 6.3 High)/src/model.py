"""Surface and strand builders. Right-handed world, Y up, X forward."""
import numpy as np, math,random
from math import sin,cos,pi,sqrt
V=lambda *p:np.array(p,float)
def unit(x):return x/np.maximum(np.linalg.norm(x,axis=-1,keepdims=True),1e-10)
def rot(a,b=0,c=0):
    x,y,z=map(cos,(a,b,c));u,v,w=map(sin,(a,b,c))
    return np.array([[y,0,v],[0,1,0],[-v,0,y]])@np.array([[z,-w,0],[w,z,0],[0,0,1]])@np.array([[1,0,0],[0,x,-u],[0,u,x]])
def grid(n,m):
    a=np.arange(n)[:,None]*(m+1)+np.arange(m)
    return (a[...,None]+np.array([0,1,m+1,1,m+2,m+1])).ravel()
def col(s):
    return (np.array(list(bytes.fromhex(s)))/255)**2.2 if isinstance(s,str) else np.asarray(s)
class Mesh:
    def __init__(self):self.arr=[];self.ix=[];self.l=0
    def put(self,p,n,c,mat,idx,uv=(0,0),extra=0):
        shape=p.shape[:-1];d=np.empty((*shape,13),np.float32)
        d[...,:3]=p;d[...,3:6]=n;d[...,6:9]=col(c);d[...,9]=mat;d[...,10:12]=uv;d[...,12]=extra
        self.arr.append(d.reshape(-1,13));self.ix.append(np.asarray(idx,dtype='i4').ravel()+self.l);self.l+=d.size//13
    def ell(self,o,r,c,mat=0,n=20,m=None,R=None,extra=0):
        m=m or n*2
        a,b=np.meshgrid(np.linspace(0,2*pi,m+1),np.linspace(-pi/2,pi/2,n+1))
        s=np.stack((np.cos(a)*np.cos(b),np.sin(b),np.sin(a)*np.cos(b)),-1)
        norm=unit(s/r);p=s*r
        if R is not None:p=p@R.T;norm=norm@R.T
        self.put(p+o,norm,c,mat,grid(n,m),np.stack((a,b),-1),extra)
    def tube(self,pts,r,c,mat=0,n=9,extra=0):
        pts=np.array(pts);axes=unit(np.gradient(pts,axis=0))
        ref=np.eye(3)[np.abs(axes[0]).argmin()]
        a=unit(np.cross(axes,ref));b=unit(np.cross(axes,a))
        ang=np.linspace(0,pi*2,n+1)[None,:,None]
        norm=np.sin(ang)*a[:,None]+np.cos(ang)*b[:,None]
        self.put(pts[:,None]+norm*np.broadcast_to(r,len(pts))[:,None,None],norm,c,mat,grid(len(pts)-1,n),extra=extra)
    def box(self,o,r,c,mat=0,extra=0):
        a=np.array([[1,-1,-1],[1,1,-1],[1,-1,1],[1,1,1.]])
        q=np.vstack([np.roll(a*i,j,axis=1) for i in (1,-1) for j in range(3)])
        self.put(q*r+o,np.repeat(np.vstack([np.eye(3),-np.eye(3)]),4,axis=0),c,mat,4*np.arange(6)[:,None]+grid(1,1),extra=extra)
    def data(self):return np.vstack(self.arr),np.concatenate(self.ix).astype('u4')

def bee():
    rng=np.random.default_rng(853)
    bee=Mesh();wing=Mesh();black=col('211624');amber=col('ffad21');cream=col('ffeecc')
    def fur(o,r,count,length,part):
        d=unit(rng.normal(size=(count,3)));p=d*r+o
        n=unit(d/r);x,y,z=d.T
        h=length*rng.uniform(.48,1.24,count)
        stripe=x+.03*np.sin(10*y)+.022*np.sin(11*z)+.025*rng.standard_normal(count)
        if part==0:
            c=np.where((stripe<-.67)[:,None],cream,np.where(((stripe>-.33)&(stripe<.19))[:,None],amber,black))
            h*=.85+.26*y
        if part==1:
            c=np.where(((stripe>.12)|(stripe<-.65))[:,None],amber,black)
            h*=1+.24*y
        if part==2:
            c=np.where(((y>.74)|((abs(z)<.18)&(y>-.15)&(y<.3)))[:,None],col('e18a23'),black)
            h*=.46+.56*np.clip(y,0,1)
        c*=rng.uniform(.38,1.43,(count,1))
        comb=V(-.84,.04,0) if part!=2 else V(-.25,.6,0)
        t=comb-n*(n@comb)[:,None]
        v=unit(n+t*.84+rng.normal(0,.24,n.shape))
        side=unit(np.cross(v,rng.normal(size=v.shape)))*rng.uniform(.0013,.004,(count,1))
        p-=.004*n
        mid=p+(v+.23*n)*h[:,None]*.54
        end=p+(v+.22*t)*h[:,None]
        a=np.stack([p-side,p+side,mid-side*.68,mid+side*.68,end],1)
        bee.put(a,unit(n[:,None,:]+rng.normal(0,.21,a.shape)),c[:,None,:]*np.array([.28,.28,.76,.76,1.25])[None,:,None],2,np.arange(count)[:,None]*5+[0,1,2,1,3,2,2,3,4])
    for i,(o,r,count,h) in enumerate([((-.52,-.034,0),(.59,.366,.355),39000,.087),((.105,.022,0),(.43,.429,.403),43000,.122),((.58,-.004,0),(.358,.362,.374),22000,.068)]):
        bee.ell(o,r,black*.7,3,36)
        fur(o,r,count,h,i)
    for s in (-1,1):
        bee.ell((.733,.022,.246*s),(.186,.27,.159),'110e19',1,42,R=rot(-.1*s,-s*.79,.23))
        bee.ell((.736,-.248,.088*s),(.13,.1,.086),'38202b',3,15,R=rot(0,s*.43,.2))
        # elbowed antennae
        pts=[(.827,.154,.09*s),(.92,.307,.12*s),(.97,.434,.154*s),(1.002,.486,.17*s),(1.07,.5,.206*s),(1.19,.49,.264*s),(1.274,.461,.303*s),(1.293,.453,.31*s)]
        bee.tube(pts,[.032,.021,.018,.023,.019,.024,.027,.008],'301928',4,12,s)
        bee.ell(pts[-1],(.025,.024,.023),'301928',4,10,extra=s)
        for i,(hip,knee,heel,foot) in enumerate([
            ((.38,-.21,.175),(.52,-.401,.226),(.38,-.57,.29),(.26,-.587,.31)),
            ((.16,-.19,.255),(.13,-.42,.43),(-.17,-.59,.414),(-.36,-.603,.436)),
            ((-.09,-.13,.263),(-.295,-.345,.454),(-.67,-.51,.435),(-.94,-.523,.392))]):
            a,b,d,e=[np.array(pt)*[1,1,s] for pt in (hip,knee,heel,foot)]
            for j,(x,y,w) in enumerate([(a,b,.053),(b,d,.049 if i<2 else .075),(d,e,.028)]):
                bee.tube([x,x*.54+y*.46,y],[w*.72,w,w*.61],'341d20' if j!=1 else '4e281f',5,12,s*(i+1))
                bee.ell(y,(w*.7,)*3,'2b1821',5,8,extra=s*(i+1))
            bee.tube([e,e+[-.05,-.018,0],e+[-.064,.009,0]],[.018,.012,.001],'30181c',5,7,s*(i+1))
            if i==2:
                bee.ell((b+d)*.5+[0,0,s*.052],(.14,.083,.07),'ff8608',6,22,R=rot(0,0,.49),extra=s*3)
        bee.ell((.1,.31,.25*s),(.118,.064,.074),'68351c',3,20)
        for hind in (False,True):
            def surface(u,v):
                w=np.power(np.maximum(np.sin(pi*u),0),.53)*(.105+.148*u)
                x=.127-.445*u-w*v-.09*u*u
                z=.234+1.39*u-.22*w*v
                if hind:x-=.19+.13*u;z=.236+u*.99-.22*w*v
                y=.322+.124*u-.081*u*u+.14*w*(1-v*v)+.04*u*v
                return np.stack([x,y,z*s],-1)
            v,u=np.meshgrid(np.linspace(-1,1,17),np.linspace(0,1,53))
            p=surface(u,v)
            wing.put(p,unit(np.cross(np.gradient(p,axis=1),np.gradient(p,axis=0)))*s,'b2eaff',7,grid(52,16),np.stack([u,v],-1),s)
            for a,b,j,k,w in [(0,1,-1,-1,.009),(0,1,1,1,.005),(0,.68,-.1,-.45,.006),(.68,.92,-.45,-.92,.004),(.08,.55,.14,.37,.005),(.55,.84,.37,.7,.003),(.55,.68,.37,-.45,.004),(.3,.4,-.28,.29,.004),(.4,.48,.29,1,.003),(.68,.83,-.45,.72,.003),(.48,.57,-.37,-1,.003)]:
                wing.tube(surface(np.linspace(a,b,24),np.linspace(j,k,24)),np.linspace(w,w*.49,24),'704421',8,5,s)
    return bee,wing
