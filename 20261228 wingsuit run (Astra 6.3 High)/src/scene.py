import numpy as np
from scipy.ndimage import map_coordinates,gaussian_filter
from scipy.interpolate import CubicSpline as spline
from math import pi,sin,cos
v=np.array
def unit(a):return a/np.maximum(1.e-9,np.linalg.norm(a,axis=-1,keepdims=True))
def smooth(a,b,x):
    t=np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)
def curve(*pairs):return spline(*zip(*pairs),bc_type='natural')
X=curve((-1,-35),(0,-25),(1.7,-4),(2.65,.2),(4.15,-3),(5.65,3),(6.55,10),(7.7,14),(9,6),(10.3,0),(11.45,4),(13,22),(15,31),(16,26),(18,-5),(19,-14),(21,-12))
Y=curve((-1,14),(0,0),(1.8,-28),(3,-50),(4.4,-70),(6,-88),(7.7,-107),(9.4,-138),(10.6,-157),(11.6,-174),(13.7,-223),(15,-241),(16.7,-254),(20,-301),(21,-317))
def pos(t):return v([X(t),Y(t),44*t])
def grid(p,extra=None):
    a,b=p.shape[:2]
    i=np.arange(a*b,dtype='i').reshape(a,b)[:-1,:-1].reshape(-1,1)
    ind=(i+v([0,b,1,1,b,b+1],dtype='i')).ravel()
    if extra is not None:p=np.concatenate((p,extra),axis=-1)
    return p.astype('f').reshape(a*b,-1),ind
def rockworld():
    rng=np.random.default_rng(762)
    def noise(s,t,scale,order=1):
        return map_coordinates(rng.standard_normal((256,256)),[s/scale,t/scale],order=order,mode='grid-wrap')
    def cliff(a,b,r):
        c=np.zeros_like(a)
        for j in range(7):
            f=r*.48**j
            n=noise(a+.17*b,b*.54+.06*a,f)
            c+=f*(abs(n+.14)*.28+n*.18+noise(a*.65,b*1.45-.2*a,f)*.11)
        return c
    for side in (-1,1):
        # two monolithic walls split by a narrow rift
        z,h=np.meshgrid(np.linspace(-44,312,860),np.linspace(-100,92,310))
        t=z/44
        w=2.55+np.maximum(0,2.46-t)**1.55*13+np.maximum(0,t-5.26)**1.65*32
        w+=np.maximum(0,1.98-t)**2.4*102+np.maximum(0,h-13.)**1.45*.24*smooth(2.9,1.7,t)
        w+=1.5*np.sin(2.6*t+.7)**2
        w+=smooth(-2,2,h)*.3+.0055*h*h
        w+=np.maximum(0,1.98-t)**1.4*2
        # lip, undercuts, split rock strata
        w+=smooth(2.32,1.97,t)*(1.3+side*1.5)
        w+=side*(h*.25*np.sin(t*1.3)+.75*np.sin(4*t))
        relief=cliff(z,h-.28*z,7)
        w+=relief*(.48+.9*smooth(4,22,w))
        w=np.maximum(w,1.54+.08*relief)
        x=X(np.clip(t,0,6.7))+side*w
        y=Y(t)+h
        z=z+relief*.24
        yield grid(np.stack([x,y,z],axis=2))
    z,u=np.meshgrid(np.linspace(-35,310,980),np.linspace(-49,49,200))
    t=z/44
    y=Y(t)-6.7-15*smooth(2.7,1,t)-95*smooth(5.28,6.8,t)+cliff(u,z,5)+abs(u)*.34+1.7*np.sin(5*t)
    yield grid(np.stack([X(t)+u,y,z],axis=2))
    def stack(cx,cz,r,top,base,phase,skew,detail=1):
        theta,h=np.meshgrid(np.linspace(0,2*pi,int(336*detail)),np.linspace(-.03,1,int(440*detail)))
        y=base+(top-base)*h
        a=np.cos(theta);b=np.sin(theta)
        px=a*r; pz=b*r
        d=cliff(px+phase+y*.11,pz-y*.54,5)*.67
        d+=cliff(pz-y*.07,px+y*.25,2.5)*.48
        profile=1+.055*np.sin(7*theta+phase)+.08*np.cos(theta*4-1.4)+.06*np.sin(theta*12+.13*h+phase)
        R=(r*(.81+.65*(1-h)**1.8+.28*(1-smooth(.28,.53,h))-.25*smooth(.77,.94,h)+.055*np.sin(16*h+phase))*profile+d)*np.maximum(0,1-smooth(.88,1,h)**2)**.45
        x=cx+R*a+skew*(h-.56)+r*.07*np.sin(8*h+phase)
        z=cz+R*b*(1.02+.15*cos(phase))+r*.1*np.sin(h*11+phase)
        y=y+(d*1.12+px*.18+np.sin(3*theta+phase)*1.5)*(1-smooth(.91,1,h))
        return grid(np.stack([x,y,z],axis=2))
    yield stack(-20,453,15,-87,-266,1.6,-7)
    yield stack(22,458,16.7,-96,-262,4,9)
    for args in [(-36,457,12,-111,-263,7,-3),(39,470,12,-121,-252,3,7),(-105,394,47,-75,-250,4,8),(117,410,49,-90,-256,8,-6),(-72,525,31,-154,-270,2,7),(87,548,34,-143,-267,6,-3),(-188,611,55,-122,-292,9,4),(175,689,73,-113,-299,6,7)]:
        yield stack(*args,detail=.43)
    # ledges along the final drop
    for args in [(-85,689,48,-203,-399,3,-10),(150,728,46,-227,-420,4,10),(-89,834,39,-259,-433,5,-8),(125,858,38,-283,-420,3,4)]:
        yield stack(*args,detail=.66)

def suit():
    # anatomical lofts, inflatable arm wings and tail, separate gear panels
    parts=[]
    def add(x,y,z,mat,uv=None):
        p=np.stack(np.broadcast_arrays(x,y,z),axis=-1)
        n=unit(np.cross(np.gradient(p,axis=0),np.gradient(p,axis=1)))
        if uv is None:uv=(p[:,:,0],p[:,:,2])
        extra=np.concatenate((n,np.stack(np.broadcast_arrays(mat,*uv),axis=-1)),axis=2)
        parts.append(grid(p,extra))
    def loft(rows,mat,k=2,segments=48):
        rows=v(rows)
        f=curve(*enumerate(rows))
        th,t=np.meshgrid(np.linspace(0,2*pi,segments),np.linspace(0,len(rows)-1,len(rows)*5))
        z,x,y,a,b=np.moveaxis(f(t),2,0)
        def cs(c):return np.sign(c)*abs(c)**(2/k)
        add(x+a*cs(np.cos(th)),y+b*cs(np.sin(th)),z,mat,(th,t))
    def ball(c,r,m,k=2):
        u,w=np.meshgrid(np.linspace(0,2*pi,56),np.linspace(-pi/2,pi/2,28))
        def cs(a):return np.sign(a)*abs(a)**(2/k)
        add(c[0]+r[0]*cs(np.cos(u)*np.cos(w)),c[1]+r[1]*cs(np.sin(w)),c[2]+r[2]*cs(np.sin(u)*np.cos(w)),m,(u,w))
    def line(points,r,m):
        a=curve(*enumerate(points))(np.linspace(0,len(points)-1,len(points)*4))
        n=unit(np.gradient(a,axis=0))
        u=unit(np.cross(n,[0,1,0]))
        w=np.cross(n,u)
        ang=np.linspace(0,2*pi,10)[None,:,None]
        add(*np.moveaxis(a[:,None,:]+r*(u[:,None,:]*np.cos(ang)+w[:,None,:]*np.sin(ang)),2,0),m)
    loft([(-.27,0,-.01,.08,.066),(-.17,0,-.005,.177,.115),(.12,0,.002,.154,.12),(.38,0,0,.226,.136),(.49,0,0,.19,.112),(.55,0,0,.08,.08)],1,2.5)
    ball((0,.045,.575),(.107,.103,.16),1)
    ball((0,.097,.698),(.143,.154,.164),4)
    ball((0,.069,.764),(.144,.121,.121),5)
    for s in [-1,1]:
        ball((s*.139,.055,.711),(.012,.035,.035),1)
        ball((s*.148,.055,.711),(.005,.014,.014),3)
        loft([(-1.134,s*.365,-.002,.028,.04),(-1.05,s*.35,.005,.075,.069),(-.87,s*.32,.005,.086,.078),(-.61,s*.238,-.022,.096,.096),(-.42,s*.189,-.016,.107,.105),(-.17,s*.107,.002,.111,.105),(.01,s*.08,0,.075,.067)],2)
        ball((s*.356,.009,-1.078),(.073,.086,.108),1,3)
        ball((s*.36,.005,-1.159),(.064,.075,.032),6,3)
        for j in range(5):
            ball((s*.36,.005+.025*(j-2),-1.191),(.048,.006,.006),1,3)
        # swept arms
        t,q=np.meshgrid(np.linspace(0,1,84),np.linspace(0,2*pi,38))
        r=.09-.04*t+.008*np.sin(t*11)
        add(s*(.16+.714*t),-.035*t+r*np.sin(q),.405-.355*t**1.24+r*np.cos(q),2,(q,t))
        ball((s*.877,-.035,.043),(.09,.056,.060),1,2.4)
        for j in range(4):ball((s*(.938-.009*j),-.045,.076-.021*j),(.042,.037,.014),1)
        # arm wing
        u,t=np.meshgrid(np.linspace(0,1,168),np.linspace(0,1,88))
        x=.143+.73*u
        lead=.41-.349*u**1.24
        tail=-.655+.815*u-.18*u**.5
        z=lead+(tail-lead)*t
        y=.064-.093*u-.02*t+.045*np.sin(pi*t)-.010*(1-abs(np.sin(9*pi*u)))**3
        add(s*x,y,z,7,(u,t))
        underside=-.056-.008*u-.014*np.sin(pi*t)
        add(s*x,underside,z,7,(u,t))
        for j in [-1,0]:
            add(s*x[j][None,:]+np.zeros((2,1)),np.vstack([y[j],underside[j]]),np.vstack([z[j],z[j]]),1)
        add(np.vstack([s*x[:,-1]]*2),np.vstack([y[:,-1],underside[:,-1]]),np.vstack([z[:,-1]]*2),1)
        line(list(zip(s*x[-1,::12],y[-1,::12],z[-1,::12])),.007,1)
        line([(s*.13,.10,-.14),(s*.17,.09,-.4),(s*.226,.077,-.6),(s*.31,.083,-.88),(s*.35,.072,-1.033)],.006,1)
    u,t=np.meshgrid(np.linspace(-1,1,160),np.linspace(0,1,96))
    z=-.196-.891*t+.026*(1-u*u)*t
    x=(.113+.267*t)*u
    add(x,.047+.015*np.sin(t*pi)-.016*t-.011*(1-abs(np.sin(6*pi*u)))**3,z,8,(u,t))
    add(x,-.04+0*u,z,8,(u,t))
    add(np.vstack([x[-1]]*2),np.vstack([.032+0*x[-1],-.04+0*x[-1]]),np.vstack([z[-1]]*2),1)
    line([(-.35,.032,-1.082),(0,.032,-1.06),(.35,.032,-1.082)],.011,1)
    # parachute pack
    loft([(-.232,0,.096,.10,.029),(-.196,0,.135,.159,.073),(-.06,0,.15,.164,.085),(.21,0,.158,.162,.077),(.38,0,.147,.149,.067),(.445,0,.11,.122,.04)],3,4)
    ball((0,.224,.067),(.132,.023,.209),1,3)
    for s in [-1,1]:
        line([(s*.11,.187,-.201),(s*.145,.212,-.09),(s*.145,.216,.22),(s*.124,.198,.36),(s*.09,.169,.408)],.005,2)
        line([(0,.248,-.04),(s*.081,.246,.061),(s*.131,.219,.23)],.005,3)
        line([(s*.145,.12,-.14),(s*.196,.05,-.091),(s*.19,.027,.15),(s*.227,.076,.34),(s*.156,.124,.455),(s*.109,.1,.486)],.023,1)
        ball((s*.193,.08,.403),(.03,.029,.048),3,3)
    ball((0,.249,.115),(.018,.004,.018),6)
    return parts
def merge(items):
    vs=[];ix=[];l=0
    for p,i in items:
        vs.append(p);ix.append(i+l);l+=len(p)
    return np.vstack(vs),np.concatenate(ix)
if __name__=='__main__':
    for name,data in [('pilot',suit()),('world',rockworld())]:
        p,i=merge(data);print(name,p.shape,i.shape)
        np.savez(name+'.npz',p=p,i=i)

