import numpy as np
from math import *
v=lambda *a:np.array(a,float)
unit=lambda a:a/(np.linalg.norm(a)+1e-10)
def craft(kind):
    data=[]
    def face(p,m=0,n=None):
        p=np.array(p)
        if n is None:n=[unit(np.cross(p[1]-p[0],p[2]-p[0]))]*len(p)
        for j in range(1,len(p)-1):
            for i in (0,j,j+1):data.append([*p[i],*n[i],m])
    def shell(rows,m=0,smooth=True,closed=True):
        a=np.array(rows)
        norm=np.cross(np.roll(a,-1,axis=1)-np.roll(a,1,axis=1),np.gradient(a,axis=0))
        norm/=np.linalg.norm(norm,axis=2,keepdims=True)+1e-9
        for i in range(len(a)-1):
            for j in range(a.shape[1]-int(not closed)):
                k=(j+1)%a.shape[1]
                ids=([i,i,i+1,i+1],[j,k,k,j])
                face(a[ids],m[i] if isinstance(m,list) else m,norm[ids] if smooth else None)
    def roundbody(profile,m=0,x=0,N=48,expo=1):
        def powr(f):return copysign(abs(f)**expo,f)
        shell([[(x+w*powr(cos(u)),y+h*powr(sin(u)),z) for u in np.arange(N)*(2*pi/N)] for z,y,w,h in profile],m)
    def foil(prof,m=0,vert=False):
        # span, height, leading and trailing edge, thickness
        def point(x,y,z,d):return (x+d,y,z) if vert else (x,y+d,z)
        rows=[]
        for x,y,a,b,h in prof:
            rows.append([point(x,y,a+(b-a)*f,h*t) for f,t in [(0,0),(.045,.56),(.23,1),(.78,.58),(.985,.19),(1,0),(.98,-.23),(.26,-.77),(.035,-.46)]])
        shell(rows,m,False)
        face(rows[-1],m)
    def glass(front,y,length,width,height):
        p=[(front+length*t,y+.04*t,width*r,height*r) for t,r in [(0,.01),(.04,.32),(.12,.62),(.23,.86),(.34,.98),(.44,1),(.56,.97),(.72,.82),(.86,.55),(.96,.23),(1,.01)]]
        roundbody([(z,h-.075,w*1.08,d*1.07) for z,h,w,d in p],2)
        roundbody(p,3)
    if kind==0:
        # faceted chine between the oval dorsal spine and the lower fuselage
        rows=[]
        for z,w,c,h,b in [(-9.65,.012,-.23,.012,.01),(-9.1,.30,-.18,.21,.19),(-8.3,.57,-.12,.4,.4),(-7.05,.85,-.05,.56,.56),(-6,1.01,.02,.66,.73),(-4.6,1.19,.08,.76,.86),(-3.55,1.56,.16,.74,1.01),(-2.1,2.10,.2,.69,1.08),(-.7,2.5,.22,.63,1.07),(1.5,2.52,.19,.53,1.02),(3.4,2.34,.15,.5,.97),(5.6,2.16,.1,.45,.79),(6.7,1.85,.06,.33,.57),(7.48,1.54,.06,.1,.18)]:
            rows.append([(w*x,c+(h if y>0 else b)*y,z) for x,y in [(1,0),(.8,.34),(.58,.72),(.31,.94),(0,1),(-.31,.94),(-.58,.72),(-.8,.34),(-1,0),(-.78,-.67),(-.54,-.95),(0,-1),(.54,-.95),(.78,-.67)]])
        shell(rows,[1,1,1]+[0]*10)
        face(rows[-1],2)
        glass(-7.26,.54,4.51,.52,.8)
        for s in (-1,1):
            foil([(s*x,y,a,b,h) for x,y,a,b,h in [(1.1,.14,-4.5,4.95,.33),(2.1,.22,-3.47,5.16,.22),(2.62,.235,-2.92,5.19,.155),(5.86,.18,.69,3.67,.071),(6.77,.144,1.71,3.25,.04)]],4)
            foil([(s*1.56,.04,4.05,8.92,.13),(s*2.39,.06,4.52,9.22,.108),(s*4.4,.005,6.4,8.25,.036)],4)
            foil([(s*1.68,.32,2.48,7.13,.132),(s*1.96,1.07,3.32,7.26,.101),(s*2.79,3.42,5.92,7.28,.046),(s*2.9,3.72,6.27,7.11,.021)],5,True)
            def duct(z,x,w,h,c,rake=0):
                return [(s*(x+w*u),c+h*t,z+rake*d) for u,t,d in [(-.72,1,0),(.99,.82,-.38),(.56,-.8,.95),(-.85,-1,1.03)]]
            lip=duct(-3.91,1.36,.65,.636,-.22,1)
            inn=duct(-3.89,1.36,.57,.54,-.22,1)
            shell([inn,lip,duct(-1.9,1.33,.88,.741,-.18),duct(1.8,1.24,.98,.76,-.13),duct(5,1.1,.91,.63,-.06),duct(6.93,.985,.78,.48,0)],[1,0,0,0,0],False)
            face(inn,6)
            roundbody([(-2.9,.19,.52,.25),(-.8,.12,.91,.58),(2.8,.05,.93,.69),(5,.03,.92,.65),(6.36,.03,.85,.56),(6.91,.025,.82,.535)],0,s*.99,36,.79)
            for a,b,w1,w2,h1,h2,m in [(6.82,7.35,.83,.8,.56,.51,2),(7.35,8.37,.806,.729,.525,.34,7),(8.37,8.42,.73,.73,.34,.34,1)]:
                shell([[(s*.995+w*u,h*t,z) for u,t in [(-1,-1),(1,-1),(1,1),(-1,1)]] for z,w,h in [(a,w1,h1),(b,w2,h2)]],m,False)
            face([(s*.995+.717*u,.321*t,8.4) for u,t in [(-1,-1),(1,-1),(1,1),(-1,1)]],8)
            # position lights
            roundbody([(2.7,.15,.01,.01),(2.78,.15,.048,.044),(2.91,.15,.01,.01)],11 if s<0 else 12,s*6.76,10)
    elif kind==1:
        roundbody([(-8.6,-.2,.01,.01),(-7.6,-.1,.24,.27),(-5.6,0,.59,.61),(-4,0,.77,.78),(-2,0,.89,.81),(0,0,1.02,.96),(3,0,.91,.94),(5,0,.89,.86),(6,0,.76,.77),(7.2,0,.64,.64)],[2,2,9,9,9,9,9,9,7])
        face([(.63*cos(t),.63*sin(t),7.2) for t in np.arange(48)*pi/24],8)
        glass(-5.5,.53,3.88,.48,.81)
        foil([(0,.57,1,6.97,.16),(0,3.81,4.68,6.34,.049)],10,True)
        for s in (-1,1):
            foil([(s*.52,0,-3.4,4.42,.202),(s*4.87,0,2.43,4.38,.055)],9)
            foil([(s*.62,.29,-4.11,-1.35,.074),(s*2.25,.33,-2.1,-1.52,.028)],9)
            roundbody([(-3,-.19,.53,.57),(.8,-.16,.55,.63),(3,-.067,.25,.38),(4,0,.02,.02)],9,s*.85,24,.68)
            face([(s*.85+.49*cos(t),-.19+.54*sin(t),-3.01) for t in np.arange(40)*pi/20],6)
            roundbody([(1.64,0,.01,.01),(2.42,0,.084,.084),(4.69,0,.084,.084)],2,s*4.87,12)
    else:
        roundbody([(-2,0,.002,.002),(-1.6,0,.085,.085),(-1.33,0,.114,.114),(1.69,0,.114,.114),(1.75,0,.099,.099)],[1,1,13,7],0,24)
        for s in (-1,1):
            for z,w in [(-.26,.29),(1.16,.345)]:
                foil([(s*.08,0,z,z+.54,.015),(s*w,0,z+.28,z+.53,.006)],2)
                foil([(0,s*.08,z,z+.54,.015),(0,s*w,z+.28,z+.53,.006)],2,True)
    return np.array(data,'f')
