from mesh import *
from flight import pad
import random
navy=M('152d42',.23,.44,0,1)
ice=M('d0d9d7',.26,.46,0,1)
ceramic=M('b9c6d1',.32,.57,0,1)
wine=M('be1710',.25,.36,0,1)
saffron=M('f3941c',.32,.46,0,1)
warm=M('ffb566',.24,0,7)
cool=M('a8e9ff',.25,0,6)
frost=M('d8eaff',.3,0,2)
wall=M('384753',.47,.53,0,1)
wall2=M('6a7478',.43,.65,0,1)
track=M('262c32',.52,.49,0,1)
window=M('163446',.12,.44,0,2)
# Local train space always faces positive Y. Leading tip at Y=0.
def traincar(j,head=0):
    o=Mesh();box=o.box;stripe=wine if j==1 else saffron
    headlamp=stop if head==2 else M('d2f5ff',.15,0,19)
    l=20;start=5 if head else .14
    length=l-start-.14;c=-start-length/2
    box((0,c,1.575),(3.38,length,3.86),ice if j==1 else navy,.39,k=4)
    box((0,c,2.02),(3.391,length+.015,1.38),navy if j==1 else ink,.139)
    box((0,c,.25),(3.39,length,.86),titan,.115)
    box((0,-19.98,1.59),(2.92,.38,3.43),rubber,.11)
    box((0,c,3.51),(2.24,length-.5,.16),steel,.06)
    if head:
        # Sculpted cab with a raked windshield, swept fascia and a luminous horseshoe.
        profile=[(0,.1,.43,.1),(.12,.68,.48,.46),(.45,1.1,.64,.78),(.97,1.36,.85,1.12),(1.55,1.48,1.08,1.37),(2.9,1.61,1.38,1.7),(4.0,1.675,1.53,1.865),(5.45,1.69,1.575,1.93)]
        def skin(rows,a,b,m,offset=0):
            u=np.linspace(a,b,max(3,int(abs(b-a)*20)))
            shape=lambda t:np.sign(t)*abs(t)**.53
            p=np.array([np.stack([(x+offset)*shape(np.cos(u)),0*u-y,h+(z+offset)*shape(np.sin(u))],1) for y,x,h,z in rows])
            n=unit(np.cross(np.gradient(p,axis=0),np.gradient(p,axis=1)))
            o.add(p,n,m)
        skin(profile,0,2*pi,ice if j==1 else navy)
        skin(profile[3:],.22,pi-.22,window,.024)
        skin(profile[3:],pi*.495,pi*.505,steel,.036)
        for a,b in [(-.14,-.015),(pi+.015,pi+.14)]:skin(profile[1:],a,b,stripe,.016)
        for a,b in [(-.008,.011),(pi-.011,pi+.008)]:skin(profile[1:],a,b,stop if head==2 else cool,.022)
        box((0,-.065,.49),(.45,.1,.246),tire,.048)
        for x in [-1,1]:
            o.box((x*.871,-.34,.897),(.544,.25,.234),ink,.091,R(0,-13*x,-32*x))
            o.box((x*.915,-.221,.912),(.488,.076,.089),headlamp,.037,R(0,-13*x,-32*x))
            for i in range(4):
                o.cyl((x*(.64+.093*i),-.147-i*.043,.773+.02*i),.028,.08,headlamp,.005,R(-90,0,-32*x),k=12)
        box((0,-1.485,2.49),(1.09,.14,.242),ink,.042,R(31))
        o.badge((0,-1.404,2.538),(.92,.172),4,R(31)@F,3)
    for d in [-1,1]:
        side=R(90,0,90*d)
        def band(x,z,w,h,m):box((x*d,c,z),(w,length,h),m)
        band(1.696,1.219,.017,.158,stripe)
        band(1.696,1.112,.017,.025,steel)
        band(1.699,.63,.027,.043,stop if j==1 else blue)
        band(1.696,.51,.015,.074,ink)
        band(1.696,2.87,.014,.025,warm)
        band(1.688,.105,.038,.05,chrome)
        for y in [-start-1,-18.8]:
            for w,x,m in [(1.59,1.7,tire),(1.518,1.707,wall2)]:
                box((x*d,y,1.701),(.022,w,2.986),m,.009)
            box((1.72*d,y,1.69),(.016,.028,2.97),ink)
            for q in [-1,1]:
                box((1.72*d,y+q*.37,2.053),(.024,.524,1.087),glass,.012)
                box((1.73*d,y+q*.52,1.23),(.03,.072,.156),titan)
                o.cyl((1.75*d,y+q*.52,1.23),.019,.012,green,rot=side,k=10)
            box((1.728*d,y,3.088),(.02,1.43,.034),stop)
            o.badge((1.721*d,y+.34,.675),(.49,.12),5,side)
        ct=7 if head else 10
        for i in range(ct):
            y=-start-2.898-(length-5.83)/(ct-1)*i
            box((d*1.691,y,2.034),(.04,1.234,1.16),steel,.018,k=1)
            box((d*1.718,y,2.034),(.024,1.18,1.092),window,.009,k=1)
            box((d*1.732,y,2.51),(.008,1.08,.045),frost if i%4 else warm)
            box((d*1.731,y,1.626),(.008,1.13,.018),wall2)
            box((d*1.703,y,.29),(.017,1.463,.315),track)
            for u in [-1,0,1]:box((d*1.715,y,.29+.072*u),(.022,1.28,.026),tire)
            if i%3==0:
                o.badge((d*1.703,y,.923),(1.205,.214),3,side,.08)
                box((d*1.703,y,3.059),(.02,1.253,.233),ink)
                o.badge((d*1.714,y,3.059),(1.16,.19),4,side,2.2)
            else:
                box((d*1.7,y,.881),(.01,.016,.412),titan)
    return o
def deck():
    o=Mesh();b=o.box
    for j in [-1,1]:
        b((j*2.505,0,-.522),(3.52,10,.24),track)
        for x in [1.08,2.15,3,3.935]:
            b((j*x,0,-.408),(.101,10,.05),chrome)
        for x in [1.32,3.624]:
            b((j*x,0,-.395),(.049,10,.062),titan)
            b((j*x,0,-.359),(.027,9.695,.016),saffron)
        for i in range(10):
            for x in [1.08,3.935]:
                b((j*x,i-4.5,-.351),(.215,.147,.033),steel)
            b((j*2.5,i-4.5,-.394),(3.48,.063,.031),ink)
        b((j*.681,0,-.194),(.137,10,.385),steel,.008,k=1)
        b((j*.63,0,.002),(.057,10,.012),ink)
        b((j*.628,0,.01),(.024,9.68,.01),warm)
        b((j*.542,0,.004),(.019,10,.004),saffron)
        for i in range(10):
            b((j*.49,i-4.5,.003),(.042,.563,.005),steel)
            b((j*.675,i-4.5,.004),(.052,.64,.007),tire)
        b((j*4.465,0,.114),(.416,10,1.31),wall)
        b((j*4.24,0,.58),(.059,9.734,.077),cool)
    return o
def bay(type):
    o=Mesh();b=o.box
    # Side galleries and power conduits are clear of both running envelopes
    for j in (-1,1):
        rt=R(90,0,j*90)
        x=4.694*j
        b((x,0,2.44),(.548,.544,5.47),wall,.052,k=2)
        b((4.379*j,0,2.39),(.143,.75,4.75),track,.019,k=1)
        for i in [-1,1]:b((j*4.32,i*.303,2.46),(.09,.047,4.71),steel)
        b((j*4.29,0,2.44),(.148,.538,.698),ink,.046,k=2)
        b((j*4.207,0,2.44),(.044,.43,.591),warm,.016)
        for z in [.97,3.79,4.42]:
            b((x,0,z),(.29,10,.164),titan)
            b((4.518*j,0,z+.045),(.068,10,.045),steel)
        for i in range(3):
            o.rod((j*(4.18-.15*i),-5,4.221),(j*(4.18-.15*i),5,4.221),.072,steel if i!=1 else saffron,k=10)
        for z in [1.236,1.638]:
            b((4.73*j,0,z),(.085,10,.067),titan)
        for y in [-3,-1,1,3]:
            b((4.73*j,y,1.252),(.059,.071,.958),steel)
        b((j*4.005,0,4.03),(1.37,.56,.19),track)
        b((j*3.868,0,3.945),(.89,.32,.108),cool)
        if type!=1:
            b((j*5.15,0,2.45),(.24,9.991,5.03),wall)
            for i in [-1,1]:
                b((j*4.986,i*2.546,2.384),(.09,4.25,2.44),track)
                b((j*4.903,i*2.546,2.31),(.078,3.987,2.2),wall2 if type==0 else navy)
                b((j*4.83,i*2.546,3.29),(.072,3.82,.037),frost if type==0 else warm)
                b((j*4.83,i*2.546,1.845),(.072,3.82,.071),saffron)
                # signs on inward face
                o.badge((j*4.85,i*2.546,2.636),(2.666,.592),6 if type==0 else 7,R(90,0,-90*j),.35)
                for q in range(6):b((j*4.86,i*(.73+q*.18),1.623),(.07,.084,.364),saffron,rot=R(30))
    if type!=1:
        b((0,0,5.044),(10,10,.214),wall)
        for j in [-1,1]:
            b((2.26*j,0,4.818),(2.143,9.851,.357),wall2)
            b((1.215*j,0,4.568),(.223,8.94,.097),warm if type==2 else cool)
            b((.71*j,0,4.809),(.086,10,.12),ink)
        for y in [-2.5,2.5]:
            b((0,y,4.486),(9.28,.222,.264),track)
            b((0,y,4.333),(5.71,.175,.045),warm)
    b((0,0,4.267),(9.68,.651,.522),track,.043,k=2)
    for i in [-1,1]:
        b((0,.33*i,4.263),(9.232,.077,.222),steel)
        b((0,.38*i,4.252),(5.821,.037,.082),warm if type!=0 else white)
        for j in [-1,1]:
            b((j*3.862,.364*i,4.239),(.651,.099,.163),saffron)
        if type==2:
            b((0,i*2.5,4.024),(8.71,.336,.273),titan)
            b((0,i*2.5,3.87),(6.054,.174,.052),gold)
    b((0,0,3.988),(3.97,.33,.063),cool)
    return o
def dock():
    o=Mesh();b=o.box
    for r,h,z,m in [(1.081,.066,.034,ink),(1.05,.049,.083,track),(.932,.037,.111,titan),(.743,.027,.126,steel),(.708,.015,.132,wall)]:
        o.cyl((0,0,z),r,h,m,.008,k=160)
    for r,w,z,m in [(1.042,.012,.106,warm),(.915,.012,.132,ink),(.868,.033,.132,ink),(.779,.004,.133,chrome),(.687,.007,.141,chrome),(.557,.019,.141,ivory),(.412,.004,.141,steel),(.319,.013,.141,tire)]:
        o.ring((0,0,z),r,w,.003,m,k=160)
    for i in range(16):
        a=i*22.5;t=radians(a);rot=R(0,0,a)
        o.ring((0,0,.116),1.026,.081,.018,saffron if i%2 else track,.002,k=9,angles=(a+.6,a+21.9))
        o.ring((0,0,.134),.862,.021,.005,M('ffb44e',.26,0,5,6),k=8,angles=(a+2,a+20.5))
        b((.737*cos(t),.737*sin(t),.142),(.09,.082,.011),titan,.004,rot)
        o.cyl((.737*cos(t),.737*sin(t),.148),.02,.009,ink,.002,k=6)
        for i2 in range(4):
            v=a+i2*5.625;o.ring((0,0,.141),.666,.052 if i2==0 else .019,.003,ivory,k=2,angles=(v,v+.61))
    o.badge((0,.433,.143),(.253,.054),9,R(0,0,180))
    for j in [-1,1]:
        b((j*1.877,0,-.21),(2.29,9.999,.42),track)
        for i in range(4):
            y=1.52+i*.824
            b((j*1.987,y-.412,.001),(1.82,.019,.003),steel)
        b((j*2.724,0,.026),(.164,9.983,.063),saffron)
        b((j*2.832,0,.113),(.112,9.983,.255),ink)
        b((j*2.763,0,.147),(.025,9.81,.074),cool)
        for y in [-3.6,-1.7,1.7,3.6]:
            b((j*3.21,y,1.5),(.279,.372,3.073),track,.029)
            b((j*3.21,y,1.367),(.284,.388,.739),saffron,.017)
            b((j*3.041,y,1.366),(.043,.213,.654),warm)
            b((j*3.21,y,3.237),(.461,.57,.437),ink,.052)
            o.cyl((j*3.21,y,3.515),.086,.213,stop,.018)
        for z in [.436,.938,1.05]:
            o.rod((j*3.185,-4.91,z),(j*3.185,4.91,z),.039,steel)
        for y in [-4.81,4.81]:
            b((j*3.19,y,2.167),(.433,.392,4.594),wall)
            b((j*3.19,y,1.657),(.692,.563,1.633),navy,.057)
            o.badge((j*3.19,y+.286,1.697),(.52,.85),2,F,1)
    return o
def city():
    o=Mesh();rng=random.Random(341)
    for j in [-1,1]:
        side=R(90,0,-j*90)
        for row in range(5):
            for i in range(25):
                x=j*(31+row*52+rng.uniform(-10,12))
                y=(i-7)*29+rng.uniform(-5,5)
                h=rng.uniform(-15,44+row*18);w=rng.uniform(9,22);l=rng.uniform(11,22)
                o.box((x,y,h*.5-50),(w,l,h+100),track)
                for z in range(rng.randint(1,4)):
                    a=x+rng.uniform(-w*.38,w*.38);b=y+rng.uniform(-l*.38,l*.38);hh=rng.uniform(.6,10)
                    o.box((a,b,h+hh*.5),(.21,.21,hh),ink)
                    o.box((a,b,h+hh),(.32,.32,.38),stop)
                for d in [-1,1]:
                    m=M('102539',.34,.6,.98,7)
                    o.sheet((x+d*(w*.5+.012),y,h*.5-50),(l,h+100),m,R(90,0,d*90),uv=(0,0,l/176,(h+100)/197))
                    o.sheet((x,y+d*(l*.5+.012),h*.5-50),(w,h+100),m,F if d==1 else B,uv=(0,0,w/176,(h+100)/197))
                if rng.random()<.64:
                    o.box((x,y,h-.971),(w+.12,l+.12,.252),rng.choice([cool,warm,stop]))
    return o
