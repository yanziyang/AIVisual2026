from mesh import *
cuts=[0,3,6,10,14,18,22,26,30,34,38,42,46,50,53,56,62,66,70,75,79,83,86,90]
def ease(t):return t*t*(3-2*t)
def mix(a,b,t):return np.array(a)*(1-t)+np.array(b)*t
def route(t):
    i=int(np.clip(np.searchsorted(cuts,t,side='right')-1,0,len(cuts)-2))
    u=(t-cuts[i])/(cuts[i+1]-cuts[i]);e=ease(u);k=.66*u+.34*e
    zone=0 if t<10 else 1 if t<26 else 2 if t<34 else 1 if t<42 else 3 if t<56 else 4 if t<62 else 5
    b=0.;p=V(0,.59+1.34*ease(np.clip((t-4)/4,0,1))+.045*sin(t*3),-max(t-8,0)**2*4)
    roll=0.;yaw=0.;tilt=0.;f=42;day=0.;flash=0.;boost=.22;focus=0.;apert=0.
    def cam(a,b):return mix(a,b,k)
    if i==0:
        eye=cam((1.46,.5,3.24),(.44,.27,3.56));target=cam((.74,.136,2.56),(-.04,.1,2.6));f=36
    elif i==1:
        eye=cam((2.16,.25,-2.2),(3.,.37,.5));target=cam((1.14,-.07,-1.7),(.86,.05,-.72));f=34
    elif i==2:
        eye=cam((6.64,.34,-3.95),(4.48,-1.26,6.8));target=V(0,-.065,0);f=39;roll=-.05
    elif i==3:
        p=V(-1.5+u*3,5-8*u,49-27*(t-10));eye=cam((-4,4.9,12),(3,2,8));target=V(0,0,-2);tilt=-.089;roll=.12-.23*k
    elif i==4:
        p=V(-2.21,1.+.51*sin(t),27-26*(t-14));eye=cam((7.5,1.35,4),(7,-.46,-4));target=V(0,0,-.36);f=35
    elif i==5:
        p=V(2.12*sin(4*u),2+3*cos(u*4),60-39*(t-18));eye=V(0,1.31,.16);target=V(1.7*cos(4*u),.012,-11);roll=-.19*sin(u*4);f=65
    elif i==6:
        p=V(1.25*cos(4*u),1.23+.43*cos(4*u),34-35*(t-22));eye=cam((-5.25,3.6,11),(-1,.85,7));target=V(0,0,-3);roll=-.11*sin(u*4)
    elif i<9:
        p=V(-9.4-2.41*k,-1.54+sin(t*2),42-(t-26)*10.8)
        if i==7:eye=cam((-6,4,12),(-3,1,10));target=mix(V(0,0,-3),V(6,2,-9),e);f=50
        else:eye=cam((13,3,26),(-9,2,22))-p;target=V(0,1,0)-p;f=49
    elif i in (9,10):
        zone=7;dt=t-34
        p=V(-3.51*sin(1.14*dt),23.-2.65*dt+2.23*sin(dt*1.32),95-dt*29.)
        b=.258*cos(1.14*dt);yaw=.115*cos(1.14*dt);tilt=-.099+.09*cos(dt*1.32)
        if i==9:
            eye=cam((7,9,13),(-3,3,8));target=V(0,-.87,-2);roll=-.114+.33*sin(t*1.47);f=53
        else:
            eye=cam((-6,1,-7),(4,-1.56,-8));target=V(0,.1,1.2);roll=.18*cos(1.51*t);f=39
    elif i==11:
        p=V(-9+13*k,7.8-6.67*e,127-u*119)
        tilt=-.082*sin(pi*u);b=.24*cos(u*4);yaw=-.106
        eye=cam((-9,3.87,15),(-3,.55,7));target=V(0,.5,-4);roll=.14*cos(u*4);f=48
    elif i==12:
        p=V(3-5*k,1.36+.34*sin(t*2.),8-u*148)
        eye=cam((6.4,-.88,10),(1,-.58,16));target=V(0,1.1,-2);roll=-.15*cos(u*pi);f=51
        boost=.46
    elif i==13:
        p=V(3*sin(u*4),1.51+.26*sin(u*6),-140-u*94)
        eye=cam((4,.01,-5.3),(7.24,-.65,-1.6));target=V(0,-.21,-.57);roll=-.08;f=35
        b=.069*sin(t*2);boost=.38
    elif i==14:
        p=V(0,1.49,-234-u*74)
        eye=cam((1.06,.011,3.074),(.47,-.051,3.485));target=V(.655,-.096,2.56)
        f=36;boost=.21+1.04*ease(max(0,2*u-1));b=.018*sin(t*3)
    elif i==15:
        p=V(2.22*sin(1.85*pi*u),-1.89*cos(t*1.7),56-u*280)
        eye=cam((3.53,-1.64,6.65),(-2,1.76,12));target=V(0,0,-1.5)
        f=51;b=.41*cos(u*8);roll=-.47*sin(u*5.6);boost=.83+.28*sin(6*u);flash=ease(np.clip((u-.926)/.074,0,1))
    else:
        day=1.;boost=.36
        if i==16:
            p=V(0,-42+74*(1-(1-u)**1.7),298-130*u)
            tilt=.743*(1.-e)+.11;b=-.24*(1.-u)
            eye=cam((7.29,-1.8,2.67),(10.,.37,7));target=V(0,.56,-.5);f=39
            roll=.12-.21*u;flash=1-ease(min(u*8.,1.))
        elif i==17:
            p=V(-9+14*k,32-14*k,168-192*u)
            eye=cam((3,2,8.5),(-4.2,3.5,16));target=V(1,1.21,-3)
            b=-.24*cos(u*5);yaw=-.076;roll=.19*cos(u*4.75);f=51
        elif i==18:
            p=V(12*cos(u*5),18-11*u,-24-260*u)
            eye=cam((-11.7,9,10),(-4,1.6,-8.9));target=V(0,0,0)
            f=42;b=.37*cos(u*5);yaw=.205*sin(u*5);roll=.14*cos(5*u)
        elif i==19:
            p=V(-14+21*e,11-8*u,-284-308*u)
            eye=cam((8,13,12),(2,-1.2,9));target=V(.46,.4,-3)
            b=.3*cos(u*6.17);yaw=-.075;roll=.28*cos(5.81*u);f=55
        elif i==20:
            p=V(7*(1-e),3-3*e,-592-276*u)
            eye=cam((-5,2.22,9),(1,.42,6.4));target=V(0,.1,-4)
            b=.24*sin(u*7);roll=.23*cos(5.2*u);f=44+8*u;boost=.42+u*.21
        elif i==21:
            p=V(1.58*sin(6.28*u),1.2*sin(t*3),-868-133*u)
            eye=cam((-2.56,1.26,6.8),(3,-.89,8.3));target=V(0,0,-1)
            b=.32*sin(u*6);roll=-.46*sin(u*6.28);f=49;boost=.82
        else:
            p=V(-2*e,23*u,-1010-115*u)
            eye=cam((2,1.32,9),(3.2,3.1,31));target=V(-1,2.0+4.3*e,-3)
            b=-.21*cos(4.7*u);tilt=.09;roll=-.073*(1.-e);f=51+5*u;boost=.69
            flash=.54*(1.-ease(min(1,u*4)))
    if i==6:zone=6
    if i in (11,12,13,14):day=.29
    if i==15:day=ease(np.clip((u-.86)/.14,0,1))
    if i in (3,4,5,6,7):b=.096*sin(t*2.2);yaw=.031*cos(t*1.84)
    apert={0:.013,1:.021,2:.032,3:.026,4:.033,5:.002,6:.044,7:.02,8:.044,14:.005}.get(i,.028)
    R=rot(Y,yaw)@rot(X,tilt)@rot(Z,b)
    return dict(t=t,zone=zone,p=p,R=R,eye=eye+p,at=target+p,roll=roll,f=f,day=day,flash=flash,boost=boost,focus=focus,apert=apert)
