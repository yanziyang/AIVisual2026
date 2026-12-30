from mesh import *
from scipy.interpolate import PchipInterpolator
# z, half breadth, keel, shoulder, crown
loft=np.array([
[-2.72,.04,-.10,-.085,-.065],[-2.69,.65,-.16,-.08,-.01],[-2.59,.96,-.24,-.04,.05],[-2.39,1.08,-.33,.025,.12],[-1.76,1.165,-.39,.155,.24],[-1.46,1.14,-.38,.175,.26],[-.62,1.045,-.36,.09,.225],[.1,1.025,-.37,.075,.2],[.8,1.107,-.395,.158,.264],[1.5,1.203,-.414,.256,.352],[2.08,1.19,-.37,.29,.373],[2.4,1.083,-.29,.252,.315],[2.54,.86,-.21,.207,.245],[2.59,.42,-.125,.149,.188],[2.605,.02,.03,.13,.14]])
curve=PchipInterpolator(loft[:,0],loft[:,1:])
def hull(z,t):
    w,k,b,h=np.moveaxis(curve(z),-1,0)
    s=sp(np.sin(t),.67)
    return np.stack([w*sp(np.cos(t),.51),b+np.where(s>0,(h-b)*s,(b-k)*s),z],-1)
def canopy(z,t):
    f=np.clip((z+1.75)/4,0,1)
    b=.158+.13*f;h=.645*np.sin(f*pi)**1.25
    return np.stack([(.765+.15*np.sin(pi*f))*sp(np.cos(t),.8),b+h*sp(np.sin(t),.86),z],-1)
black=(.014,.021,.03);silver=(.57,.65,.74);brass=(.84,.43,.16);paint=(.051,.112,.175)
def vehicle():
    a=Mesh()
    for fn,lo,hi,t0,t1,col,mat in [(hull,-2.72,2.605,0,tau,paint,PAINT),(canopy,-1.75,2.25,0,pi,(.013,.025,.04),GLASS)]:
        z,t=np.meshgrid(np.linspace(lo,hi,155),np.linspace(t0,t1,105));a.surface(fn(z,t),col,mat)
    for s in [-1,1]:
        def side(fn,start,end,ang,rad,c,m=METAL,off=0):
            z=np.linspace(start,end,100);t=np.broadcast_to(ang(z) if callable(ang) else ang,z.shape)
            path=fn(z,t);path[:,0]=(path[:,0]+off)*s;a.tube(path,rad,c,m,10)
        side(canopy,-1.62,2.12,.04,.057,paint,PAINT)
        side(canopy,-1.55,2.15,.065,.012,silver,METAL,.052)
        side(canopy,-1.45,2.15,.74,.03,paint,PAINT)
        side(canopy,-1.4,2.15,.78,.008,brass)
        side(hull,-2.47,2.52,-.04,.028,black)
        side(hull,-2.44,2.5,.054,.012,silver)
        side(hull,-2.55,2.46,-.94,.049,black)
        side(hull,-2.49,2.41,-.83,.012,brass)
        side(hull,-1.5,1.7,lambda z:-.77+.65*((z+1.5)/3.2)**2,.024,paint,PAINT,.031)
        side(hull,-1.2,1.2,lambda z:-.7+.63*((z+1.5)/3.2)**2,.009,(.38,1.5,1.8),LAMP,.029)
        for i in range(6):
            z=.74+i*.115;t=np.linspace(.04,.84,32);p=canopy(z+t*.35,t);p[:,0]*=s
            a.tube(p,.026,paint,PAINT)
        for i in range(7):
            t=np.linspace(-.78,-.21,15);p=hull(.36+i*.09-t*.39,t);p[:,0]=(p[:,0]+.008)*s
            a.tube(p,.02,black)
        # shrouded vector drives
        for z in (-1.68,1.665):
            q=V(s*(1.153 if z<0 else 1.19),-.094,z)
            n=X*s
            a.lathe(q,n,[(-.19,.275),(-.1,.36),(-.025,.37),(.01,.36),(.026,.329),(.012,.325),(.015,0)],paint,PAINT,88)
            a.cyl(q+n*.024,n,.315,.025,black,METAL,80)
            for r,w,d,col,m in [(.337,.009,.022,silver,METAL),(.297,.022,.037,brass,METAL),(.278,.011,.04,ICE,DRIVE),(.254,.026,.042,STEEL,METAL),(.131,.012,.06,silver,METAL),(.097,.008,.064,ICE,DRIVE)]:
                a.ring(q+n*d,n,r,w,col,m,80)
            for i in range(24):
                R=rot(X,i*pi/12)
                a.box(q+n*.046+R@Y*.19,(.019,.123,.018),STEEL,15,R@rot(X,.45))
            a.egg(q+n*.048,(.037,.115,.115),paint,PAINT,N=24)
            a.cyl(q+n*.085,n,.028,.009,silver,METAL)
            p=V(.796*s,-.397,z)
            a.cyl(p,Y,.337,.081,black,METAL,48)
            for r,w,c,m in [(.32,.019,silver,METAL),(.267,.031,ICE,DRIVE),(.202,.045,STEEL,METAL),(.136,.018,ICE,DRIVE)]:
                a.ring(p-Y*.047,Y,r,w,c,m,48)
            a.cyl(p-Y*.048,Y,.078,.03,WHITE,DRIVE)
        # rear nacelles, axial blades, machined retaining bolts
        q=V(s*.655,-.096,2.53)
        a.lathe(q,Z,[(-.37,.249),(-.12,.239),(.06,.196),(.071,.181),(.042,.16),(.026,.158),(.026,0)],black,METAL,80)
        for r,w,d,c,m in [(.205,.011,.03,brass,METAL),(.187,.016,.074,silver,METAL),(.159,.006,.057,ICE,DRIVE),(.081,.014,.072,ICE,DRIVE),(.061,.014,.075,silver,METAL)]:
            a.ring(q+Z*d,Z,r,w,c,m,80)
        for j in range(28):
            R=rot(Z,tau*j/28);a.box(q+R@Y*.116+Z*.043,(.014,.086,.02),STEEL,16,R@rot(Z,.31)@rot(Y,.46))
            if j%2==0:a.cyl(q+R@Y*.187+Z*.085,Z,.004,.014,black,METAL,8)
        a.cyl(q+.07*Z,Z,.058,.021,paint,PAINT,48)
        a.cyl(q+.082*Z,Z,.027,.004,ICE,DRIVE)
    # wraparound light signature
    for front in [False,True]:
        u=np.linspace(-1,1,161);p=np.stack([u*1.125, (.205 if not front else -.03)+.068*u**4, (1 if not front else -1)*((2.645 if not front else 2.738)-.19*u**4-.44*u**14)],1)
        a.tube(p,.08,black,METAL,16)
        for r,dy,c,m in [(.026,.01,ICE if front else RED,LAMP if front else TAIL),(.008,-.035,ICE if front else RED,LAMP if front else TAIL),(.012,.065,silver,METAL)]:
            a.tube(p+V(0,dy,(-1 if front else 1)*.072),r,c,m,12)
    for i in range(13):
        z=.66+i*.12;t=np.linspace(.66,pi-.66,48)
        a.tube(canopy(z+t*0,t)+.024*Y,.043,paint,PAINT,10)
        a.tube(canopy(z+t*0,t)+.06*Y,.007,silver,METAL,8)
    a.box((0,-.017,2.563),(.94,.302,.055),black,METAL)
    for i in range(11):a.box((0,.087-i*.024,2.608),(.833,.011,.036),(.11,.15,.16),METAL)
    for i in range(-4,5):a.box((i*.129,-.32,2.24),(.022,.175,.63),black,METAL,rot(X,-.15))
    a.box((0,-.354,0),(1.46,.116,3.95),black,METAL)
    for i in range(18):a.box((0,-.423,-1.63+i*.19),(.79,.031,.065),STEEL,METAL)
    return a
