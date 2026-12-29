from model import *
def motes(world):
    m=Mesh();rng=np.random.default_rng(23456)
    count=4200 if world==0 else 2900
    p=rng.uniform([-66,-.1,-17],[46,35,17],(count,3)) if world==0 else rng.uniform([-35,0,-10],[21,10,10],(count,3))
    a=rng.uniform(0,100,(count,1))
    r=rng.uniform(.002,.025,(count,1,1))
    m.put(p[:,None]+np.zeros((1,4,3)),r,col('ffdf74')*rng.uniform(.3,2.4,(count,1,1)),40,np.arange(count)[:,None]*4+grid(1,1),[[-1,-1],[1,-1],[-1,1],[1,1]],a)
    if world==3:
        count=280
        angle=rng.uniform(-pi,pi,count)
        p=np.stack([.64*np.cos(angle),rng.uniform(3.89,4.04,count),.64*np.sin(angle)],1)
        r=rng.uniform(.004,.022,(count,1,1))
        m.put(p[:,None]+np.zeros((1,4,3)),r,col('ffca3e')*rng.uniform(.39,1.51,(count,1,1)),41,np.arange(count)[:,None]*4+grid(1,1),[[-1,-1],[1,-1],[-1,1],[1,1]],rng.uniform(0,100,(count,1)))
    return m
def city(m):
    rng=random.Random(8324);rr=rng.uniform
    m.box((0,-.5,0),(420,.5,100),'464254',12)
    for s in [-1,1]:
        m.box((0,.045,s*7.98),(180,.067,2.3),'ad9991')
        for j in range(6):
            for i in range(-14,15):
                if i%5==3:continue
                x=i*12+rr(-.6,.6);z=s*(15+16*j+rr(-.5,.5));h=rr(12,54)+j*4
                w=rr(4.45,5.88);b=rr(4.9,6.52)
                k=rr(0,1);c=rng.choice(['c68b6d','808d9a','af9891','5c7480','434658','ffeaca','cc9f71','83959e'])
                m.box((x,h/2,z),(w,h/2,b),c,10,k)
                m.box((x,h,z),(w+.18,.21,b+.18),'e0c29f',11)
                for a in range(rng.randint(1,4)):
                    m.box((x+rr(-2,2),h+.71,z+rr(-2,2)),(rr(.4,1.3),.73,rr(.6,1.47)),'706164',11)
                if rng.random()<.29:
                    m.box((x,h+2,z),(w*.69,2,b*.67),c,10,k)
                    m.box((x,h+4.8,z),(w*.39,.94,b*.31),c,10,k)
                    m.tube([(x,h+5,z),(x,h+12,z)],[.19,.03],'d4b299')
                if j==0:
                    for y in np.arange(3.6,h,5.37):
                        m.box((x,y,z),(w+.095,.089,b+.13),c,11)
                    for dx in np.arange(-w+.51,w,.99):
                        m.box((x+dx,1.8,z-s*(b+.05)),(.068,1.8,.1),'a08773')
                    m.box((x,3.12,z-s*b),(w*.94,.112,.92),rng.choice(['1c4850','c64131','f4bf45','314164']))
        for x in range(-72,133,12):
            z=6.1*s
            m.tube([(x,0,z),(x,3.9,z),(x,4.37,z-.18*s),(x,4.58,z-.62*s),(x,4.58,z-1.42*s)],[.099,.064,.058,.054,.041],'323045')
            m.box((x,4.53,z-s*1.52),(.22,.073,.49),'434353')
            m.box((x,4.45,z-s*1.52),(.18,.018,.4),V(3.,2.1,1.),26)
        for j in range(2):
            for i in range(-16,20):
                x=i*9.2+rr(-1.41,1.41);z=(j*2.7+1.58)*s;v=(6.4+j*2.4)*s
                c=rng.choice(['ffaf11','ed8322','b72a28','174266','e7e7ee','292e40'])
                if -110<x<122:vehicle(m,x,z,s,v,c)
    street(m)
def place(i):
    m=Mesh();w=Mesh()
    w.box((0,-100,0),(1,1,1),'333333')
    if i==0:city(m)
    else:garden(m,w,i)
    return [m,w,motes(i)]+([splash()] if i==2 else [])
def vehicle(m,x,z,s,v,c):
    # Successive rounded horizontal sections for body, cabin and roof.
    def hull(rings,color):
        q=np.linspace(0,2*pi,17)
        a=np.sign(np.cos(q))*np.abs(np.cos(q))**.36
        b=np.sign(np.sin(q))*np.abs(np.sin(q))**.36
        p=np.array([np.stack([x+s*(dx+a*l),a*0+y,z+b*w],-1) for y,l,w,dx in rings])
        norm=unit(np.cross(np.gradient(p,axis=0),np.gradient(p,axis=1)))*s
        m.put(p,norm,color,13,grid(len(rings)-1,len(q)-1),extra=v)
    hull([(.21,1.68,.75,0),(.32,1.83,.804,0),(.54,1.87,.84,0),(.71,1.81,.81,0),(.79,1.59,.773,-.08),(.815,.83,.718,-.14)],c)
    hull([(.79,1.34,.778,-.13),(1.17,.87,.658,-.186),(1.24,.733,.62,-.22)],'192e41')
    hull([(1.205,.821,.653,-.21),(1.269,.679,.612,-.21),(1.29,.002,.002,-.21)],c)
    for a in [-1,1]:
        for b in [-1,1]:
            m.ell((x+a*1.13,.305,z+b*.768),(.317,.317,.107),'11111e',13,6,12,extra=v)
            m.ell((x+a*1.13,.305,z+b*.861),(.202,.202,.025),'a1a0a6',13,5,8,extra=v)
            m.box((x+s*(-.16+a*.997),.97,z+b*.694),(.043,.176,.052),c,13,v)
        m.box((x-.19*s,1,z+a*.709),(.058,.21,.067),'262434',13,v)
        m.box((x+1.79*s,.592,z+a*.54),(.06,.067,.164),V(6.,4.5,2.3),13,v)
        m.box((x-1.79*s,.575,z+a*.54),(.06,.083,.18),V(2.,.013,.01),13,v)
        m.box((x+.7*s,.85,z+a*.85),(.108,.05,.106),c,13,v)
    m.box((x+1.867*s,.44,z),(.027,.067,.479),'181623',13,v)
    m.box((x-1.87*s,.46,z),(.021,.068,.197),'efe4c4',13,v)
    m.ell((x,.012,z),(2.17,.02,1.01),'171627',13,4,12,extra=v)
    if c in ('ffaf11','ed8322'):
        m.box((x,1.38,z),(.15,.096,.3),'ffc24d',13,v)
def street(m):
    rr=random.Random(52)
    for x in [-64,-6,35,96]:
        for j in range(12):
            m.box((x,.01,j*.94-5.1),(.93,.004,.3),'e7d8c1',11)
        m.tube([(x,.02,-6),(x,6,-6),(x,6.47,-5.7),(x,6.64,-5.25),(x,6.64,3.9)],[.126,.092,.091,.085,.077],'272637')
        for z in (-3.43,2.84):
            m.box((x,6.08,z),(.176,.571,.224),'e18b15')
            for j in range(3):
                m.ell((x-.18,6.438-j*.368,z),(.085,.147,.147),[V(.2,.01,.01),V(.25,.14,.02),V(.06,2.3,.83)][j],26,8)
    for s in [-1,1]:
        for j in range(-10,16):
            x=j*7+rr.random()*2;z=s*7.27
            m.tube([(x,0,z),(x,3,z),(x+.34,4.3,z)],[.188,.104,.054],'4c3631')
            for i in range(12):
                o=V(x+rr.uniform(-1.22,1.22),rr.uniform(3.37,5.41),z+rr.uniform(-.74,.74))
                c=col(rr.choice(['457344','b59534','739539','537237','9caf38']))
                m.tube([(x,2.01,z),o],[.08,.02],'463528',11,5)
                m.ell(o,(.79,.81,.68),c*.56,24,5,8)
                if -61<x<75:
                    leaves(m,o,c,rr)
    for s in [-1,1]:
        for i in range(-6,11):
            if i%5==3:continue
            x=i*12;z=s*11.4
            if i%3==0:
                m.box((x+3.7,8,s*7.71),(.72,3.97,.27),'883526',11)
                for j in range(6):
                    m.box((x+3.7,5.03+1.21*j,s*7.42),(.46,.14,.1),V(3.1,1.12,.43),26)
            for j in range(5):
                m.box((x+1.4*j-3,2.26,s*8.64),(.59,.34,.38),V(1.5,.79,.29),26)

def leaves(m,o,c,rr):
    r=np.random.default_rng(rr.randrange(998899));n=175
    u=unit(r.normal(size=(n,3)));p=o+u*r.uniform(.69,1.17,(n,1))
    N=unit(u*.44+r.normal(size=(n,3))*.47+[0,.62,0])
    t=unit(np.cross(N,r.normal(size=N.shape)))*r.uniform(.12,.27,(n,1))
    b=np.cross(N,t)*.58
    m.put(np.stack([p-t,p-b,p+b,p+t],1),N[:,None],c*r.uniform(.4,1.52,(n,1,1)),24,4*np.arange(n)[:,None]+grid(1,1),extra=.56)

def grass(m,world):
    rng=np.random.default_rng(world*3811)
    # Folded grass ribbons, laid out in clumps
    n={1:2800,2:2000,3:1850,4:2250}[world]
    g=5
    xx=rng.uniform(-28,33,(n,1));zz=rng.uniform(-18,16,(n,1))
    x=(xx+rng.normal(0,.23,(n,g))).flatten();z=(zz+rng.normal(0,.23,(n,g))).flatten()
    h=(rng.uniform(1.16,6.6,(n,1))*rng.uniform(.48,1.38,(n,g))).flatten()
    if world==1:
        # Curved flight corridor.
        d=np.abs(z-.79*np.sin((x+17)*.294))
        h=np.minimum(h,.63+.47*rng.random(n*g)+np.maximum(0.,d-1.83)**2*1.19)
    if world==4:h=np.minimum(h,1.06+np.maximum(0.,np.abs(z-1.84)-2.94)*1.88)
    if world==3:h=np.minimum(h,1.75+np.maximum(0.,np.abs(z-1.78)-3.45)*1.69)
    if world==2:
        d=np.abs(z)-np.where(z>0.,9.2,7.7)+.49*np.cos(x)
        h*=np.clip(d*.75,0.,1.)
    valid=h>.05
    h=h[valid,None,None];x=x[valid,None,None];z=z[valid,None,None]
    n=x.shape[0]
    t,u=np.meshgrid(np.linspace(0,1,7),[-1,0,1],indexing='ij')
    t=t.reshape(1,-1,1);u=u.reshape(1,-1,1)
    theta=rng.uniform(-pi,pi,(n,1,1));ang=theta+t*rng.uniform(-1.07,1.07,(n,1,1))
    curl=rng.uniform(.0,.54,(n,1,1))
    r=h*t*(.082+t*curl)
    w=h**.57*rng.uniform(.025,.09,(n,1,1))*np.power(1.001-t,.62)*(.93+.26*np.sin(t*pi))
    p=np.concatenate([x+np.cos(theta)*r+w*u*np.sin(ang),h*t*(1.-curl*t**3*.55)-.12+.34*w*abs(u),z+np.sin(theta)*r-w*u*np.cos(ang)],-1)
    norm=unit(np.stack([np.cos(ang)+.32*u*np.sin(ang),-.24-curl*t*1.82,np.sin(ang)-.32*u*np.cos(ang)],-1)[...,0,:])
    colors=np.array([col(c) for c in ['6db629','b2cd35','569931','469237','84bc24','4d9c5b','b7c52c','407535']])
    c=colors[rng.integers(0,len(colors),n),None]*rng.uniform(.44,1.18,(n,1,1))
    v=rng.uniform(.45,2.21,(n,1))
    m.put(p,norm,c,20,np.arange(n)[:,None]*21+grid(6,2),np.concatenate([u,t],-1),v)
    for i in rng.integers(0,n,560):
        a=rng.integers(2,6)*3+1
        if abs(p[i,a,2])<10:
            radius=rng.uniform(.019,.089)
            m.ell(p[i,a]+norm[i,a]*radius*.44,(radius,)*3,'bbeaff',25,5,8,extra=v[i,0])

def flower(m,o,r,c,orient,rr,hero=False):
    axis=orient[:,1];a=0 if hero else rr.uniform(.6,1.3)
    m.tube([o*[1,0,1]-[0,.4,0],o-axis*.64,o],[.056*r,.036*r,.07*r],'578428',21,9,extra=a)
    # Fluted double whorl, individual tip bends, a slight curl on each edge.
    rings=2 if hero or r>1.64 else 1
    for j in range(rings):
        petals=rr.randint(15,21) if hero else rr.randint(9,16)
        lat,lon=(21,14) if hero else (7,4)
        t,u=np.meshgrid(np.linspace(0,1,lat+1),np.linspace(-1,1,lon+1),indexing='ij')
        for l in range(petals):
            k=2*pi*(l+rr.uniform(-.12,.12)+j*.48)/petals;phi=rr.uniform(0,6)
            rad=rr.uniform(.86,1.1)-j*.14
            length=(.148+t*.828*rad-.022*t**6*np.cos(9*u))
            width=rr.uniform(.89,1.2)*(3.32/petals)*u*(np.sin(t*pi)**.44+.025)*(.565+.524*t)
            h=.054*np.sin(pi*t)+(.059*u*u+.011*np.sin(u*9.+phi))*np.sin(t*pi)+t*(rr.uniform(-.075,.097)+.082*j)+t*t*rr.uniform(-.149,.069)+.063*np.cos(phi+t*4.)*u*t
            p=np.stack((length,h,width),-1)@rot(0,k).T@orient.T*r+o
            norm=unit(np.cross(np.gradient(p,axis=1),np.gradient(p,axis=0)))
            m.put(p,norm,col(c)*rr.uniform(.78,1.14),22,grid(lat,lon),np.stack([u,t],-1),a)
            if hero and rr.random()<.51:
                pt=p[rr.randint(11,19),rr.randint(4,10)]
                rad=rr.uniform(.021,.089)
                m.ell(pt+[0,.66*rad,0],(rad,.82*rad,rad),'cff3ff',25,11)
    m.ell(o,(.282*r,.112*r,.282*r),'dd7307',23,14,R=orient,extra=a)
    count=1200 if hero else 47
    for i in range(count):
        ang=i*2.39996;d=sqrt(i/count)
        x,z=.285*r*d*cos(ang),.285*r*d*sin(ang)
        y=.111*r*sqrt(1.-d*d)
        pt=o+orient@V(x,y,z)
        color=rr.choice(['ffd531','ffae17','ffa40c','f08c0f','f6bc25'])
        if hero:
            b=pt+V(x*.047,.078+rr.random()*.047,z*.047)
            m.tube([pt,b],[.022,.017],'ff9910',23,5)
            m.ell(b,(.026,.037,.028),color,23,5,7)
        else:m.ell(pt,(.049*r,.036*r,.044*r),color,23,3,5,extra=a)

def garden(m,w,world):
    rr=random.Random(112+world);rn=rr.uniform
    grass(m,world)
    m.box((0,-.53 if world!=2 else -1.1,0),(70,.47,60),'355518' if world!=2 else '0b5258',11)
    if world==2:pond(m,w)
    if world==3:
        flower(m,V(.05,3.715,0),2.91,'ff8096',rot(0,.14,-.026),rr,True)
    colors=['fff9e9','ffc123','ff5434','ff91b1','ad77f5','ffdd38','fffaf2','f65787','ffb07a']
    for i in range(108):
        x=rn(-25,28);z=rr.choice([1,-1])*rn(4.2,16)
        if world==2 and abs(z)<8:continue
        if world in (4,3) and z>0 and z<7:continue
        o=V(x,rn(3.13,9.33),z)
        flower(m,o,rn(.69,1.84),rr.choice(colors),rot(rn(-.83,.83),rn(-3,3),rn(-.65,.65)),rr)
    # A few deliberately placed foreground blossoms along the bends.
    if world==1:
        for i,(x,y,z) in enumerate([(-14,4.69,3.7),(-9,3.72,-3.45),(-3,2.14,3.91),(2,3.67,-3.93),(6,3.94,3.42),(11,3.66,-3.54),(17,4.21,3.6)]):
            flower(m,V(x,y,z),1.65,colors[i],rot(.68*(-1)**i,.41,.3),rr)
    for i in range(188):
        a=rn(0,pi*2);o=V(42*cos(a),rn(-2,9),26*sin(a))
        size=rn(2.55,8.1)
        m.ell(o,(size,size*rn(.75,1.57),size*.76),rr.choice(['306640','86a643','627d2b','346f59','599244']),24,8,12,extra=0.)

def pond(m,w):
    rng=np.random.default_rng(94)
    # Dense grid near the impact, easing into broader ripples.
    def coords(n):
        a=np.linspace(-1,1,n+1)
        return a*(9+18*a*a)
    q,r=np.meshgrid(coords(420),coords(420))
    w.put(np.stack((q,q*0,r),-1),[0,1,0],'60c3de',30,grid(420,420))
    banks(m,rng)
def splash():
    w=Mesh();rng=np.random.default_rng(43)
    # Crown surface. Vertex shader animates its radius and height.
    h,a=np.meshgrid(np.linspace(0,1,29),np.linspace(0,pi*2,361))
    w.put(np.stack((a,a*0,h),-1),[0,1,0],'bcffff',31,grid(360,28),np.stack((a,h),-1))
    for i in range(470):
        angle=rng.uniform(0,2*pi)
        radius=rng.uniform(.013,.084)*(.37 if i>167 else 1.)
        d=rng.uniform(.23,.53); speed=rng.uniform(.93,3.97)
        center=V(d*cos(angle),0,d*sin(angle))
        t0=rng.uniform(0,.24)
        vy=rng.uniform(2.1,8.38)
        if i<48:
            angle=pi/32+(i%16)*pi/8
            d=.34
            center=V(d*cos(angle),0,d*sin(angle))
            speed=rng.uniform(1.98,2.39);vy=rng.uniform(7.26,9.01);t0=.046*(i//16)
        k=8 if i<168 else 4
        w.ell(center,(radius,radius*1.16,radius),'b1efff',32,k,k+2)
        b=w.arr[-1];b[:,3:6]=V(cos(angle)*speed,vy,sin(angle)*speed)
        b[:,10:13]=[t0,center[0],center[2]]
    w.ell((0,.07,0),(.316,.393,.316),'ccffff',33,28)
    return w
def banks(m,rng):
    # Lily pads and banks
    for i in range(80):
        x=rng.uniform(-21,24);z=rng.choice([-1,1])*rng.uniform(5.19,8.3)
        scale=rng.uniform(.42,1.62)
        m.ell((x,.071,z),(scale,.066,scale*.93),rng.choice(['6bbc31','225c32','86aa32','4c9a43']),21,6,26)
        if i%8==0:
            flower(m,V(x,.29,z),scale*.76,'fff2eb',rot(.17,.04,.19),random.Random(i))
    for s in (-1,1):
        for i in range(66):
            m.ell((rng.uniform(-19,25),-.31,s*rng.uniform(7.37,9.1)),rng.uniform(.63,1.64,3),rng.choice(['635c5b','696468','33363c','4e4141']),11,7,11)
