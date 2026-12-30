from mesh import *
from functools import lru_cache
coal=(.026,.045,.064); zinc=(.19,.24,.28); pale=(.51,.56,.63)
def hall():
    a=Mesh()
    for j in range(-9,13):
        z=3.5*j
        a.box((0,6.6,z),(24,.41,3.5),zinc)
        a.box((0,6.18,z),(24,.67,.44),coal)
        for s in [-1,1]:
            for x in (1.9,4.5,8.8):
                a.box((s*x,6.13,z+1.67),(.31,.34,2.9),WHITE if x<5 else WARM,LAMP)
            a.beam((s*7,6,z),(s*10,3,z),.59,zinc)
            a.box((s*10.6,2.9,z),(1.5,6,1.3),D)
            for k in (-.33,.33):
                a.box((s*9.82,2.4,z+k),(.11,3.8,.1),ICE if j%3 else WARM,LAMP)
            a.box((s*11,3,z),(1,6,3.5),zinc,WINDOW)
            for k in range(4):a.box((s*(10+k*.33),5.75,z),(.31,.28,3.51),GOLD if k==2 else D)
            a.box((s*6,.07,z),(.23,.13,3.5),zinc)
            a.box((s*6,.15,z),(.08,.03,2.92),WARM,LAMP)
    for z in (-32,45):a.box((0,3,z),(28,9,.8),D,WINDOW)
    return a
def tower(a,r,x,z,w,h,d,y0=-92,detail=False):
    tint=np.array(r.choice([D,STEEL,zinc,coal]))*r.uniform(.5,1.4)
    a.box((x,(h+y0)*.5,z),(w,h-y0,d),tint,WINDOW)
    s=1 if x>0 else -1; fx=x-s*w/2
    glow=r.choice([ICE,WARM,RED,(.22,2.4,4)])
    if detail:
        for i in range(5):
            a.box((fx,(h+y0)/2,z+d*(i/4-.5)),(1.6,h-y0,1.15),tint)
        for y in range(int(y0),int(h),8):
            a.box((fx,y,z),(3.7,.75,d+.25),coal)
            a.box((fx-s*1.8,y+.24,z),(.21,.1,d),zinc)
            for j in range(3):
                p=z+d*(j-1)*.29
                a.box((fx-s*1.32,y-.38,p),(.24,.13,3.5),r.choice([WARM,ICE,WHITE]) if r.random()<.53 else zinc,LAMP)
                a.box((fx-s*.54,y+2,p),(1.49,2.25,1.93),zinc)
            if -30<y<42:
                for j in range(2):a.box((fx-1.8*s,y+1+j*.36,z),(.08,.094,d),zinc)
                for k in range(9):a.box((fx-1.8*s,y+.85,z+d*(k/8-.5)),(.09,1.52,.081),zinc)
        for k in range(5):
            a.box((fx-s*.79,(h+y0)/2,z+d*.39-k*.57),(.5,h-y0,.41),GOLD if k==1 else zinc)
    else:
        for k in (-.48,.48):
            a.box((x+w*k,(h+y0)/2,z),(w*.09,h-y0,d*1.02),tint)
        a.box((x,h-3,z),(w*1.02,.5,d*1.02),glow,LAMP)
    a.box((x,h+2,z),(w*.66,5,d*.72),coal)
    a.box((x,h+8,z),(.48,15,.48),STEEL)
    a.box((x,h+15.7,z),(.53,.71,.53),RED,BEACON)
def span(a,z,h,w,l=4):
    a.box((0,h,z),(w,1.3,l),zinc)
    for s in (-1,1):
        a.box((0,h-.63,z+s*l*.49),(w,.12,.17),WARM,LAMP)
        a.box((0,h+2.25,z+s*l*.48),(w,.13,.17),zinc)
        for j in range(-4,4):
            x=w*j/8
            a.beam((x,h+.56,z+s*l*.47),(x+w/8,h+2.3,z+s*l*.47),.13,STEEL)
        a.beam((s*w*.51,h-7,z),(s*w*.25,h-.5,z),.73,D)
    a.box((0,h+1.52,z),(w,1.71,l*.94),D,WINDOW)
def board(a,x,y,z,i,ht=13):
    w=ht*.25
    a.box((x,y,z),(w+.33,ht+.34,.45),coal)
    a.quad((x,y,z+.235),X*w,Y*ht,(1,1,1),SIGN+i/32)
    a.quad((x,y,z-.235),-X*w,Y*ht,(1,1,1),SIGN+i/32)
    for s in (-1,1):
        a.box((x+s*w*.506,y,z),(.036,ht,.49),WARM if i%2 else ICE,LAMP)
        a.box((x+np.sign(x)*3,y+s*ht*.425,z),(6,.33,.33),zinc)
def alley(plaza=False):
    r=random.Random(108 if plaza else 476);a=Mesh()
    for j in range(-9,7):
        z=j*26
        for s in [-1,1]:
            w=24;edge=(35 if plaza else 13)+r.uniform(.3,3.5)
            tower(a,r,s*(edge+w/2),z,w,r.randint(56,155),25.9,-54,True)
            for l in range(2):
                if plaza and s==1 and abs(j)<2:continue
                board(a,s*(edge-4-l*1.85),r.uniform(-3,7)+(-16 if l else 3),z+9-l*14,r.randrange(24),r.uniform(9,20))
            for k in range(3):
                a.box((s*(edge-2),-8+k*.61,z),(.54,.54,26),GOLD if k==1 else zinc)
        if j%2==0:
            span(a,z,17+(j%3)*5,82 if plaza else 34)
            if not plaza:span(a,z+15,-14,36,6)
            for k in range(6):
                u=np.linspace(-1,1,26);w=40 if plaza else 16
                a.tube(np.stack([w*u,11+r.uniform(3,6)*u*u+k*.24,z+u*4+k*.41],1),.056,coal)
    return a
def mascot():
    # Lumen, a moon rabbit with headphones
    a=Mesh();iv=(1.85,1.36,.85);pink=(2.3,.26,.26);blue=(.014,.047,.085);gold=(2,.69,.125)
    def e(x,y,z,w,h,d,c,R=None):a.egg((x,y,z),(w,h,d),c,HOLO,R,N=76)
    e(0,-3,0,3.6,3.85,3,blue);e(0,-3.3,1.1,2.62,2.6,2.24,iv)
    for s in [-1,1]:
        R=rot(Z,-s*.254)
        e(s*2.32,6,0,1.37,4.45,1.14,iv,R);e(s*2.32,6,.49,1,3.9,.78,pink,R)
    e(0,1,0,5.05,4.26,4.35,iv)
    for s in (-1,1):
        e(1.8*s,1.31,4.04,.575,.895,.38,blue)
        e(1.8*s-.133,1.67,4.392,.173,.197,.092,(4,4,4))
        e(2.84*s,.05,3.49,.67,.295,.25,pink)
        e(4.9*s,1,.03,.97,1.995,1.86,blue)
        e(5.29*s,1,.03,.86,1.51,1.51,gold)
        a.ring((s*5.91,1,.03),X,1,.115,ICE,HOLO)
        e(2.09*s,-5.62,1.4,1.67,1.07,1.55,iv)
        p=np.linspace(0,1,28);a.tube(np.stack([p*s*.84,-.35-1.1*p*(1-p),4.214-p*.154],1),.079,blue,HOLO)
    e(0,.04,4.32,.37,.221,.21,pink)
    e(-3.6,-3.6,2.3,1.22,1.7,1.3,iv,rot(Z,-.36))
    e(4.49,-1.42,3.65,1.28,1.72,1.09,iv,rot(Z,-.44))
    e(4.52,-1.54,4.59,.72,.66,.27,pink)
    for i in range(3):e(4.81+(i-1)*.49,-.68+(1-i)*.209,4.48,.18,.23,.22,pink)
    a.ring((0,1,-3),Z,10.79,.096,gold,HOLO,144)
    for i in range(24):
        a.ring((0,1,-3),Z,11.08,.14,iv,HOLO,10,(tau*i/24,tau*(i+.73)/24))
    return a
def plinth():
    a=Mesh()
    a.cyl((0,-17,0),Y,9.85,20,D,WINDOW,72)
    for r,y in [(10,-7),(9,-6.7),(8,-6.5)]:
        a.ring((0,y,0),Y,r,.62,zinc,PLATE,96,depth=.54)
        a.ring((0,y+.29,0),Y,r,.16,ICE,LAMP,96)
    return a
def viaduct():
    a=alley()
    for s in (-1,1):
        x=s*6.5
        for i in range(-27,16):
            z=8*i
            a.box((x,.27,z),(.39,.54,8),D)
            a.box((x,.585,z),(.42,.092,7.92),STEEL)
            a.box((x-s*.211,.39,z),(.042,.072,6.91),WARM if i%5 else RED,LAMP)
            for k in (0,1):a.box((x,.84+k*.24,z),(.072,.07,8),zinc)
            for k in (-3,-1,1,3):a.box((x,.81,z+k),(.12,.78,.13),zinc)
            if i%3==0:
                a.beam((x,0,z),(x+s,5,z),.21,D)
                a.beam((x+s,5,z),(x-s*1.43,5.7,z),.175,STEEL)
                a.beam((x+s*.62,4.99,z),(x-s*1.43,5.57,z),.125,WHITE,LAMP)
    return a
def shuttle():
    a=Mesh()
    a.egg((0,0,0),(1.17,.56,2.56),D,PLATE,N=16,pow=.57)
    a.egg((0,.37,0),(.91,.46,1.8),coal,WINDOW,N=14,pow=.7)
    for s in (-1,1):
        a.box((s*.65,0,-2.46),(.59,.161,.18),ICE,LAMP)
        a.box((s*.7,-.04,2.46),(.74,.162,.17),RED,LAMP)
        a.box((s*1.16,-.13,0),(.13,.07,2.9),WARM,LAMP)
        for z in (-1.5,1.5):
            a.cyl((s*.91,-.46,z),Y,.31,.13,D,PLATE,10)
            a.cyl((s*.91,-.54,z),Y,.24,.08,ICE,LAMP,10)
    return a
def reactor(a,x,z,y,r=12):
    # liquid salt cooling stacks
    p=V(x,y,z)
    a.lathe(p,Y,[(-96,r*1.1),(-31,r),(-23,r*.91),(-7,r*.77),(-3,r*.84),(0,r),(.4,r),(.4,r*.81),(-3,r*.72),(-3,0)],zinc,PLATE,64)
    for i in range(18):
        t=tau*i/18;v=V(cos(t),0,sin(t));R=rot(Y,-t)
        a.beam(p+v*r*1.06-Y*33,p+v*r*.86-Y*4,.64,D,PLATE,1.73)
        if i%3==1:a.beam(p+v*r*1.10-Y*32,p+v*r*.93-Y*6,.18,RED,LAMP)
        a.box(p+v*r+Y*.15,(1.1,1.74,2.14),D,PLATE,R)
        a.box(p+v*r+Y*1.12,(.47,.18,1.52),WARM,LAMP,R)
    for i,rad in [(-29,1.13),(-21,1.05),(-10,.963),(-4,.936),(-1,1.06)]:
        a.ring(p+Y*i,Y,r*rad,1.5,D,PLATE,64,depth=1.38)
        a.ring(p+Y*(i+.15),Y,r*rad+.75,.17,WARM if i!=-1 else ICE,LAMP,64)
    a.cyl(p-Y*.7,Y,r*.76,.3,(2,7,10),LAMP,64)
def works():
    a=Mesh();r=random.Random(295)
    for s in (-1,1):
        for j in range(-6,5):
            z=42*j
            tower(a,r,s*r.uniform(67,80),z,35,r.randint(53,183),34,-120,True)
            reactor(a,23*s,z,10+(j%3)*6,11)
            for l in range(3):
                x=s*(38+l*4)
                a.cyl((x,-3,z-10),Y,1.5,98,zinc,PLATE,16)
                a.cyl((x,45,z-10),Y,1.61,.72,RED,LAMP,16)
            for h in (-24,-21,-18):
                a.cyl((s*19,h,z),Z,1.24,42,zinc,PLATE,12)
            if j%2==0:span(a,z+23,-15,102,6)
    for j in range(-5,5):
        z=j*47
        span(a,z+10,42,118,5)
        for k in range(4):
            u=np.linspace(-1,1,35)
            a.tube(np.stack([u*61,37+u*u*12+k*.51,10+z+2*u+k*.2],1),.15,D)
    return a
def harbor():
    a=Mesh();r=random.Random(725)
    for s in (-1,1):
        for j in range(-8,7):
            z=43*j
            tower(a,r,s*r.uniform(106,145),z,42,r.randint(65,195),40,-3)
            tower(a,r,s*r.uniform(68,79),z,31,r.randint(27,91),36,0,True)
            a.box((s*57,2,z),(31,5,43),D)
            a.box((s*41.5,3.6,z),(.32,.16,42),WARM,LAMP)
            for k in range(4):
                a.box((s*44,5.52,z+k*5-9),(4.5,2.52,4.3),r.choice([GOLD,STEEL,D]))
            if j%2:
                # shipyard cranes
                a.box((s*45,21,z),(2.5,38,3.2),GOLD)
                a.box((s*39,31,z),(37,1.5,2.35),GOLD)
                a.box((s*27,30,z),(5,.42,2.18),WHITE,LAMP)
                a.beam((s*22,31,z),(s*45,40,z),.31,STEEL)
                a.box((s*23,23,z),(.09,15,.09),zinc)
                a.box((s*23,16,z),(1.43,.74,1.),GOLD)
                a.box((s*45,40.55,z),(.4,.5,.4),RED,BEACON)
        # passenger liner, sloping armored bow
    a.box((0,23,-54),(56,11,138),D)
    for k in range(4):
        a.box((0,30+4*k,-54),(54-3*k,3.7,129-5*k),zinc,WINDOW)
        a.box((0,28.3+4*k,-54),(55-3*k,.24,130-5*k),WARM,LAMP)
    for s in (-1,1):
        for i in range(8):
            z=4-i*16.5
            p=V(s*21,16,z)
            a.cyl(p,Y,6.64,4,zinc,PLATE,48)
            a.ring(p-Y*1.84,Y,6.23,.58,ICE,LAMP,64)
            a.ring(p-Y*2.1,Y,4.88,.68,WHITE,LAMP,64)
            a.cyl(p-Y*2.06,Y,3.39,.81,coal,PLATE,40)
            a.cyl(p-Y*2.48,Y,1.52,.14,ICE,LAMP,40)
            for k in range(9):
                a.box((s*(1.5+k*1.46),17.12,z),(.82,.85,15.5),zinc)
            a.box((s*29,21,z),(2,7,16.3),zinc,WINDOW)
            a.box((s*29.3,17.72,z),(1.8,.23,16.32),WARM,LAMP)
            a.box((s*11,16.55,z),(.265,.31,13.7),WARM,LAMP)
    for j in (-3,-1,1,3):
        z=j*62;span(a,z,58,176,9)
        for s in (-1,1):
            a.box((s*36,43,z),(3.6,87,4.2),zinc)
            a.beam((s*36,85,z),(0,58,z),.34,STEEL)
            a.beam((s*36,85,z),(s*64,58,z),.34,STEEL)
            a.box((s*36,86.6,z),(2,.3,3),RED,BEACON)
    for i in range(-4,5):tower(a,r,i*38,-403,37,r.randint(90,220),32,-1)
    return a
def tube(a,start,num,r,step):
    a.lathe((0,0,start),Z,[(-step*num,r+1.5),(0,r+1.5)],zinc,PLATE,64)
    for j in range(num):
        z=start-step*j
        p=V(0,0,z)
        a.ring(p,Z,r,.9,D,PLATE,64,depth=1.4)
        a.ring(p+Z*.73,Z,r-.15,.21,WARM if j%5 else ICE,LAMP,64)
        a.ring(p-Z*1.24,Z,r+.61,.7,STEEL,PLATE,64,depth=.4)
        for k in range(16):
            t=tau*k/16+.081*j;R=rot(Z,t)
            a.box(p+R@Y*r,(r*.18,1.57,1.9),zinc,PLATE,R)
            a.box(p+R@Y*(r-.82),(r*.11,.18,1.35),ICE if k%4==0 else GOLD,LAMP if k%2==0 else PLATE,R)
            if k%2==1:
                a.box(p+R@Y*(r+.83)-Z*step*.5,(r*.075,.28,step*.62),WARM if (k+j)%4 else ICE,LAMP,R)
    for i in range(16):
        t=tau*i/16
        a.cyl((r*cos(t),r*sin(t),start-num*step*.5),Z,.215,num*step,zinc,PLATE,8)
def tunnel():
    a=Mesh()
    tube(a,76,38,11.3,8.)
    return a
def citadel(a,r,x,z,radius,h,detail):
    p=V(x,0,z);rad=radius
    n=40 if detail else 18
    taper=r.uniform(.37,.77)
    cur=r.choice([(.061,.091,.127),(.12,.16,.187),(.083,.09,.127),(.077,.138,.155)])
    t=np.linspace(0,1,11);d=rad*(1.-(1.-taper)*t**3.35)
    heights=-199+(h+199)*t
    a.lathe(p,Y,list(zip(heights,d)),cur,SKIN,n,smooth=True)
    a.cyl(p+h*Y,Y,d[-1],2.46,STEEL,PLATE,n)
    a.ring(p+Y*(h+1.22),Y,d[-1],.5,WARM,LAMP,n)
    a.cyl(p+(h+3)*Y,Y,d[-1]*.71,4.32,D,WINDOW,n)
    a.cyl(p+Y*(h+11),Y,.52,17,D,PLATE,8)
    a.cyl(p+Y*(h+19.9),Y,.44,1.25,RED,BEACON,8)
    for j in range(0,10,2):
        if heights[j]<-105:continue
        a.ring(p+Y*heights[j],Y,d[j],1.27,STEEL,PLATE,n,depth=2.02)
        a.ring(p+Y*(heights[j]+.12),Y,d[j]+.64,.18,WARM,LAMP,n)
    if not detail:return
    for i in range(8):
        phase=.25*i*pi+.07
        path=np.stack([x+d*np.cos(phase+t*.46),heights,z+d*np.sin(phase+t*.46)],1)
        a.tube(path,rad*.038,zinc,PLATE,6)
        a.tube(path+V(cos(phase),0,sin(phase))*rad*.0385,.106,WARM,LAMP,4)
    if r.random()<.58:
        for j in range(1,5):
            hh=h-22*j;rr=rad*(.91+.12*j)
            if hh< -55:break
            a.lathe(p+Y*hh,Y,[(-6,rr*.66),(-1,rr),(.18,rr),(.18,rr*.62)],zinc,PLATE,40)
            a.ring(p+Y*hh,Y,rr,.35,WARM,LAMP,40)
            a.ring(p+Y*(hh+1.6),Y,rr*.93,.31,D,WINDOW,40,depth=3)
            a.ring(p+Y*(hh+3.25),Y,rr*.97,.74,STEEL,PLATE,40)
def wheel(a,p,n,r,detail=1):
    A=axes(n);w=r*.092
    a.ring(p,n,r,w,D,PLATE,112,depth=w*1.56)
    for j in (-1,1):
        a.ring(p+n*j*w*.544,n,r,w*1.32,zinc,PLATE,112,depth=w*.282)
        a.ring(p+n*j*w*.697,n,r-w*.4,w*.024,WARM,LAMP,112)
        a.ring(p+n*j*w*.697,n,r+w*.33,w*.015,WHITE,LAMP,112)
    a.ring(p,n,r-.51*w,w*.039,STEEL,WINDOW,112,depth=w*.93)
    a.ring(p,n,r+.51*w,w*.039,STEEL,WINDOW,112,depth=w*.93)
    for i in range(120):
        t=tau*i/120
        R=A@rot(Z,t);v=R@Y
        a.box(p+v*r,(w*.195,w*1.22,w*1.51),D,PLATE,R)
        if i%3==0:
            a.box(p+v*(r-w*.75),(w*.11,w*.415,w*1.23),zinc,PLATE,R)
            a.box(p+v*(r-w*.98),(w*.117,w*.06,w*.96),WARM,LAMP,R)
            a.box(p+v*(r+.69*w),(w*.39,w*.43,w*1.63),D,WINDOW,R)
        if detail:
            for j in (-1,1):
                a.box(p+v*r+j*n*w*.79,(w*.26,w*.55,w*.19),zinc,PLATE,R)
                a.box(p+v*r+j*n*w*.89,(w*.171,w*.036,w*.036),ICE if i%5==0 else WARM,LAMP,R)
def high():
    a=Mesh();r=random.Random(132)
    for j in range(-16,7):
        z=j*81
        for s in (-1,1):
            rr=r.uniform(13,25)
            if z>-778:
                xx=s*(38+rr+r.uniform(0,21))
                if j%3==0 or (j%2==0 and s>0):sail(a,xx,z,rr*1.33,r.uniform(60,175))
                else:citadel(a,r,xx,z+r.uniform(-13,13),rr,r.uniform(21,116),True)
            elif z<-1080 and s==1:
                sail(a,107+47*sin(j),z,rr*.85,r.uniform(2,64))
            if z<-1020 and s<0:continue
            for k in range(2):
                citadel(a,r,s*(147+k*116+r.uniform(-41,43)),z+r.uniform(-21,21),r.uniform(21,40),r.uniform(8,177) if z>-1010 else r.uniform(-5,52),False)
    for k in range(-5,6):
        for i in range(2):
            if k not in (-1,-2):citadel(a,r,k*97+27,-1530-137*i,r.uniform(9,25),r.uniform(-39,54),False)
    for j in (220,104,0,-143,-295,-419,-569,-672,-1090,-1185,-1320):
        level=r.uniform(-46,-14);span(a,j,level,788,8)
        for s in (-1,1):
            a.beam((s*70,-98,j),(s*22,level,j),2.22,STEEL)
        if j in (-295,-569):span(a,j-15,61.,708,4)
    wheel(a,V(0,31,-498),Z,173)
    wheel(a,V(0,25,-934),Z,149)
    wheel(a,V(24,117,-1419),unit(V(.091,1,.116)),179)
    for j in range(17):
        x=-390+j*32+17*cos(j*11)
        if j in (7,8):continue
        if j%3==0:sail(a,x,-1343+80*sin(j),10+3*sin(j),25+24*cos(j*2))
        else:citadel(a,r,x,-1365+77*cos(j*12.27),r.uniform(6,12),r.uniform(-37,18),False)
    wheel(a,V(-639,209,-1744),Y,244,0)
    wheel(a,V(0,0,-862),Z,42)
    tube(a,-868,19,13,7)
    for s in (-1,1):
        a.box((s*26,-47,-873),(16,142,32),D,WINDOW)
        a.box((s*26,25,-873),(17,2,33),zinc)
        a.box((s*26,26,-873),(14,.64,29),WARM,LAMP)
        a.beam((s*26,-43,-894),(s*8,-11,-897),5.,STEEL)
    return a
def sail(a,x,z,rad,h):
    # streamlined residential blade with a curved roof
    steps=24
    t=np.linspace(0,1,steps+1)
    phi=np.linspace(0,tau,33)
    s=np.sign(x);r=rad*(1.04-.095*t-.26*t**6-.43*t**18)
    cx=x-s*rad*(.62*t**3-.16)
    y=-161+(161+h)*t
    path=np.stack([cx+r*s, y, t*0+z],1)
    u,v=np.meshgrid(phi,t)
    p=np.stack([cx[:,None]+r[:,None]*np.cos(u),y[:,None]+s*np.cos(u)*11*v**8,z+.59*r[:,None]*np.sin(u)],2)
    a.surface(p,(.073,.126,.18),SKIN)
    for j in [0,4,8,16,24,28]:
        a.tube(p[:,j,:],max(.74,rad*.049),D,PLATE,8)
        a.tube(p[:,j,:]+V(cos(phi[j]),0,sin(phi[j]))*max(.74,rad*.049),.101,WARM,LAMP,4)
    for j in (11,15,19,21,23,24):
        a.tube(p[j],.57,STEEL,PLATE,6)
        a.tube(p[j]+.56*Y,.105,WHITE,LAMP,4)
    pos=p[-1,0,:]
    a.beam(pos,pos+Y*17,.27,D)
    a.box(pos+Y*17,(.64,.64,.64),RED,BEACON)
    a.egg((cx[-1],h-1,z),(r[-1]*1.18,2.7,.58*r[-1]),zinc,PLATE,rot(Z,s*.69),16)
