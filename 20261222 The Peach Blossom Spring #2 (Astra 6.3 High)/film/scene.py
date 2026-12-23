"""Peach Blossom Spring | scene construction in metres, +Z upstream, +Y up."""
import numpy as np
from math import sin,cos,tan,sqrt,atan,pi,exp,atan2
from random import seed,uniform as R,choice,randint as I
from collections import defaultdict
from PIL import Image
import os
seed(404)
TAU=pi*2
def S(a,b,x):
    v=min(1,max(0,(x-a)/(b-a)))
    return v*v*(3-2*v)
def mix(a,b,t): return a+t*(b-a)
def V(*a):return np.array(a,dtype=float)
def unit(v):return v/np.linalg.norm(v)
def tint(rgb,v):return tuple(i*v for i in rgb)
white=(1,1,1)
def path(z):
    return (1.52*sin(z*.177-.85)+.46*sin(.4*z-.8))*S(40,29,z)+(.67*sin((z-44)*.32)+.24*sin((z-43)*.65))*S(39,45,z)*S(65,60,z)+(1.55*sin((z-63)*.2)+.7*sin(z*.28))*S(63,70,z)*S(102,92,z)
def bank(z,s):
    return 3.43+.56*sin(.39*z+s)+.62*sin(.8*z+s*2)+1.3*S(29,37,z)
def level(z):
    return .64+3.62*S(43,64,z)-3.88*S(65,85,z)
def patch(x,z):
    if z<83:return -1
    return (int((x+60)/10)*7+int((z-83)/9)*3)%8
def elevation(x,z):
    u=x-path(z); r=abs(u)
    noise=.052*sin(x*3.42+z*.91)*sin(z*3-x)+.026*sin(x*6.1)*cos(z*5.24)
    if z<43:
        d=r-bank(z,1 if u>0 else -1)
        k=.04+.26*d+.25*sin(.45*z+u*.34)*S(-1,1,d)+.17*sin(x*1.9+z*.29)+max(d-1,0)*(.14+.16*sin(z*.5))
        h=mix(-.9,k,S(-2,0,d))
        return max(h,-.7+1.34*S(38.45,42.5,z)) + noise
    h=level(z)
    if z<64:return h+.21*S(.48,1.5,r)+noise*.6
    j=S(.67,1.34,r+.15*sin(z*1.47))
    vv=max(0,min((z-83)%9,9-(z-83)%9,x%10,10-x%10))
    field=(.18 if patch(x,z) in [0,2,6,7] else -.19)+.24*S(.52,.17,vv)
    if z<83:field=-.16
    if z>=104:field=.19+.32*S(106,124,z)
    if z>83 and 0<x<10 and z<101: field=-.145+.23*S(.46,.16,vv)
    side=mix(h+S(0,9,r)*sin(x*1.2+z*.25)*.6,field,S(64,84,z+min(r*1.7,12)))
    return mix(h,side,j)+noise*(1-.4*j)
# The camera uses cubic Hermite interpolation with smooth velocities.
keys=[(0,0,.72),(9,9,1.28),(26,30,1.19),(34.3,36.65,.14),(35.4,36.82,.27),(40,41.25,1.12),(44,45.5,1.06),(57,60.6,1.1),(61,65,.99),(68,70.4,.86),(85,87.8,.98),(92,93,.42),(96,93.8,.04)]
def distance(t):
    for (a,b,v),(c,d,w) in zip(keys,keys[1:]):
        if t<=c:
            p=(t-a)/(c-a)
            return mix(b,d,S(0,1,p))+(c-a)*p*(1-p)*((1-p)*v-p*w)
    return keys[-1][1]
def camera(t):
    z=distance(t); zb=min(36.78,z); foot=S(35,38,t); cave=S(42,47,z)*S(65,60,z)
    heading=lambda d,m:atan((path(d+m)-path(d))/m)
    b=heading(zb,3.08)
    floaty=.037*sin(1.52*t)+.012*sin(2.38*t)
    walk=foot*S(95,89,t); rise=S(33.8,36,t)
    # Boarding height to standing, then the last step down onto the shingle.
    y=mix(1.38+floaty,1.94,rise)+S(39.5,42,z)*.32 + level(z)-.64
    y+=.018*sin(z*9.37)*walk+.013*sin(t*1.14)
    x=path(z)+.03*sin(z*4.685)*walk+.045*sin(t*1.53)*(1-foot)+.21*S(35,37,t)*S(41,38,t)
    yaw=heading(z,mix(7,3.85,S(38,46,z)*S(70,60,z)))+.085*sin(.535*t)*S(32,27,t)
    yaw+=-.094*sin(.48*(t-60))*S(58,64,t)*S(92,86,t)+.09*S(86,95,t)
    pitch=-.052+.165*S(4,10,t)*S(19,12,t)+.074*S(24,30,t)-.42*S(33,36,t)*S(41,37,t)
    pitch+=.186*S(41,50,t)*S(59,54,t)-.149*S(64,68,t)*S(80,74,t)+.078*S(57,60,t)*S(66,62,t)+.089*S(90,96,t)+.013*sin(t*.86)
    roll=.011*sin(t*1.08)*(1-foot)+.0033*sin(z*4.685)*walk
    f=V(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch))
    q=V(cos(yaw),0,-sin(yaw)); r=q*cos(roll)+np.cross(f,q)*sin(roll)
    return V(x,y,z),np.stack((r,np.cross(f,r),f)),tan((69+6*S(54,62,t)-11*S(76,94,t))*pi/360),V(path(zb),floaty*.85,zb),b
# Materials 0 rock, 1 timber, 2 soil, 3 turf, 4 rope, 5 water, 6 petals,
# 7 dust, 8 birds, 9 marsh blades, 10+ photographic foliage and set dressing.
sprites=['peach','herbs','bough','bamboo','house','farmers','orchard','farm','yard','vine','worker']
ratio={}
for n in sprites:
    if os.path.isfile('assets/'+n+'.png'):
        w,h=Image.open('assets/'+n+'.png').size;ratio[n]=w/h
    else:ratio[n]=1
meshes=defaultdict(list);indices=defaultdict(list)
def mesh(k,pos,uv,col,faces,normal=None):
    p=np.asarray(pos,'f').reshape(-1,3);f=np.array(faces,'i').reshape(-1,3)
    if normal is None:
        n=np.zeros_like(p)
        a,b,c=p[f[:,0]],p[f[:,1]],p[f[:,2]]
        w=np.cross(b-a,c-a)
        for i in range(3):np.add.at(n,f[:,i],w)
        n/=np.maximum(1e-10,np.linalg.norm(n,axis=1)[:,None])
    else:n=np.broadcast_to(normal,p.shape)
    cv=np.broadcast_to(col,p.shape)
    meshes[k].append(np.concatenate((p,n,np.asarray(uv,'f').reshape(-1,2),cv),1).astype('f'))
    indices[k].append(f)
def grid(k,p,uv,col):
    p=np.array(p);m,n=p.shape[:2]
    a=np.arange(n*m).reshape(m,n)[:-1,:-1].ravel()
    mesh(k,p,uv,col,np.stack((a,a+n,a+1,a+1,a+n,a+n+1),1))
def quad(k,a,b,c,d,col=white,x=1,y=1,shift=0):
    mesh(k,[a,b,c,d],[(0,shift),(x,shift),(x,y+shift),(0,y+shift)],col,[0,1,2,0,2,3])
def rod(a,b,r,t,col=white,k=1,sides=9):
    a=np.array(a);b=np.array(b);v=unit(b-a)
    u=unit(np.cross(v,V(0,1,0) if abs(v[1])<.92 else V(0,0,1)))
    w=np.cross(v,u)
    ring=np.linspace(0,TAU,sides+1)[:,None]
    vec=np.cos(ring)*u+np.sin(ring)*w
    p=[a+r*vec,b+t*vec];h=R(0,1)
    uv=[[(i,j*TAU*r/sides+h) for j in range(sides+1)]for i in [0,np.linalg.norm(b-a)*.63]]
    grid(k,p,uv,col)
    mesh(k,[b,*p[1]],[(.5,.5),*(vec[:,[0,2]]*.1+.5)],col,[(0,j,j+1)for j in range(1,sides+1)])
def rock(p,size,col=white,n=10):
    u,v=np.meshgrid(np.linspace(0,TAU,n+1),np.linspace(-1.568,1.568,n//2+2))
    a=R(0,10); l=R(-.36,.36)
    q=np.stack((np.cos(v)*np.cos(u),np.sin(v),np.cos(v)*np.sin(u)),2)
    q=np.sign(q)*np.abs(q)**R(.53,.97)
    q[:,:,0]+=l*q[:,:,1]
    q*=(1+.16*np.sin(u*3+a+v*3)*np.cos(v)+.09*np.cos(5*v+a+u*4))[:,:,None]
    grid(0,p+q*size,np.stack((u,v),2),col)
cards=defaultdict(list)
def card(n,x,y,z,h,angle=0,col=white,flip=False,slope=0,ratioX=1):
    w=ratio[n]*h*ratioX;u=cos(angle)*w;v=sin(angle)*w
    cards[(25 if n=="worker" else 10+sprites.index(n))].append((x,y,z,h,u,v,*col,int(flip),slope))
def package():
    for k,g in cards.items():
        a=np.array(g,'f');m=len(a);x,y,z,h,u,v,r,b,c,flip,sl=a.T
        vv,uu=np.meshgrid(np.linspace(0,1,5),np.linspace(-.5,.5,7),indexing='ij')
        vv=vv.reshape(1,-1);uu=uu.reshape(1,-1)
        def row(t):return t[:,None]
        bend=(.25-uu*uu)*row(h)*.35*vv if k not in (14,15,17,18,25) else 0
        pos=np.stack((row(x)+row(u)*uu,row(y)+row(h)*vv+row(sl)*uu,row(z)+row(v)*uu+bend),2)
        if k in (10,16):
            # Lift low branches over the navigable channel without moving their roots.
            dist=np.abs(pos[:,:,0]-np.vectorize(path)(pos[:,:,2]))
            rise=np.clip((3.28-dist)/2.38,0,1)
            pos[:,:,1]+=rise*rise*(3-2*rise)*np.maximum(0.,2.76-pos[:,:,1]*.56)*(pos[:,:,2]<40)
        uv=np.stack((.5+uu*(1-2*row(flip)),vv+0*row(x)),2)
        ix=np.arange(m*35).reshape(m,5,7)[:,:-1,:-1].ravel()
        mesh(k,pos,uv,np.repeat(a[:,6:9],35,0),np.stack((ix,ix+1,ix+7,ix+1,ix+8,ix+7),1),(0,.7,-.7))
    for k in sorted(meshes):
        offset=0
        for p,f in zip(meshes[k],indices[k]):
            f+=offset;offset+=len(p)
        yield k,np.concatenate(meshes[k]),np.concatenate(indices[k]).astype('u4')
def terrain():
    for start,end,span,res in [(-12,44,20,.16),(44,64,4,.103),(64,84,32,.145),(84,144,48,.22)]:
        m=int((end-start)/res)+1
        zs=np.linspace(start,end,m)
        xs=np.linspace(-span,span,int(2*span/res)+1)
        p=np.array([[(x,elevation(x,z),z)for x in xs]for z in zs])
        grid(2,p,p[:,:,[0,2]]*.44,white)
    for start,end in [(-12,41),(74,145)]:
        for z in np.arange(start,end,4):
            quad(5,(-51,0,z),(51,0,z),(51,0,z+4),(-51,0,z+4))
    # irregular fluted tunnel, open at both ends
    rows=[];uv=[];cols=[]
    for z in np.linspace(44,64,180):
        ring=[];tex=[];vc=[]
        for i in range(89):
            a=TAU*i/88
            q=1+.076*sin(a*5+z*1.41)+.09*cos(a*8-z*2.09)+.042*sin(a*17+3*z)+R(-.044,.044)
            d=(1.11+.29*sin(z*1.17)+.32*S(47,44,z)+.64*S(59,64,z))*q
            h=1.39+q*(1.92+.32*cos(z*1.52)+.31*sin(z*.91))*sin(a)
            ring.append((path(z)+d*cos(a),level(z)+h,z+.105*sin(a*6+z)))
            tex.append((a*.5,z*.34))
            vc.append(tint((.78,.89,.91),(.74+.26*q)*(.48+.52*S(0,.69,h))))
        rows.append(ring);uv.append(tex);cols.extend(vc)
    grid(0,rows,uv,cols)
    for s in [-1,1]:
        for i in range(60):
            z=R(44,64);r=R(.12,.49)
            rock((path(z)+s*(1.05+.29*sin(z*1.17)),level(z)+R(-.05,.62),z),(r,R(.17,.59),r*1.2),(.59,.72,.75))
        for i in range(80):
            r=R(.8,3.5); x=s*R(3.6,23);h=R(2,8);z=R(43.5,49.5)
            rock((x+path(44),h-1,z),(min(r,abs(x)-1.6),h*.7+3,r),(.76,.91,.86),20)
        for i in range(32):
            r=R(.24,1.4);h=R(.1,4.6)
            rock((path(44)+s*(r+1.34+R(-.12,.2)),h,44.15+R(-.34,.46)),(r,r*1.6,r),(.79,.91,.77),16)
        for i in range(22):
            r=R(.53,2.1)
            rock((path(64)+s*(r+1.46),level(64)+R(-.3,5.3),63.6),(r,2*r,r),(.78,.88,.8),18)
    for z in [44,63.8]:
        rock((path(z),level(z)+7.45,z),(6,4,1.14),(.83,.84,.85),26)
    rock((path(44),15.5,47),(14,6.88,3.1),(.82,.93,.88),35)
    for i in range(750):
        z=R(40,66);x=path(z)+R(-2.9,2.9);y=elevation(x,z);s=R(.023,.164)*(.4+.6*S(.34,1.22,abs(x-path(z))))
        rock((x,y-.016,z),(s,s*R(.19,.7),s*.8),tint((.76,.81,.76),R(.62,1.45)),6)
def herbs(x,z,h,angle=None,col=white):
    card('herbs',x,elevation(x,z)-h*.23-.05,z,h,angle if angle!=None else R(-1.3,1.3),tint(col,R(.67,1.13)),I(0,1),R(-.12,.12))
def limb(a,b,c,d,phase):
    # A single tapered, helical, slightly fluted cambium with a transported cross section.
    t=np.linspace(0.,1.,32)[:,None];u=1-t
    p=a*u**3+3*b*t*u*u+3*c*t*t*u+d*t**3
    p+=np.hstack((.086*np.sin(13*t+phase),.029*np.cos(24*t+phase),.11*np.sin(11*t+phase)))*np.sin(t*3.14)
    v=np.gradient(p,axis=0)
    n=np.cross(v,[0,0,1]);n/=np.linalg.norm(n,axis=1)[:,None]
    w=np.cross(v,n);w/=np.linalg.norm(w,axis=1)[:,None]
    angle=np.linspace(0,TAU,13)[None,:]
    radius=(.018+.125*u**1.48)*(.94+.13*np.sin(phase+t*14)+.068*np.sin(5*angle+t*9))
    base=p[:,None,:]+radius[:,:,None]*(n[:,None,:]*np.cos(angle)[:,:,None]+w[:,None,:]*np.sin(angle)[:,:,None])
    uv=np.stack(np.broadcast_arrays(t*2,angle*.14+.16*t),2)
    grid(3,base,uv,(.56,.48,.41))
def tree(x,z,h,s,close=False):
    y=elevation(x,z)-.16;angle=R(-.35,.36)*s
    col=choice([(.96,.92,.94),(1,.84,.87),(1,1.08,1.06),(.98,.71,.76),(.95,1,1.02)])
    orchard=cos(z*1.4+x)>.13
    card('orchard' if orchard else 'peach',x-s*h*(.10 if orchard else .239),y,z,h,angle,col,s>0,ratioX=R(.84,1.12))
    if not close:return
    # Branch skeleton carries several independent sprays of bloom.
    a=V(x,y-.25,z)
    for j in range(4):
        b=a+V(-s*R(-.15,.21),h*R(.18,.34),R(-.22,.2))
        c=b+V(-s*R(.22,1.4),h*R(.18,.27),R(-1.1,1.1))
        d=c+V(-s*R(.32,1.38),R(.2,1),R(-1.12,1.12))
        if z<40 and j<2:
            d[1]=max(d[1],3.59)
            limb(a,b,c,d,z+j*4)
        for k in range(3):
            e=c+(d-c)*R(.4,1.05)
            hh=R(.52,1.22)
            theta=R(-.66,.66);slope=R(-.29,.39)
            if z<40 and j<2:
                card('bough',d[0]-s*hh*cos(theta)*.94,d[1]-.08-s*slope*.5,d[2]-s*hh*sin(theta),hh,theta,col,s>0,slope)
        for k in range(3):
            u=R(.21,.61)
            R(-.85,.85);R(-.25,.41)
def groves():
    for s in [-1,1]:
        for j in range(4):
            z=R(-6,-2)
            while z<42:
                x=path(z)+s*(bank(z,s)+.51+j*2.64+R(-.48,.78))
                tree(x,z,R(4.91,6.79),s,j==0)
                z+=R(3.35,5.43)
        for i in range(465):
            z=R(-6,40.5);x=path(z)+s*(bank(z,s)+R(-1.1,3.1));r=R(.07,.32) if i>68 else R(.28,1.1)
            rock((x,elevation(x,z)-r*.21,z),(r,r*R(.42,.98),r*R(.61,1.29)),tint((.67,.84,.73),R(.64,1.29)),9)
        for i in range(802):
            z=R(-5,43.4);x=path(z)+s*(bank(z,s)+R(-.56,4.4))
            herbs(x,z,R(.22,.97))
        for i in range(221):
            z=R(39.9,44.2);x=path(z)+s*R(.65,6.7)
            herbs(x,z,R(.18,.83))
        for i in range(76):
            z=R(42.7,43.5);x=s*R(3.2,10)
            card('herbs',x,R(.12,.41),z,R(.43,1.74),R(-.7,.7),(.57,.81,.65),I(0,1))
def outside():
    for s in [-1,1]:
        for j in range(8):
            z=R(65,81);x=path(z)+s*R(4,17)
            if abs(x)>5.4 or z<71:card('bamboo',x,elevation(x,z)-1,z,R(6,13),R(-.4,.4),white,I(0,1))
        for j in range(660):
            z=R(63.6,100);x=path(z)+s*(R(.97,2.04) if j<335 else R(1.34,12))
            if z>82 and abs(x-path(z))>1.8:continue
            herbs(x,z,R(.2,.69)*(1+.4*S(2,4,abs(x-path(z)))),R(-1.5,1.5))
        for j in range(106):
            z=R(64,84);x=path(z)+s*R(1.45,5)
            r=R(.11,.67)
            rock((x,elevation(x,z)-.1,z),(r,r*.86,r*1.1),(.73,.85,.66))
        for j in range(16):
            x=s*R(10,43);z=R(105,132)
            card('bamboo',x,-.67,z,R(6.2,13),R(-.65,.65),(.77,.95,.8),I(0,1))
        for j in range(11):
            x=s*R(5.7,42);z=R(102,125)
            tree(x,z,R(3.7,7.4),s)
    for x,z,s,h in [(-5.4,68,-1,5.6),(7.2,70,1,5.7),(-6.3,78,-1,5.3),(3.7,86,1,4.5),(-4.8,98,-1,5.7),(7.3,102,1,6.3)]:
        tree(x,z,h,s,True)
    for x,z,h,ang in [(-10,107,5.6,-.32),(10.6,112,5.7,.37),(-21,114,4.8,-.49),(19,104,4.4,.23),(2,124,5.1,-.12),(-30,122,6,.12),(34,117,6,.24)]:
        n='farm' if x>7 else ('yard' if x in [2,-21] else 'house')
        h=h*(1.5 if n!='house' else 1.16)
        lift={'house':.09,'yard':.188,'farm':.215}[n]
        card(n,x,-lift*h,z,h,ang,(.93,.96,.93),x>0)
        for j in range(40):
            xo=x+R(-.48,.48)*ratio[n]*h
            herbs(xo,z+(xo-x)*tan(ang)-R(.18,1.1),R(.44,.79))
    card('farmers',.21,.312,103.2,1.88,.06,(.95,.98,1.))
    card('worker',-5.32,.0,94.3,1.42,-.19,(.88,.93,.96))
    card('worker',5.34,.05,88.7,1.24,.17,(.86,.94,1.),True)
    for x,z,y,h in [(-2.1,42.46,2.75,2.3),(.1,42.83,3.1,1.52),(2.4,42.5,2.31,2.53),(-1.13,64.2,6.23,1.44),(1.09,64.17,6.8,1.52)]:
        card('vine',x,y,z,h,.01,(.69,.79,.56),x>0)
    # bamboo fences with finely bound rails
    for s,start,end in [(1,66,77),(-1,73,82),(1,89,96),(-1,98,113)]:
        prev=None
        for z in np.arange(start,end,1.68):
            x=path(z)+s*1.11
            a=V(x,level(z)-.21,z)
            c=a+V(R(-.12,.12),R(.96,1.29),.06)
            rod(a,c,.054,.049,(1.22,1.42,1.04))
            for i in [.44,.84]:
                b=a+(c-a)*i
                if prev is not None:rod(prev[i],b,.036,.039,(1.13,1.3,.96))
                for j in [-.02,.006,.03]:
                    rod(b+V(0,j,0),b+V(0,j+.02,0),.064,.067,(.76,.73,.66),4)
            prev={i:a+(c-a)*i for i in [.44,.84]}
    for i in range(1770):
        x=R(-28,28);z=R(83,122)
        if abs(x-path(z))<1.46 or patch(x,z) in [0,2,6,7]:continue
        col=(1.47,1.19,.41) if patch(x,z) in [3,5] else (.91,1.04,.72)
        herbs(x,z,R(.59,1.03),R(-.62,.62),col)
    for z in [91.8,100.9,109.9,118.8,127.9,136.9]:
        for x in np.arange(-34,34,.92):
            if abs(x-path(z))>1.24:herbs(x,z,R(.35,.67))
def skiff():
    def xy(z,s,w=0,h=0):return V((.71-.047*z*z+w)*s,.485+.026*z*z+h,z)
    for s in [-1,1]:
        for i in range(25):
            z=-1+i*.17;v=z+.17
            a=xy(z,s);b=xy(v,s)
            rod(a,b,.058,.059,(.82,.69,.62),21)
            for j in range(4):
                f=j*.17
                u=xy(z,s,-f*.29,-f)
                t=xy(v,s,-f*.29,-f)
                quad(21,u,t,t+V(-s*.05,-.175,0),u+V(-s*.05,-.175,0),tint((1,.92,.86),1-j*.14),.135,.157,j*.19)
            if i%4==0:rod(a+V(-s*.045,0,0),a+V(-s*.24,-.53,0),.037,.049,(.51,.51,.51),21)
        rod(xy(3.25,s),V(0,.85,3.48),.065,.07,(.82,.69,.63),21)
    for j in range(7):
        z=2.04+j*.17;v=z+.166
        quad(21,xy(z,-1),xy(z,1),xy(v,1),xy(v,-1),tint((1.02,1.07,1.13),R(.78,1)),.7,.124,R(0,.84))
    quad(21,xy(3.23,-1),xy(3.23,1),(.04,.85,3.5),(-.04,.85,3.5))
    quad(21,(-.6,.04,-1),(.6,.04,-1),(.44,.04,2.04),(-.44,.04,2.04),(.42,.36,.34))
    quad(21,(-.46,0,2.04),(.46,0,2.04),xy(2.04,1),xy(2.04,-1),(.46,.41,.41))
    rod((0,.62,3.26),(0,1.001,3.26),.082,.067,(.86,.87,.76),21,14)
    for j in range(6):
        y=.8+.023*j;rod((0,y,3.26),(0,y+.021,3.26),.09,.089,(.87,.75,.54),24,16)
    for i in range(9):
        r=.136+.024*cos(i*3.08)
        def rope(a):return V(.013+r*cos(a),.671+.014*i+.004*cos(2*a+i*.23)+.032*sin(a),2.52+r*sin(a))
        for j in range(33):
            rod(rope(TAU*j/33),rope(TAU*(j+1)/33),.015,.015,tint((.93,.78,.58),R(.78,1)),24,6)
def particles():
    for k,count in [(6,2850),(7,1380),(8,14),(9,21000),(26,16)]:
        a=np.arange(count)[:,None]
        p=np.zeros((count,3))
        p[:,2]=np.random.uniform(-6,108,count)
        if k==6:p[:int(count*.58),2]=np.random.uniform(-4,40,int(count*.58))
        p[:,0]=np.random.uniform(-10,10,count)
        p[:,1]=np.random.uniform(0,9,count)
        if k==8:p[:]=np.column_stack([a*1.6,10+np.sin(a*3)*1.36,111+np.cos(a*1.27)*4])
        if k==9:
            p[:,2]=np.random.uniform(83,113,count);p[:,0]*=1.74
            p[:,1]=[elevation(x,z) if abs(x-path(z))>1.49 and z<105 else -2 for x,_,z in p]
        if k==26:
            p[:,2]=np.random.uniform(2.07,3.2,count);p[:,0]=np.random.uniform(-1,1,count)*(.68-.048*p[:,2]**2);p[:,1]=.504+.026*p[:,2]**2
        uv=np.tile([[0,0],[1,0],[1,1],[0,1]],(count,1))
        mesh(k,np.repeat(p,4,0),uv,white,(a*4+[0,1,2,0,2,3]),(0,1,0))
def assemble():
    np.random.seed(404)
    terrain();groves();outside();skiff();particles()
    return package()
