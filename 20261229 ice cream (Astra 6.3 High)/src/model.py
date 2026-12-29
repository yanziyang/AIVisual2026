"""All distances in cm. Z is vertical. X runs down the length of the pan."""
import numpy as np
from numpy import sin,cos,pi,exp
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates
from pathlib import Path
import os,sys
root=Path(__file__).resolve().parents[1]
os.chdir(root)
def unit(v):
    return v/np.maximum(1e-9,np.linalg.norm(v,axis=-1,keepdims=True))
def xyz(x,y,z):
    return np.stack(np.broadcast_arrays(x,y,z),-1)
def signed(x,n):
    return np.sign(x)*abs(x)**n
def ramp(x):
    a=np.clip(x,0,1)
    return a*a*(3-2*a)
def combine(parts):
    v,i=zip(*parts)
    off=np.cumsum([0]+[len(p) for p in v[:-1]])
    return np.concatenate(v).astype('f4'), np.concatenate([p+n for p,n in zip(i,off)]).astype('u4')
def surface(p,mat,flip=False,n=None,closed=True,attr=0):
    h,w=p.shape[:2]
    if n is None:
        a=(np.roll(p,-1,axis=1)-np.roll(p,1,axis=1)) if closed else np.gradient(p,axis=1)
        b=np.gradient(p,axis=0)
        n=unit(np.cross(a,b))
    q=np.arange(h*w).reshape(h,w)
    t=q[:-1];u=np.roll(t,-1,axis=1)
    if not closed:t,u=t[:,:-1],u[:,:-1]
    i=np.stack([t,u,t+w,u,u+w,t+w],-1).reshape(-1,3)
    if flip:n=-n;i=i[:,::-1]
    return np.concatenate([p,n,xyz(np.zeros((h,w))+mat,attr,1)],-1).reshape(-1,9).astype('f4'),i.ravel().astype('u4')
def cross_grid(n=96):
    return np.arange(n)[None,:]*(2*pi/n)
def profile(x,y,r,n=32):
    a=np.concatenate([np.linspace(k*pi/2,(k+1)*pi/2,n+1) for k in range(4)])
    sig=np.repeat([1,-1,-1,1],n+1)
    return x*sig+r*(cos(a)-sig), y*np.repeat([1,1,-1,-1],n+1)+r*(sin(a)-np.repeat([1,1,-1,-1],n+1))
def pan():
    # Distinct radii through the deep-drawn corners and the folded flange.
    rail=[(0.3,.3,.22,.36),(11.6,4.35,.84,.36)]
    for a in np.linspace(0,pi/2,20):
        rail.append((11.92+1.84*sin(a),4.65+1.84*sin(a),.96+1.84*sin(a),.36+1.84*(1-cos(a))))
    for z in np.arange(2.3,9.55,.14):
        r=(z-2.2)*.093
        rail.append((13.76+r,6.49+r,2.80+r*.27,z))
    for a in np.linspace(0,pi/2,15):
        rail.append((14.45+.42*(1-cos(a)),7.18+.42*(1-cos(a)),2.995+.42*(1-cos(a)),9.58+.42*sin(a)))
    rail += [(15.1,7.83,3.20,10.02),(15.62,8.35,1.4,10.056),(15.86,8.59,.64,10.06)]
    for a in np.linspace(0,pi,21):
        rail.append((15.9+.17*sin(a),8.63+.17*sin(a),.55+.17*sin(a),9.89+.17*cos(a)))
    rail += [(15.78,8.51,.64,9.72),(15.54,8.27,1.24,9.745),(14.92,7.65,3.3,9.76)]
    rail.extend([(x+.21,y+.21,r+.21,z-.24) for x,y,r,z in rail[2:-24][::-1] if z<9.96])
    rail+=[(11.6,4.35,.88,.12),(.25,.25,.11,.12)]
    rings=[]
    for x,y,r,z in rail:
        a,b=profile(x,y,r)
        rings.append(xyz(a,b,z))
    return surface(np.stack(rings),2,flip=True)
def oval(c,s,mat,k=1,tilt=0,rot=0,N=48):
    a=cross_grid(N*2);b=np.linspace(-pi/2+.00001,pi/2-.00001,N)[:,None]
    x=s[0]*signed(cos(a)*cos(b),k);y=s[1]*signed(sin(a)*cos(b),k);z=s[2]*signed(sin(b),k)
    x,z=x*cos(tilt)+z*sin(tilt),z*cos(tilt)-x*sin(tilt)
    return surface(xyz(x*cos(rot)-y*sin(rot),x*sin(rot)+y*cos(rot),z)+c,mat)
def noise_field(t,a,rng,k,m):
    vals=rng.normal(size=(k+4,m))
    return map_coordinates(vals,[np.broadcast_to(t*(k-1)+2,(len(t),a.size)),np.broadcast_to(a*m/(2*pi),(len(t),a.size))],mode='grid-wrap',order=3)
def fold(points,seed,N=260,M=124,scale=1,flutes=1):
    # Sweep a soft rectangular sheet, rolling both ends under the spatula.
    rng=np.random.default_rng(seed)
    a=cross_grid(M)
    t=np.linspace(0,1,N)[:,None]
    P=np.array(points)
    d=np.cumsum(np.r_[0,np.linalg.norm(np.diff(P[:,:3],axis=0),axis=1)])
    curve=CubicSpline(d/d[-1],P,bc_type='natural')
    S=curve(t)
    C=S[:,:,:3]; tangent=unit(curve(t,1)[:,:,:3])
    B=unit(np.cross([0,1,0],tangent)*-1)
    A=unit(np.cross(B,tangent))
    tilt=S[:,:,5,None]
    A,B=A*cos(tilt)+B*sin(tilt), -A*sin(tilt)+B*cos(tilt)
    w=np.maximum(S[:,:,3],.008);h=np.maximum(S[:,:,4],.008)
    phase=seed*1.398
    phaseA=a+.11*sin(7*t+phase+2*a)+.07*sin(17*t+phase+3*a)
    y=signed(cos(a),.78);z=signed(sin(a),.84)
    y=y+.06*sin(phaseA*5+phase)+.052*sin(phaseA*3-5*t)
    z=z+.095*cos(phaseA*5+phase)+.062*sin(phaseA*7-4*t)+.12*cos(3*a+2*t)
    # Scooping marks are asymmetric. Thin lips catch light at each channel.
    rip=np.zeros_like(y)
    for j in range(24):
        center=j*pi/12+rng.normal(0,.063)+rng.uniform(.015,.10)*sin(rng.uniform(3,14)*t+rng.random()*6)
        da=2*sin((a-center)*.5)
        width=rng.uniform(.018,.080)
        R=da/width
        dep=rng.uniform(.024,.12)*(1+.6*sin(t*9+j))
        rip+=dep*(.51*exp(-.65*(R-1.55)**2)-exp(-R**2))
    for freq,amp in [(6,.134),(14,.058),(31,.031),(65,.017),(112,.011)]:
        rip+=noise_field(t,a,rng,freq,6+freq//2)*amp
    rip*=scale*np.clip(w,.01,1)*flutes
    # The exposed edges tear, while the interior is compressed smoothly.
    edge=(1.-abs(sin(a)))**2
    g=noise_field(t,a,rng,18,9)
    folds=noise_field(t,a,rng,56,15)
    chip=np.maximum(.0,noise_field(t,a,rng,96,46)-.29)
    y+=.035*g+.027*folds+.018*chip
    z+=(.18*g+.13*folds-.14*chip)*edge
    p=C+A*(w*y+rip*cos(a))[:,:,None]+B*(h*z+rip*sin(a))[:,:,None]
    return surface(p,1,attr=np.broadcast_to(np.clip(.6-rip,0,1),y.shape))
def gelato():
    L=[]
    def f(p,*args,**kw):L.append(fold(p,*args,**kw))
    # Base packing
    L.append(oval([.1,0,2.57],[13.09,6.22,1.58],1,.38,N=92))
    f([[-13,1,2.6,.05,.1,0],[-11,.5,4,4.3,1.74,.13],[-8,0,4.94,5.8,1.9,-.11],[-4,-.05,4.5,6.2,1.52,0],[3,-.2,4.7,6.46,1.68,.07],[9,0,4.3,6.25,1.86,.18],[12,.2,4.12,4.7,1.36,0],[13.6,.2,3,.1,.1,0]],7,280,144)
    f([[-12,-2.7,4.1,.08,.1,0],[-10,-2.4,5.6,2.7,1.18,.23],[-7,-2.75,6,3.22,1.4,.1],[-3,-3.4,5.73,2.6,.92,-.25],[.3,-3.9,6.1,2.31,1.05,.47],[3,-3.8,5.7,2.5,.97,.18],[6,-3.25,6,2.8,1.17,-.1],[9.5,-3.67,5.6,2.24,1.4,.1],[12.63,-2,5.58,.08,.1,.4]],13,300,120)
    f([[-12,2,4,.05,.05,0],[-10,1.9,4.8,3,1.35,.1],[-6,2.33,5.9,3.66,1.34,-.16],[-3,2.36,6.5,3.8,1.6,.1],[2,2,6.74,4.1,1.42,.16],[7,2.3,6.63,3.84,1.65,-.3],[11,1.8,5.6,3,1.4,.26],[13,2,4.82,.1,.1,0]],4)
    # Front curl
    f([[1.5,-3.5,5.72,.1,.1,.5],[3.2,-3.4,6.45,1.45,.57,.46],[5.4,-3.7,6.35,1.97,.81,.12],[8.1,-3.34,6.2,2.58,1.08,.32],[10.5,-3.1,6.71,2.16,1.05,-.25],[11.76,-2.7,6.73,1.95,.97,-.4],[12.6,-2.52,5.86,1.64,.66,-.2],[12.48,-2.3,5.33,.2,.12,0]],15,200,112)
    f([[-7,1,5.2,.15,.1,0],[-5.74,.6,6.97,2.73,1.14,.24],[-3.25,.78,7.49,3.4,1.4,.3],[.5,.28,7.31,4.54,1.7,-.02],[4,.35,7.6,4.7,1.27,.09],[8,.75,7.2,4.36,1.3,-.08],[10.64,.06,7.43,3.7,1.1,.04],[12.4,.3,6.66,2.68,.83,-.03],[12.94,.6,5.82,.2,.07,0]],9,330,176)
    f([[-5.2,-.3,6.34,.14,.06,0],[-4.9,-.72,7.51,1.95,.63,.5],[-2.8,-1.02,7.96,2.52,.85,.33],[-.5,-1.48,8.22,2.27,.64,-.27],[1.7,-1.25,7.77,2.95,.78,.32],[4,-1.62,8.16,2.76,.99,.22],[6.8,-1.31,7.72,2.47,.71,-.1],[9.2,-1.05,7.94,2.37,.63,.2],[10.6,-.3,7.53,.3,.16,0]],23,296,150)
    f([[-6.22,1.03,7,.17,.15,0],[-5.4,1.8,8.48,1.93,.7,-.25],[-3.5,2.04,8.9,2.54,.93,.09],[.6,1.84,9.18,3.26,1.07,-.23],[4,1.83,8.56,3.33,1.22,-.25],[7.6,1.9,8.63,2.93,1.16,.11],[10,2,8.4,2.19,.86,-.12],[11.5,1.37,7.7,1.62,.68,-.05],[11.74,.96,7,.1,.1,0]],8,302,146)
    # Crown, folded back on itself
    f([[-2.97,-.42,8.71,1.4,.12,.15],[-3.99,-.31,8.5,2.28,.38,.17],[-4.8,-.2,8.94,2.77,.52,.12],[-4.73,-.09,9.74,2.87,.66,.14],[-3.48,.1,10.17,3.24,.79,.08],[-1.58,-.22,9.92,3.35,.73,-.05],[.21,-.39,10.08,3.47,.94,-.1],[2.1,-.38,9.89,3.53,.85,.13],[4.41,-.12,9.57,3.69,.86,.2],[7.06,.3,9.39,3.67,.83,.05],[8.78,.21,9.53,3.52,.68,-.12],[10.34,.3,9.03,3.07,.61,-.01],[10.88,.31,8.44,2.62,.48,.12],[10.33,.2,8.07,1.56,.22,.07],[9.55,.3,8.02,.08,.08,0]],17,518,244,1.07)
    # Side of scraped leading edge, partly rolled over
    f([[-2.4,-1.4,8.83,.07,.04,0],[-1.65,-2.26,9.19,1.23,.34,-.23],[-1.06,-2.54,9.73,1.47,.51,-.18],[.21,-2.3,9.86,1.95,.67,-.09],[2.23,-2.36,9.38,1.74,.65,.31],[4.4,-2.27,8.96,1.82,.41,.36],[6.34,-1.96,9.19,1.55,.34,.01],[7.83,-1.57,9.74,.84,.23,-.13],[8.76,-.93,9.93,.09,.05,-.1]],29,267,140,.65)
    for verts,indices in L:
        p=verts[:,:3]
        p[:,1]=np.clip(p[:,1],-6.37,6.37)
        x,y,z=p.T
        p[:,0]+= .115*np.sin(2.6*y+1.9*z+1.8*x)+.056*np.sin(y*6+x*3.5-z*3.1)
        p[:,2]+=.12*np.sin(x*1.15-y*.84+z)+.05*np.sin(y*3.17-x*1.58+z*2)
        p[:,1]+=.125*np.sin(2.45*x+z*1.63+y*.4)
        tri=indices.reshape(-1,3)
        # Area-weighted normals preserve the bevels of the torn rims.
        f,g,h=p[tri].transpose(1,0,2)
        nm=np.cross(g-f,h-f)
        verts[:,3:6]=0
        for k in range(3): np.add.at(verts[:,3:6],tri[:,k],nm)
        verts[:,3:6]=unit(verts[:,3:6])
    return L
def studio():
    # Spatula and kitchen counter
    L=[oval([-12.6,-3.15,6.8],[1.25,.235,4.66],3,.32,-.37,-.24),
       oval([-15.7,-2.49,14.14],[.46,.31,6.44],3,.42,-.45,-.24),
       oval([-14.36,-2.8,11.33],[.75,.51,.12],3,.51,-.37,-.24),
       surface(xyz(np.linspace(-85,78,61)[None,:],np.linspace(-105,48,60)[:,None],.08),4,closed=False),
       oval([-23.4,22.29,4.6],[16,14,4.65],4,.13,0,-.08),
       oval([-26,20,9.48],[6.4,6.35,.5],3,.25,.075,-.23),
       oval([-9,31,-7],[43,3,6.6],2,.13),
       oval([17,23,12],[15,9.5,30],5,.55,0,-.2),
       oval([-6,38,9],[46,4,12],2,.2),
       oval([-6,33,14],[40,1,.84],2,.24),
       oval([-24,29,8.87],[6,4.5,1.1],2,.63),
       oval([-8.3,33,8.6],[.46,1.8,5.7],2,.26),
       oval([-19,32,10.3],[13,1.65,.33],2,.31)]
    return L
def make():
    return combine(gelato()+[pan()]+studio())
if __name__=='__main__':
    v,i=make()
    print(v.shape,len(i)//3,v.min(0),v.max(0))
