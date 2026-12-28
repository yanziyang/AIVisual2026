from math import sin,cos,pi
from bisect import bisect_right
cuts=[0,3.5,6.25,9.25,11.5,13,16.5,19.5,22,24.5,27,28.5,30,30.625,31.5,36]
names=['The reef','Under the paddles','The hunting pack','A shadow crosses','Recognition','The pliosaur','The bait ball','Pursuit','At flank speed','The channel','Teeth','Break for the light','Fixation','Strike','Jurassic Seas']
def smooth(x):
    x=min(max(x,0),1)
    return x*x*(3-2*x)
def scene(t):
    i=bisect_right(cuts,t)-1; dt=t-cuts[i];u=dt/(cuts[i+1]-cuts[i])
    cast=[];shoals=[]
    # x and y are projected centres, length expressed in frame widths.
    def actor(k,x,y,length,depth,yaw,pitch,roll,haze,speed=1,offset=0,key=1):
        phase=dt*speed*[8.6,2.71,3.84][k]+offset
        cast.append((k,x,y+.008*sin(phase),length,depth,yaw,pitch,roll,haze,phase,key))
    def fish(n,x,y,z,length,w,h,haze=.35,panic=0):
        shoals.append((n,(x,y,z,length),(w,h,haze),panic))
    drift=0;run=.15*dt;foam=0;fade=1;card=0;flash=0;gain=1
    if i==0:
        env=0;cam=(.50,.45+.05*u,1.15+.34*u,-.041+.066*u)
        foam=.92*(1-smooth(u*2.2));run=dt*.48
        actor(1,.40+.27*u,.29-.059*u,-.33,14,-.42,.04,.1,.76,.76)
        actor(1,.17+.45*u,.57-.13*u,-(.70+.18*u),6,.23-.43*u,.09,.22,.18,.80,2)
        fish(280,.89-.68*u,.63,9,.35,.16,.069,.52)
        fish(92,1.25-1.65*u,.77,2.4,.22,.30,.086,.09)
    elif i==1:
        env=1;cam=(.58-.155*u,.41+.06*u,1.37,.1-.19*u)
        actor(1,.27+.75*u,.52-.37*u,-1.32,5,.46-.88*u,.24,-.75,.12,.99,.4,.78)
        actor(1,.12+.46*u,.75-.13*u,-.47,11,-.35,.19,-.35,.58,.81,2)
        fish(150,.25+.88*u,.39,12,-.52,.22,.11,.45)
        drift=-dt
    elif i==2:
        env=0;cam=(.64-.26*u,.55,1.68+.19*u,-.08+.13*u)
        drift=dt*1.62;run=dt*.52
        for j in range(5):
            actor(0,1.24-.94*u+.10*j,.25+.108*j+.06*sin(u*6+j),.42-.024*j,10+j,.45-.7*u,.08*sin(j+u*4),.21,.47+.08*j,1.3,j*2)
        actor(0,1.20-1.14*u,.46+.144*sin(u*4),.72+.34*u,4,.58-.89*u,-.13+.34*u,.4-.74*u,.099,1.37,1)
        fish(240,.78-1.2*u,.46,6,.35,.26,.074,.2,smooth(u*2))
    elif i==3:
        env=2;cam=(.55,.56-.076*u,1.24,.012);gain=.78
        actor(0,.70-.41*u,.66,.36,7,-.25,.04,.1,.28,.72)
        actor(2,1.54-1.33*u,.14+.11*u,1.79,4,-.12,-.14,-.32,.19,.69,3,.16)
        fish(135,.4-.35*u,.54,12,.34,.18,.09,.69,smooth(u*1.4))
    elif i==4 or i==12:
        env=3;cam=(.462+.04*u,.47,1.12+.29*u+.12*(i==12),-.027+.055*u)
        gain=(.28+.84*smooth(u*1.6)) if i==4 else 1.16
        fade=1-.78*smooth((u-.84)/.16) if i==4 else 1
    elif i==5:
        env=2;cam=(.61-.24*u,.45,1.53+.19*u,.07-.11*u);drift=dt*.62
        actor(2,1.04-.64*u,.52,.93+.49*u,6,.57-.57*u,.05,.18,.41-.32*u,.84,1,.84)
        fish(85,.69-1.22*u,.68,3,.15,.2,.09,.14,smooth(.8*u))
    elif i==6:
        env=1;cam=(.62-.21*u,.407,1.44,.08*sin(u*5));drift=dt*1.18;run=dt*.51
        fish(780,.71-.52*u,.51,7,.36,.19,.094,.26,smooth((u-.32)*1.8))
        fish(190,.89-.85*u,.47,2.8,.24,.26,.1,.12,smooth((u-.25)*2.2))
        actor(0,1.11-1.12*u,.59-.21*u,.51+.64*u,4,.72-.94*u,.16,.76-1.22*u,.15,1.58)
    elif i==7:
        env=2;cam=(.64-.30*u,.52,1.7,.16-.24*u);drift=dt*2;run=dt*.68
        actor(0,.44-.38*u,.58-.18*u,.44,5,.16,.18,-.5,.14,1.7)
        actor(2,1.34-.56*u,.61-.16*u,1.02,8,.21,.17,-.32,.24,1.52,3)
        fish(132,.67-1.3*u,.36,3,.18,.28,.18,.22)
    elif i==8:
        env=1;cam=(.66-.344*u,.44,1.78,-.15+.2*u);drift=dt*2.7;run=dt*.66
        actor(0,1.09-.24*u,.54+.048*sin(7*u),1.83,4,.19-.41*u,.04+.07*sin(5*u),.17-.48*u,.084,1.54,2,1.09)
        fish(100,.03+1.4*u,.64,7,.31,.32,.21,.37)
    elif i==9:
        env=2;cam=(.67-.34*u,.55-.13*u,1.78+.27*u,-.13+.31*u);drift=dt*2;run=dt*.79
        actor(2,1.20-.49*u,.44+.045*sin(5*u),.91+.17*u,7,.32-.27*u,.03,.57-.73*u,.21,1.57,1)
        actor(0,.51-.36*u,.73-.073*u,.416,5,.19-.44*u,.01+.32*u,-.43,.11,1.72)
        fish(120,.53-1.35*u,.42,2,.16,.37,.10,.12,smooth(2*u))
    elif i==10:
        env=1;cam=(.71-.35*u,.61,1.87,.006);drift=dt*2.5;run=dt*.88;foam=.31
        actor(2,1.48-.35*u,.51,2.68,6,.19-.19*u,.03,.07,.051,1.4,3,1.05)
    elif i==11:
        env=1;cam=(.62-.21*u,.384,1.49,.11-.23*u);drift=dt*1.6;run=dt*.82
        actor(0,.64-.68*u,.68-.88*u,.51,4,.25-.38*u,.61,.53,.15,1.67)
        actor(2,1.32-1.01*u,.93-.51*u,1.24,7,.18,.43,-.42,.26,1.81,3)
        fish(153,.4-.95*u,.43,4,.23,.31,.17,.21,smooth(3*u))
    elif i==13:
        env=4;cam=(.5-.025*u,.5,1.045+.27*u+2.54*u**5,.023*sin(u*22))
        foam=.91;run=dt*2.1;flash=.4*smooth((u-.88)*10)
    else:
        env=1;cam=(.51,.56,1.23+.036*u,.0);gain=.72
        card=max(.0001,dt);fade=smooth(dt/.16)*(1.-smooth((u-.77)/.23));run=.04*dt
    return locals()
