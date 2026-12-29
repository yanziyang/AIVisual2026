"""Lagrangian strand deposition. A track is a list of (time, x, y, wet radius)."""
from model import *
from scipy.ndimage import gaussian_filter1d,maximum_filter1d
from scipy.spatial import cKDTree
# Each reversal reflects a change in the direction of the paddle.
track=np.array([
 [-.44,9.4,-5.7,.012],[-.31,8.73,-5.25,.092],[-.14,7.7,-4.1,.111],[0,6.43,-2.42,.102],
 [.17,5.88,-2.62,.058],[.26,5.38,-2.66,.025],[.4,3.8,-2.48,.083],[.57,3.39,-1.96,.118],
 [.68,3.42,-1.68,.128],[.81,1.2,-1.72,.089],[.94,-1.36,-1.98,.106],[1.05,-2.67,-2.6,.12],[1.16,-3.48,-2.08,.1],
 [1.29,-3.7,-2.56,.102],[1.4,-3.17,-2.35,.06],[1.54,-3.09,-.95,.084],[1.73,-.54,.99,.089],[1.91,3.24,1.35,.076],[2.17,8,2.72,.085],[2.27,9.43,3.82,.115],
 [2.45,7.18,4.56,.088],[2.64,1.04,4.4,.068],[2.81,-3.47,3.45,.1],[2.96,-3.71,1.08,.137],
 [3.074,-2.91,-.43,.368],[3.18,-1.86,-2.07,.441],[3.27,-.73,-2.56,.406],[3.39,.74,-2.51,.33],[3.52,2.8,-2.99,.275],[3.62,3.97,-3.47,.147],
 [3.76,5.36,-4.26,.123],[3.88,6.37,-5.21,.092],[4.03,7.83,-4.86,.104],[4.17,8.93,-2.66,.107],[4.33,8.27,.43,.096],[4.55,4.46,3.82,.053],[4.83,.55,4.9,.039],
 [5.17,-5.35,4.69,.047],[5.53,-7.72,2.57,.086],[5.88,-7.52,-.32,.09],[6.16,-4.2,2.76,.103],[6.42,2.5,4.2,.124],[6.7,9.26,3.28,.165],[6.96,11.72,-1.24,.187],
 [7.16,11.1,-3.26,.183],[7.38,9.1,-1.49,.139],[7.61,7.46,.78,.129],[7.84,3.6,1.86,.088],[8.04,.25,1.16,.121],[8.22,-2.31,-.1,.218],[8.36,-2.19,-1.74,.309],
 [8.51,-.41,-3.01,.243],[8.71,2.42,-4.77,.17],[8.89,6,-5.17,.153],[9.09,10.64,-4.17,.205],[9.23,11.22,-4.95,.218],
 [9.38,9.58,-5.45,.212],[9.55,6.47,-5.34,.18],[9.78,2.66,-5.74,.2],[10,-1.11,-4.92,.214],[10.25,-4.42,-4.17,.195],
 [10.44,-6.08,-2.37,.243],[10.62,-6.38,1.68,.212],[10.83,-.66,3.83,.163],[11.07,7.61,3.76,.169],[11.21,10.78,2.59,.202],
 [11.39,10.8,-.56,.207],[11.51,10.75,-1.92,.198],[11.62,10.77,-2.79,.19],[11.73,9.12,-4.31,.17],[11.86,5.5,-5.46,.099],
 [12.07,.53,-5.31,.093],[12.22,-3.95,-5.15,.13],[12.42,-6.11,-2.9,.076],[12.64,-5.22,1.69,.096],[12.84,-.86,3.22,.146],
 [13,4.02,2.07,.168],[13.12,5.34,-1.06,.18],[13.18,6.13,-2.96,.203],[13.23,5.86,-3.39,.228],[13.27,5.29,-2.09,.228],[13.31,5.79,-2.24,.218],
 [13.36,5.36,-3.61,.213],[13.41,4.91,-2.77,.2],[13.45,5.84,-1.88,.186],[13.52,4.69,-2.95,.183],[13.65,3.83,-1.77,.184],[13.83,1.51,-1.4,.175],
 [14,-1.43,-1.16,.196],[14.12,-1.68,-1.83,.216],[14.32,1.24,-2.24,.259],[14.49,3.93,-2.9,.247],[14.65,4.33,-4.53,.184],
 [14.79,2.64,-5.73,.14],[14.95,-.2,-5.96,.113],[15.11,-1.55,-5.32,.139],[15.25,.54,-4.47,.115],
 [15.43,3.28,-2.92,.087],[15.66,2.94,.61,.076],[15.86,.62,1.37,.057],[16.06,.03,.86,.045],[16.29,1.13,1.77,.007],[16.5,1,1.9,.001]])
# Height of the pouring tool. Wide movements are smoothed relative to impact.
toolkeys=np.array([
 [-.5,6,0,18],[0,1.59,-1.4,19.62],[.39,.49,-1,20.07],[.61,-1.3,-1,22.1],[1.02,-4,-1,27],
 [1.46,2,-1,24],[1.81,6.49,0,21.83],[2.06,9.94,.44,18.86],[2.32,4.6,1.61,17.85],[2.71,-3,1.3,17.84],[3.04,-2.5,-1.2,16.12],
 [3.25,.96,-2.9,18],[3.68,7,-4,23],[4.02,9,-2,24],[4.44,2,4,25],[4.95,-7,3,26],[5.45,-9,1,28],[5.88,-6.6,2,29],
 [6.26,2.53,4,27],[6.6,8,2,25],[7.09,10.8,-4.1,23],[7.42,7,-1,21],[7.85,-2.5,2,22.5],[8.2,-2.3,-.36,21],[8.47,1.08,-3,18.24],
 [8.76,5.58,-4,14.41],[9.03,8.3,-4.74,14.17],[9.27,8.8,-5.2,16.9],[9.62,2,-5,20],[10.1,-4.15,-4.9,23],[10.54,-6.7,2.6,22.6],
 [10.84,4.31,4.9,21.4],[11.25,12.3,2,20.1],[11.55,10,-4,21.7],[11.85,1.32,-6,22],[12.41,-8,-1.2,23],[12.77,-1,3,23],
 [13.08,6.2,-1.5,21.3],[13.31,5.7,-2.3,22.2],[13.56,2.4,-2.74,22.1],[13.97,-1.69,-1.23,23],[14.43,4.58,-3.68,23],[14.84,.84,-5.57,24],[15.12,.44,-5.6,25],[15.54,2,.61,25.3],[16.4,1,1,28]])
tool=CubicSpline(toolkeys[:,0],toolkeys[:,1:],bc_type='natural')
def filter1(p,k):
    return gaussian_filter1d(p,k,axis=0,mode='nearest')
def cover(height,x,y):
    return map_coordinates(height,[y*64+1023.5,x*64+1023.5],order=1,mode='nearest')
def tube(P,r,wet,mat=6,M=32):
    # An unwrapped moving frame stays continuous through vertical falls.
    t=unit(np.gradient(P,axis=0))
    theta=np.arctan2(t[:,1],t[:,0])
    th=np.unwrap(theta)
    phase=-np.cumsum(np.r_[0,np.diff(th)*.5*(t[1:,2]+t[:-1,2])])
    X=xyz(-sin(th),cos(th),0)
    Y=np.cross(t,X)
    a=cross_grid(M)+phase[:,None]
    radial=cos(a)[:,:,None]*X[:,None]+sin(a)[:,:,None]*Y[:,None]
    stretch=1+.395*wet
    dims=xyz(stretch,stretch,1/(stretch**.84))
    p=P[:,None]+radial*(dims*r[:,None])[:,None]
    return surface(p,mat,attr=r[:,None])
class Pour:
    def __init__(self,height):
        self.h=height
        T=track[:,0]
        t=np.linspace(T[0],T[-1],16600)
        x,y=CubicSpline(T,track[:,1:3],bc_type='natural')(t).T
        r=PchipInterpolator(T,track[:,3])(t)
        x+=.053*sin(t*28)+.021*sin(45*t)
        y+=.058*cos(24*t)+.029*sin(33*t)
        # A rolling contact patch bridges narrow scoring in the frozen surface.
        z0=cover(height,x,y)
        z=np.maximum.reduce([z0]+[cover(height,x+r*.82*cos(a),y+r*.82*sin(a))-.34*r for a in np.arange(10)*pi/5])
        z=filter1(z,3.5)
        P=xyz(x,y,z+.18*r)
        d=np.cumsum(np.r_[0,np.linalg.norm(np.diff(P,axis=0),axis=1)])
        new=np.arange(0,d[-1],.036)
        t,x,y,z,r=[np.interp(new,d,a) for a in (t,x,y,P[:,2],r)]
        z=filter1(z,3.1)
        # Resolve crossings with preceding material; folds settle into the previous coat.
        tree=cKDTree(xyz(x,y,0)[:,:2])
        neighbours=tree.query_ball_point(tree.data,r*1.03+.49)
        for j,near in enumerate(neighbours):
            a=np.asarray(near)
            a=a[(t[a]<t[j]-.07)&(a<j-15)]
            if not len(a):continue
            dist=(x[j]-x[a])**2+(y[j]-y[a])**2
            U=(1.15*r[j]+1.37*r[a])**2-dist
            keep=U>0.
            if not keep.any():continue
            level=z[a[keep]]+.36*np.sqrt(U[keep])
            z[j]=max(z[j],np.max(level))
        z=filter1(z,3.6)
        self.T=t
        self.path=filter1(xyz(x,y,z),2.2)
        # Pull the hanging lengths towards the side of the nearest frozen fold.
        verts=np.load('work/base.npz')['v']
        skin=verts[(verts[:,6]==1)&(verts[:,8]>.16),:3]
        dist,nn=cKDTree(skin).query(self.path)
        w=ramp((dist-r*.78)/.29)*ramp((1.85-dist)/.86)*ramp((.25-r)/.14)
        self.path+=filter1((skin[nn]-self.path)*w[:,None],5.3)*.67
        dr=unit(np.gradient(self.path,axis=0))
        self.slope=filter1(np.abs(dr[:,2]),3.1)
        self.path[:,2]-=.013*self.slope
        self.path+=filter1((filter1(self.path,5)-self.path)*self.slope[:,None],2)
        self.swell=1+.077*sin(new*3.6)+.031*cos(new*6.8)+.019*sin(new*11.3)
        self.swell*=1-.19*self.slope
        self.beadpoint=self.path[np.searchsorted(t,1.29)]
        # Set a few low spots where the coating gathers as it cools.
        self.pools=sum(a*exp(-((t-u)/w)**2) for u,w,a in
            [(1.11,.05,.31),(3.145,.108,.23),(3.49,.047,.23),(3.863,.064,.56),
             (4.168,.054,.2),(7.145,.056,.59),(8.285,.168,.55),(9.147,.081,.51),
             (9.643,.069,.38),(10.39,.135,.61),(11.68,.084,.45),(13.38,.108,.18),
             (14.083,.158,.38),(14.42,.03,.21)])
        self.swell+=self.pools
        self.r=r*(1+.064*sin(21*t)+.034*sin(38*t))
        # A fine trail on the far inside corner of the tub.
        u=np.linspace(0,1,84)
        self.trace=tube(xyz(-11+.035*sin(u*6),6.8+.61*u+.95*u**18,4.5+5.62*(1-(1-u)**1.5)),.071+.019*sin(9*u),0*u)
    def mesh(self,t):
        k=np.searchsorted(self.T,t)
        k=max(k,2)
        frac=(t-self.T[k-1])/(self.T[k]-self.T[k-1])
        tip=self.path[k-1]+frac*(self.path[k]-self.path[k-1])
        tipR=np.interp(t,self.T,self.r)
        age=t-self.T[:k]
        settled=1-np.exp(-np.maximum(age,0)*2.47)
        p=self.path[:k].copy()
        radius=self.r[:k]*(1+(self.swell[:k]-1)*settled)
        p[:,2]-=(.05+.15*self.slope[:k]+self.pools[:k]*.28)*radius*settled
        # Strand is drawn off the lip of the tool, stretching before contact.
        S=tool(t)
        h=S[2]-tip[2]
        f=np.linspace(.0,1,156)
        delay=np.clip(h*.011,.06,.18)
        jerk=tool(t-delay)-S
        xy=S[:2]+(tip[:2]-S[:2])[None,:]*(1-f[:,None])**1.9+jerk[None,:2]*(f*(1-f))[:,None]*.91
        z=tip[2]+h*(.34*f+.66*f**1.16)
        air=xyz(*xy.T,z)
        P=np.concatenate((p,air))
        wet=np.r_[settled,f*0.]
        rr=np.interp(t+delay*f,self.T,self.r)
        rr=rr*(.72+.21*f+.25*exp(-f*22))+.011
        rr+=.46*exp((f-1)*h*1.52)+.023*sin(8*f+t*31)*f
        rr=np.maximum(.027,rr)
        R=np.r_[radius,rr]
        # Surface tension rounds off the transition from free fall into the laid ribbon.
        imin=max(0,k-35)
        piece=P[imin:]
        dd=np.cumsum(np.r_[0,np.linalg.norm(np.diff(piece,axis=0),axis=1)])
        d2=np.linspace(0,dd[-1],int(dd[-1]/.035)+1)
        piece=xyz(*(np.interp(d2,dd,a) for a in piece.T))
        sigma=(.076+tipR*.36)/.035
        w=ramp(d2/.51)*ramp((d2[-1]-d2)/.56)
        P=np.vstack((P[:imin],piece+(filter1(piece,sigma)-piece)*w[:,None]))
        R=np.r_[R[:imin],np.interp(d2,dd,R[imin:])]
        wet=np.r_[wet[:imin],np.interp(d2,dd,wet[imin:])]
        parts=[tube(P,filter1(R,1.96),wet,M=28),self.trace]
        if t>1.286:
            q=ramp((t-1.286)/.21)
            s=1-exp(-max(0,t-1.286)*.79)
            u=np.linspace(0,1,54)
            drop=self.beadpoint+xyz(-.044*u,-.77*np.sin(u*pi*.5)*q,-(.19*q+1.07*s)*u**1.9)
            R=( .101-.045*u+.092*exp(-((u-.88)/.113)**2))*q
            R*=np.sqrt(np.maximum(.0001,1-ramp((u-.9)*10)))
            parts.append(tube(drop,R,.07*u,M=24))
        # Include a chocolate-coated silicone paddle whenever it can enter the view.
        if S[2]<24.8:
            tilt=.18*sin(3*t)-.16
            angle=.37+.39*cos(2.23*t)
            parts.append(oval(S+[.1,.02,3.54],[1.67,.64,3.1],8,.42,tilt,angle,36))
            parts.append(oval(S+[.1,.02,1.33],[1.78,.78,1.26],7,.63,.03,angle,44))
            parts.append(oval(S+[.82,.42,.55],[.63,.46,.69],7,.85,.2,angle,30))
            parts.append(oval(S+[.03,.02,.31],[.66,.57,.78],7,.89,-.11,angle,32))
            parts.append(oval(S+[.05,0,8.54],[.65,.56,4.3],8,.51,tilt,angle,24))
            for va,ind in parts[2:]:
                if va[0,6]==7:
                    va[:,7]=.55
                    X,Y,Z=(va[:,:3]-S).T
                    va[:,2]+=.126*sin(2.32*X+Y*1.21+t*3.)+.054*sin(X*4.47+Z)
                    va[:,1]+=.057*sin(X*3.+Z*2.6+t*3.)
        return combine(parts)
