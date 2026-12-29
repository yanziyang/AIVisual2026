from action import *
from bike import brass,chrome,leather,black
rnd=random.Random(42)
U=rnd.uniform
pick=rnd.choice
def cedar(c):return mat(c,.66,0,9)
def plaster(c):return mat(c,.83,0,10)
def leaf(c):return mat(c,.76,0,11)
wood=cedar('965739');old=cedar('704536')
rope=mat('c99555',.84)
ivory=plaster('fff3d2')
red=plaster('e23e29')
railing=mat('416574',.33,.48)
paints=['ef4b37','ff9c16','2fadae','ffdf8a','f16345','fbf1d6','397697']
def boardwalk(g):
    # staggered deck seams, metal fasteners, rope edging
    for lo,hi in [(-29,A-.04),(B+.04,215)]:
        n=round((hi-lo)/.32);dx=(hi-lo)/n
        for i in range(n):
            x=lo+(i+.5)*dx;h=road(x)
            slope=atan((road(x+dx/2)-road(x-dx/2))/dx)
            with g.part(m=T(x,0,h)@ry(-slope)):
                col=tint(cedar(pick(['d09563','daa575','dbab7c','dba171','d69e6a'])),U(.91,1.05))
                g.block((0,0,-.065),(dx/cos(slope)-.005,4.62,.13),col)
                for s in [-1,1]:
                    for y in [s*1.58,s*.93]:
                        g.rod((0,y,-.002),(0,y,.002),.015,railing,7)
                    g.block((0,s*1.849,.001),(dx-.006,.069,.002),ivory)
            if i%12==0 or i==n-1:g.commit()
        n=ceil((hi-lo)/3.67)
        for i in range(n):
            x=blend(lo,hi,i/n);x2=blend(lo,hi,(i+1)/n)
            a=road(x);b=road(x2)
            for s in (-1,1):
                y=s*2.17
                g.block(((x+x2)*.5,y,-.173+(a+b)*.5),(hypot(x2-x,a-b),.193,.249),old,ry(-atan((b-a)/(x2-x))))
                g.rod((x,y,-1.59),(x,y,a+.13),.141,wood,12)
                g.rod((x,y,-1.38),(x2,y,b-.22),.076,old,8)
                g.rod((x,y,-1.48),(x,y,-1.04),.148,plaster('354942'),12)
                g.rod((x,y,a+.103),(x,y,a+.144),.146,railing,12)
                for k in range(3):g.ring((x,y,a-.008+.032*k),Z,.145,.018,rope,14,6)
                if s==1 and (x2<A-6 or x>B+5):
                    g.rod((x,y,a+.064),(x,y,a+.752),.078,wood,16)
                    g.rod((x,y,a+.722),(x,y,a+.797),.093,railing,16)
                    g.egg((x,y,a+.795),(.086,.086,.038),brass,n=14)
                    if x2<A-10 or x>B+5:
                        for h in [.366,.69]:
                            g.tube([(x,y,a+h),((x+x2)*.5,y,(a+b)/2+h-.186),(x2,y,b+h)],.022,rope,8,14,ref=Y)
                    if i%5==2:
                        p=v([x,y-.137,a+.509])
                        g.ring(p,Y,.33,.092,red,36,12)
                        for j in range(4):
                            k=j*pi/2+.03
                            g.ring(p,Y,.33,.095,ivory,9,12,(k-.238,k+.238))
                if s==-1 and i%3==0 and x<A-8:
                    g.ring((x,y-.161,-.5),Y,.334,.108,black,24,9)
            if i%3==2:g.commit()
        g.commit()
def mast(g,p,h):
    x,y,z=p
    g.rod(p,(x,y,z+h),.049,railing,14,.033)
    g.rod(p,(x,y,z+.43),.115,railing,16,.08)
    for b in [.12,.33,h-.084,h-.19]:
        g.rod((x,y,z+b),(x,y,z+b+.047),.09,brass,16)
    with g.part(m=T(x,y,z+h)):
        g.lathe((0,0,0),Z,[(0,.048),(.082,.197),(.526,.257),(.542,.002)],mat("ffdf9a",.33,.23,4),6)
        g.lathe((0,0,0),Z,[(.50,.259),(.532,.315),(.566,.307),(.731,.06),(.816,.02)],railing,6)
        g.egg((0,0,.807),.05,brass,n=10)
        for j in range(6):
            a=j*pi/3;d=X*sin(a)+Y*cos(a)
            g.rod(.08*Z+.195*d,.53*Z+.26*d,.016,railing,6)
def pennants(g,a,b,N,drop):
    a=v(a);b=v(b);d=unit(b-a)
    def f(u):return blend(a,b,u)-Z*drop*sin(pi*u)
    g.tube([f(i/30) for i in range(31)],.009,rope,6)
    for i in range(N):
        c=pick(paints)
        p=f((i+.21)/N);q=f((i+.84)/N)
        e=unit(cross(Z,d))
        tip=(p+q)*.5-Z*U(.304,.536)-e*U(.07,.32)-.11*X
        g.grid(v([[p,q],[blend(p,tip,.56)+e*.062,blend(q,tip,.56)+e*.062],[tip,tip+.0001*X]]),mat(c,.59,0,11),wrap=False)
def flowers(g,x,y,z):
    g.block((x,y,z),(.876,.43,.31),wood)
    for h in [-.102,.103]:g.block((x,y,z+h),(.897,.444,.054),old)
    for j in range(12):
        p=v([x+U(-.403,.403),y+U(-.144,.144),z+U(.18,.336)])
        g.egg(p,(.13,.103,.106),leaf(pick(['40783a','8eaf38','386634'])),n=7)
        c=pick(['ff2773','ed3153','fff8c4','ff786e'])
        for i in range(3):
            q=p+v([U(-.088,.088),U(-.064,.064),U(.056,.172)])
            g.egg(q,(.061,.058,.059),c,n=7)
            g.egg(q-.046*Y+.036*Z,.022,'ffc938',n=6)
def fir(g,x,y,z,h):
    g.rod((x,y,z),(x,y,z+.48*h),h*.047,old,8)
    for i in range(4):
        g.egg((x+U(-.035,.035)*h,y+U(-.03,.03)*h,z+h*(.394+i*.132)),h*v([.138-i*.017,.126-i*.017,.247]),leaf(pick(['314e39','3c633c','526c33','365637'])),n=8)
def pine(g,x,y,z,h):
    g.rod((x,y,z),(x,y,z+.8*h),h*.043,old,8,.021*h)
    for i in range(7):
        a=i*2.4
        p=v([x+cos(a)*h*U(.1,.3),y+sin(a)*h*.23,z+h*U(.671,.928)])
        g.rod((x,y,z+.45*h),p,h*.024,old,7,.01*h,caps=False)
        g.egg(p,h*v([.216,.193,.121]),leaf(pick(['406231','6c832e','758532','5e782b','41733d'])),ry(U(-.3,.3)),10)
def rock(g,c,r):
    q=sphere(11,8)
    scale=np.random.default_rng(rnd.randrange(9999999)).uniform(.84,1.14,(9,11,1))
    coords=q*r*scale
    g.grid(coords+c,plaster(pick(['786862','ae8a70','927257','79665e','b89e87'])),flip=True)
def villa(g,x,y,z,w,h,fancy):
    with g.part(m=T(x,y,z)@rz(U(-.247,.252))):
        d=w*.856
        wall=plaster(pick(['ffd079','f8e1b4','ffa382','ffd49e','fdac56','f8daaa','ef7650','efaba2','fff2da','f6c083']))
        roof=plaster(pick(['b54521','b84d32','cf5730','da6331']))
        g.block((0,0,h/2),(w,d,h),wall)
        g.block((0,0,h-.146),(w+.18,d+.18,.161),ivory)
        g.block((.265*w,.21*d,h+.43),(.49,.52,1.42),wall)
        g.block((.265*w,.21*d,h+1.19),(.61,.636,.19),roof)
        for s in [-1,1]:
            g.block((0,s*d*.24,h+.301),(w+.4,d*.606,.248),roof,rx(-s*.32))
        sill=pick(['30616a','12696e','63503f','204457','3b6858'])
        for k in range(round(h/2.5)):
            for j in range(max(2,round(w/1.74))):
                xx=w*((j+.5)/max(2,round(w/1.74))-.5)
                p=v([xx,-d/2,h-1.43-k*2.42])
                g.block(p,(.867,.116,1.48),ivory)
                g.block(p-.079*Y,(.701,.114,1.293),'263847')
                if fancy:
                    for s in [-1,1]:g.block(p+(.533*s,-.069,0),(.304,.063,1.293),sill)
                    g.block(p-.723*Z,(1.058,.38,.12),ivory)
                    if rnd.random()<.265:
                        g.block(p-.644*Z-.228*Y,(.94,.29,.223),roof)
                        for i in range(4):g.egg(p+v([-.34+i*.23,-.249,-.46]),.18,pick(['ff3765','738421','ff6493']),n=7)
        if fancy:
            for j in range(11):
                g.block((w*((j+.5)/11-.5),-d/2-.35,2.29),(w/11,1.2,.131),ivory if j%2 else roof,rx(.423))
def lighthouse(g,x,y,scale):
    with g.part(m=T(x,y,-.31)@S(scale)):
        for j in range(29):
            a=j*2.4;r=U(1,6)
            rock(g,[cos(a)*r,sin(a)*r,-.693],v([U(1.69,3),U(1.69,3),U(.94,2.15)]))
        g.rod((0,0,-1),(0,0,1),4.43,plaster('927560'),32)
        g.rod((0,0,.92),(0,0,1.29),4.54,ivory,32)
        for i in range(5):
            z=1.29+2.33*i
            g.rod((0,0,z),(0,0,z+2.33),2.16-i*.208,ivory if i%2==0 else red,48,2.16-(i+1)*.208)
            for a in np.arange(4)*tau/4:
                d=rz(a)[:3,0]
                g.egg(d*(2.047-i*.208)+Z*(z+1.18),(.122,.335,.51),railing,rz(a),18)
        g.lathe((0,0,0),Z,[(12.59,1.09),(13.,1.81),(13.213,1.81)],ivory,48)
        g.rod((0,0,13.16),(0,0,13.53),1.295,railing,36)
        g.rod((0,0,13.51),(0,0,15.41),1.116,mat('ffda8b',.21,.23,4),16)
        for i in range(16):
            d=rz(i*tau/16)[:3,0]
            g.rod(d*1.708+13.17*Z,d*1.708+14.105*Z,.034,railing,8)
            g.rod(d*1.126+13.47*Z,d*1.126+15.424*Z,.068,railing,8)
        for z in [13.36,13.74,14.134]:g.ring(z*Z,Z,1.714,.034,railing,48,6)
        g.lathe((0,0,0),Z,[(15.27,1.19),(15.43,1.486),(15.566,1.46),(16.46,.443),(16.59,.111),(17.55,.025)],red,38)
        g.egg((0,0,16.772),.165,brass,n=12)
        villa(g,2.842,-.43,1.29,3.8,3.766,True)
        fir(g,-2.86,.4,1.2,5.2);fir(g,-3.47,-.61,1.2,4.15)
    g.commit()

def yacht(g,x,y,s,angle):
    with g.part(m=T(x,y,-1.47)@rz(angle)@S(s)):
        g.loft([(-.172,0,0,1.12,.342),(.157,.164,0,1.852,.67),(.56,.12,0,2.22,.758),(.606,.12,0,.048,.044)],ivory,30,14)
        g.loft([(.12,.16,0,1.87,.68),(.191,.16,0,1.948,.72)],railing,30,3)
        g.block((-.56,0,.723),(1.24,1.06,.514),ivory)
        g.block((-.56,0,.824),(1.281,1.078,.218),railing)
        g.rod((.214,0,0),(.214,0,6.849),.048,wood,9,.024)
        g.rod((.214,0,1.186),(-2.434,0,1.23),.048,wood,9)
        c=pick(paints)
        for j in [-1,1]:
            u=np.linspace(0,1,11)[None,:];a=np.linspace(0,.997,29)[:,None]
            q=np.stack([.214+j*(.09+(2.4 if j<0 else 1.895)*u)*(1-a),np.sin(pi*u)*.41*(1-a),1.25+a*(5.383 if j==-1 else 4.84)+(.181 if j==1 else -.08)*u],-1)
            for lo,hi in [(0,9),(9,12),(12,18),(18,21),(21,28)]:
                g.grid(q[lo:hi+1],c if lo in (9,18) else ivory,wrap=False)
        pennants(g,[.227,0,6.65],[2.18,0,.61],12,.11)
    g.commit()
def butterfly(g):
    with g.part('bug'):
        g.egg((0,0,0),(.082,.017,.021),navy,n=16)
        g.egg((.069,0,.004),.026,navy,n=18)
        for s in (-1,1):
            g.tube([(.082,0,.015),(.118,.023*s,.037),(.121,.039*s,.072)],.0026,navy,7,10)
            g.egg((.121,.039*s,.072),.005,navy,n=8)
            for k in [-1,1]:
                g.rod((.038*k,0,0),(.058*k,.03*s,-.027),.003,navy,6)
        for s in (-1,1):
            with g.part('flutter'+str(s)):
                for c,r,a in [((-.062,.096,.002),(.079,.113,.01),.409),((.048,.127,.013),(.096,.146,.011),-.489)]:
                    with g.part(m=S(1,s,1)@T(c)@rz(a)):
                        g.egg((0,0,0),r,navy,n=26)
                        for side in [-1,1]:
                            g.egg((0,-.011,.004*side),v(r)*(.88,.795,.904),mat('0784d6',.32,.19,4),n=24)
                            for j in range(6):
                                ph=(j-2.5)*.486
                                x=r[0]*sin(ph);y=r[1]*cos(ph)
                                g.egg((.897*x,.894*y,.005*side),(.006,.007,.003),chalk,n=8)
                                g.egg((.435*x,.411*y,.012*side),(.012,.031,.004),mat('2feaff',.38,.05,4),rz(-ph),12)
                                g.rod((0,-.076,.013*side),(.83*x,.81*y,.009*side),.0018,navy,5,caps=False)
    g.commit('butterfly')
def gulls(g):
    for j in range(18):
        with g.part('gull'+str(j)):
            g.egg((0,0,0),(.315,.096,.089),chalk,n=14)
            g.egg((.199,0,.076),(.122,.077,.097),plume,n=14)
            g.rod((.26,0,.078),(.414,0,.067),.029,saffron,8,.008)
            for s in [-1,1]:
                g.egg((.25,.066*s,.103),.015,navy,n=8)
                with g.part('pinion%d_%d'%(j,s)):
                    g.tube([(.0,0,0),(.057,.254*s,.103),(.056,.451*s,.148),(-.078,.698*s,.124),(-.115,.78*s,.106)],[.073,.121,.108,.062,.038],chalk,9,16,ref=Z,flat=.29)
                    g.tube([(-.084,.7*s,.124),(-.138,.786*s,.102),(-.264,.93*s,.02)],[.064,.055,.001],navy,8,14,ref=Z,flat=.29)
    g.commit('birds')
def stage(g):
    boardwalk(g)
    for x in [-12,2,11,18,26,39,48,53,63,76,84,124,131,139,149,158,173]:
        mast(g,(x,2.16,.0),3.84)
        flowers(g,x+.46,2.032,.19)
        if x in (76,):
            mast(g,(x,-2.186,0),4.214)
            pennants(g,[x,-2.18,4.21],[x,2.18,3.87],9,.312)
        g.commit()
    for a,b in [(2,11),(11,18),(18,26),(39,48),(48,53),(63,76),(76,84),(131,139),(139,149),(149,158)]:
        pennants(g,[a,2.18,3.821],[b,2.18,3.821],round((b-a)*1.76),.716)
        g.commit()
    for i in range(-4,22):
        x=i*9.55
        if 81<x<121:continue
        if i%4 in (0,1):flowers(g,x,-2.09,.171)
        if i%3==1:
            for j in range(2):
                p=[x+.638*j,-2.18,-.94]
                g.rod(p,[p[0],p[1],.594],.121,wood,14)
                g.rod([p[0],p[1],.542],[p[0],p[1],.632],.135,ivory,14)
        g.commit()
    for j in range(3):
        for i in range(-9,34):
            x=i*6.41+U(-1.46,1.46)
            y=U(35,42)+j*6.14+10.*sin(.082*x)
            h=(8+6*sin(.09*x))*(.24+.49*j)
            if 66<x<128:continue
            rock(g,[x,y,.23],[6.7,8.,h+1.28])
            villa(g,x,y,h*.822,U(4.39,6.28),U(5.69,10.418),j<1)
            fir(g,x-2.87,y-2.,h*.64,U(5.94,10.1))
            if i%3==2:pine(g,x+3.,y-4.8,h*.43,6.34)
            g.commit()
    for i in range(-6,28):
        x=i*8.11
        if 70<x<134:continue
        y=U(-32,-26)
        rock(g,[x,y,-.8],[7.4,7.36,3.97]);villa(g,x,y,1.,6,7.73,False);pine(g,x+2.,y+3.,1.4,6.41)
        g.commit()
    # Distant headlands
    for j in (-1,1):
        for i in range(-10,18):
            x=i*18.
            rock(g,[x,j*U(91,121),-10],[U(19,34),U(23,42),U(14,37)])
    g.commit('far')
    lighthouse(g,6.36,20,.661);lighthouse(g,113.4,23.4,1.05)
    for x,y,s,a in [(-13,11,1.1,.22),(17,15,1.08,-.25),(27,10,.789,.612),(38,18,1.32,-.152),(53,13,.78,.014),(59,19,1.25,-.21),(75,10,.86,-.43),(87,29,1.7,-1),(95,13,1.,-.561),(106,42,1.64,.242),(124,12,.72,.49),(138,14,1.266,-.42),(154,16,.91,-.15),(167,13,.82,.31),(102,-16,1.26,-.441),(122,-21,1.4,-.481),(65,-17,1.43,.45)]:
        yacht(g,x,y,s,a)
    butterfly(g);gulls(g);swarm(g)
def animate(mats,t):
    dance(mats,t)
    p=track(t)
    h=mats['head']
    # the butterfly flies past twice, then lands on the bill
    first=1.-smooth(13,14,t)
    a=interp([(0,-4.1),(5.8,-2.8),(7,1.22),(7.97,1.609),(8.774,1.826),(9.56,1.94),(10.52,2.61),(11.92,1.74),(13.,2.66),(14.56,4.4),(19,4.8),(23,2.728),(25,2.56),(26,1.779),(26.9,1.44),(27.23,1.369),(29.046,1.382),(29.4,2.34),(32,4.979)],t)
    b=interp([(0,-2.),(6,-1.1),(7,-.7),(8.2,-.81),(10,-.21),(11,.834),(12.75,-.91),(14.,-1.4),(17,-.3),(21,.3),(24,.397),(26,-.84),(27.25,-.4),(29,-.3),(30,1.7)],t)
    z=interp([(0,3.),(6,3.68),(7.455,3.17),(8.,3.384),(8.84,2.76),(9.67,3.32),(10.89,2.77),(12,2.418),(13.9,3.12),(15,4.),(17.2,4.6),(20,5.5),(24,4.36),(25,3.9),(26.06,3.444),(26.65,3.278),(27.31,2.832),(29.04,2.832),(29.49,4.6),(32,6.8)],t)
    sit=smooth(26.36,27.36,t)*smooth(29.38,28.937,t)
    origin=blend(p+v([a+.071*cos(t*10),b+.165*sin(7*t),z+.097*cos(9*t)]),point(h,[1.416,0,.046]),sit)
    bug=mats['bug']=T(origin)@rz(.494*sin(3*t)*(1-sit)+sit*(pi+.147*sin(8*t)))@ry(.217*sin(t*8)*(1-sit))
    for s in [-1,1]:mats['flutter'+str(s)]=bug@rx(s*blend(.547+.859*sin(t*41),.91+.334*sin(t*9),sit))
    for i in range(18):
        if i<6:
            q=p+v([5.91*sin(t*.37+i*2.46),3.1+.837*i,3.44+.542*i+.84*sin(i*2+t*1.41)])
        else:
            q=v([i*10.+t*2.-86,12.+12*sin(i*3.8+t*.314),5.5+3.*sin(i*3.72+t*.65)])
        bird=mats['gull'+str(i)]=T(q)@rz(.32*sin(i+1.14*t))@ry(.13*sin(3*t+i))
        for s in [-1,1]:mats['pinion%d_%d'%(i,s)]=bird@rx(s*(.12+.483*sin(6.49*t+i*2.79)))

# Small companions rise from the flowers in the last shot.
butterflies=[]
def swarm(g):
    rng=random.Random(38)
    for i in range(34):
        s=(-1)**i
        t0=rng.uniform(29.26,31.54)
        a=path(t0)+rng.uniform(.67,2.81)
        b=s*rng.uniform(1.36,4.21)
        vel=rng.uniform(1.,3.94)
        size=rng.uniform(.65,1.17)
        butterflies.append((t0,a,b,vel,size))
        color=rng.choice(['14b9fa','05cbe9','ff7d05','ff4156','fdc32c','e84983'])
        for j in [-1,1]:
            with g.part('friend%d_%d'%(i,j)):
                for x,y,w,h,k in [(-.046,.065,.059,.084,.49),(.045,.111,.074,.118,-.417)]:
                    m=rz(k*j)
                    g.egg((x,j*y,0),(w,h,.009),navy,m,12)
                    g.egg((x,j*y*.89,0),(w*.832,h*.761,.012),mat(color,.36,0,4),m,12)
    g.commit('swarm')
def dance(mats,t):
    for i,(t0,x,y,vel,size) in enumerate(butterflies):
        age=t-t0
        if age<0:
            for j in [-1,1]:mats['friend%d_%d'%(i,j)]=T(0,0,-4)
            continue
        ph=i*4.2+t*(27+vel*3.)
        loc=T(x+age*(1.6+vel*.44),y+.56*sin(t*4.+i),.46+age*vel+.12*sin(4.6*t+4*i))
        body=loc@rz(.65*sin(t*3.4+i))@ry(-.548-.16*sin(i+3.*t))@S(size*smooth(0,.41,age))
        for j in [-1,1]:
            mats['friend%d_%d'%(i,j)]=body@rx((.49+.832*sin(ph))*j)

