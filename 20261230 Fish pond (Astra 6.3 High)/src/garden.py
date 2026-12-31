from shape import *
import random as R
from math import atan2
U=R.uniform
pick=R.choice
MOUTH=A([-.18,.12,.382])
B=unit(A([1.,-.32,-.235]))
SIDE=unit(np.cross(Z,B))
TOP=np.cross(B,SIDE)
DRIP=MOUTH-TOP*.054-B*.012
def stone(m):
    # Concentric rings of a rounded rectangle with a worn bevel
    path=[]
    for x,y in [(1,1),(-1,1),(-1,-1),(1,-1)]:
        a=atan2(y,x)
        path.append((x,y,np.linspace(a-pi/4,a+pi/4,17)))
    def ring(r,z):
        o=[]
        for i,(x,y,a) in enumerate(path):
            rad=.055+.035*(r-.75)/.26
            p=xyz(x*(r-rad)+rad*cos(a),y*(r-rad-.07)+rad*sin(a),z)
            o.append(p)
            nx,ny,b=path[(i+1)%4]
            q=xyz(nx*(r-rad)+rad*cos(b[0]),ny*(r-rad-.07)+rad*sin(b[0]),z)
            o.append(np.linspace(p[-1],q,147)[1:-1])
        return np.vstack(o+[o[0][0:1]])
    profile=[(.75,-.32),(.75,-.09),(.75,.008),(.751,.042),(.752,.055),(.754,.063),(.758,.07),(.764,.075),(.774,.078)]
    profile.extend([(r,.079) for r in np.linspace(.78,.974,24)])
    profile.extend([(.985,.078),(.994,.075),(1,.068),(1.005,.06),(1.008,.049),(1.009,.033),(1.01,-.02),(1.01,-.32)])
    p=A([ring(r,z) for r,z in profile])
    x,y,z=p.transpose(2,0,1)
    k=.0025*sin(34*x+11*y)*sin(23*y+3)+.003*cos(18*x-17*y+4*z)+.001*sin(77*x+57*y+15*z)
    p=p+xyz(k*sin(x*50),k*cos(y*37),k+.0007*sin(141*y+54*x))
    m.surface(p,[.49,.475,.42],1,wrap=True)
    m.blob([0,0,-.43],[2,2,.175],[.26,.215,.15],2,20,40)
    placed=[]
    for i in range(17000):
        r=U(.068,.151) if i<92 else U(.025,.068) if i<1200 else U(.006,.027)
        x=U(-.75,.75); y=U(-.68,.68)
        if any((x-a)**2+(y-b)**2<(.80*(r+s))**2 for a,b,s in placed):continue
        placed.append((x,y,r))
        shade=A(pick([[.79,.704,.55],[.49,.414,.344],[.33,.339,.333],[.63,.604,.53],[.48,.41,.324],[.21,.216,.209],[.68,.539,.39],[.71,.678,.6]]))*U(.76,1.09)
        n=9 if r<.03 else 15 if r<.07 else 26
        m.blob([x,y,-.239+U(-.008,.005)],r*A([1.15,U(.7,.99),U(.52,.79)]),shade,2,n//2+1,n,U(0,tau),U(.055,.17),U(0,22))
    saved=R.getstate()
    for i in range(2100):
        x=U(-.75,.75); y=U(-.68,.68); r=U(.005,.017)
        c=A(pick([[.457,.386,.293],[.24,.253,.256],[.73,.62,.446],[.52,.485,.398]]))*U(.66,1.17)
        m.blob([x,y,-.244],r*A([1.24,.86,.72]),c,2,4,7,U(0,tau),.09,i)
    R.setstate(saved)
    m.blob([0,0,-.68],[7,7,.45],[.15,.165,.071],3,26,60)
    R.seed(914)
    for i in range(120):
        a=U(0,tau);d=U(1.25,3.8)
        x,y=d*cos(a),d*sin(a)
        r=min(max(abs(x)-1,abs(y)-.93)+.035,U(.22,.65))
        if r<.1:continue
        m.blob([x,y,-.15],r*A([1,1,U(.42,.65) if y<0 else U(.56,1.2)]),A([.42,.41,.35])*U(.49,1.12),1,12,21,U(0,6),.205,i)
def bamboo(m):
    u,v=uvgrid(128,92)
    a=tau*v
    n=SIDE*cos(a)[...,None]+TOP*sin(a)[...,None]
    h=u*2.95
    g=np.mod(h+.132,.39)
    r=.055+.0015*h+.004*exp(-((g-.035)/.017)**2)+.0026*exp(-((g-.048)/.003)**2)+.0006*sin(a*14)
    slant=.015*sin(a)
    p=MOUTH-B*(h-slant)[...,None]+n*r[...,None]
    m.surface(p,[.59,.478,.225],4,h,v,wrap=True)
    u,v=uvgrid(16,92)
    p=MOUTH-B*(u*1.8-slant)[...,None]+n*(.044+.0006*sin(a*14))[...,None]
    m.put(p,-n,[.285,.18,.063],4,u*1.8,v)
    u,v=uvgrid(8,92)
    a=v*tau
    p=MOUTH+B*(slant+.0018*sin(pi*u))[...,None]+n*(.044+.011*u+.0006*sin(a*14))[...,None]
    m.surface(p,[.89,.754,.503],5,u,v,wrap=True)
    for j in range(10):
        o=MOUTH-B*(1.125+j*.0058)
        u,v=uvgrid(7,50)
        t=u*tau
        m.surface(o+B*.0036*cos(t)[...,None]+n*(.058+.0038*sin(t))[...,None],[.26,.17,.087],0)
def maple(m,o,r,a,col,tilt=.14,curl=.11):
    d=vec(a)*cos(tilt)+Z*sin(tilt)
    s=vec(a+pi/2)
    normal=np.cross(d,s)
    m.rod(o-d*r*.69+Z*.002,o,.00074,.0013,A(col)*.67,0)
    for k in range(-3,4):
        phi=k*.627
        f=d*cos(phi)+s*sin(phi)
        l=s*cos(phi)-d*sin(phi)
        length=r*[1,.903,.726,.46][abs(k)]
        u,v=uvgrid(36,8)
        w=(v*2-1)
        width=(.155-.015*abs(k))*(1-u)**.79*(.24+.99*sin(pi*u)**.73)*(1+.164*cos(30*pi*u))
        p=o+length*((u+width*abs(w)*.1)[...,None]*f+l*(w*width)[...,None]+normal*(curl*u**2+.033*w*w*sin(pi*u)+.014*sin(8*u+k)*w)[...,None])
        m.surface(p,col,7,u,w)
def moss(m):
    # tuft bases are sampled directly on each cushion
    bases=[];shades=[]
    for i in range(126):
        a=pick([0,1,2,3,3,3])
        r=U(.03,.128)
        x=U(-.926,.926); y=.888+U(-.036,.03)
        if a==1:x,y=-x,-y
        if a==2:x,y=y,x*.87
        if a==3:x,y=-y,x*.91
        if a!=3 and abs(x)<.175:continue
        h=U(.25,.58)*r
        o=A([x,y,.076])
        col=A([.295,.348,.095])*U(.68,1.06)
        m.blob(o,[r,r*.96,h],col,3,10,17,.2,.145,i)
        n=int(31500*r*r)
        angle=np.random.rand(n)*tau; rad=np.sqrt(np.random.rand(n))*.99
        b=o+xyz(r*rad*cos(angle),r*.96*rad*sin(angle),h*sqrt(1-rad**2))
        bases.append(b)
        shades.append((.89+.46*np.random.rand(n,1))*col)
    b=np.concatenate(bases)
    d=np.random.randn(len(b),3)*.004+Z*.012
    cluster(m,b-.005*Z,b+d,np.random.uniform(.001,.0038,(len(b),1)),np.concatenate(shades),8)
def plants(m):
    for j in range(137):
        a=U(0,tau);dist=U(1.33,3.28)
        base=vec(a)*dist-Z*.14
        if max(abs(base[0]),abs(base[1]))<1.13:continue
        scale=U(.48,1.14) if base[1]>-.75 else U(.3,.62)
        for k in range(8):
            angle=k*2.4+U(-.34,.34);d=vec(angle); side=vec(angle+pi/2)
            bend=U(.4,1.05); length=scale*U(.43,.84)
            def stem(t):
                return base+length*(d*(bend*t**1.38)[...,None]+Z*(1.46*t-.99*bend*t*t)[...,None]+side*(.055*sin(4*t))[...,None])
            col=A(pick([[.25,.382,.071],[.136,.28,.09],[.39,.48,.096],[.193,.331,.047]]))*U(.72,1.2)
            u,v=uvgrid(12,4);q=v*2-1
            w=(.015 if j%3 else .064)*length
            m.surface(stem(u)+w*(q*sin(pi*u)**.53)[...,None]*side+Z*w*(.43*abs(q)*sin(pi*u))[...,None],col,6,u,q)
            if j%3:
                ts=np.linspace(.19,1,26)
                t=np.repeat(ts,2);p=stem(t)
                fw=unit(stem(t+.008)-p);s=side*np.tile([-1,1],len(ts))[:,None]
                l=length*(.176*(1-t)**.63+.003)*np.random.uniform(.8,1.2,(len(t),))
                cluster(m,p,p+l[:,None]*(s+fw*.59-Z*.19),l[:,None]*.16+.0015,col*(.71+t[:,None]*.47),6,fw,Z*l[:,None]*.174)
    for i in range(300):
        a=U(0,tau); r=U(1.34,2.5);base=vec(a)*r-Z*.195
        n=18
        d=vec(np.random.rand(n)*tau)
        size=np.random.uniform(.12,.51,(n,1))
        cluster(m,base+0*d,base+(d*.45+Z*.8)*size,size*.029,A([.32,.44,.112])*np.random.uniform(.46,1.36,(n,1)),6,bend=size*(Z*.24-d*.12))
def scene():
    R.seed(241); np.random.seed(301)
    m=Mesh();stone(m);bamboo(m);moss(m);plants(m)
    for x,y,r,a in [(-.88,-.59,.084,.32),(.88,.44,.092,1.7),(.61,-.85,.082,2.09),(-.529,.84,.073,-1.35),(-.975,.147,.072,-1),(.88,-.16,.055,-.3),(.42,.826,.051,.2)]:
        maple(m,A([x,y,.089]),r,a,pick([[.94,.235,.032],[.79,.084,.019],[.98,.486,.047]]),-.052,.097)
    print('Garden vertices',m.size,flush=True)
    return m.data()
if __name__=='__main__':
    from pathlib import Path
    Path('work').mkdir(exist_ok=True)
    np.savez('work/garden.npz',*scene())
