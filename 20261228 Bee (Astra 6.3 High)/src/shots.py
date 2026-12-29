from model import *
def sm(t):
    t=max(0,min(1,t));return t*t*(3-2*t)
def shot(t):
    bob=.067*sin(6.7*t)+.038*cos(10.1*t)
    pitch=.042*sin(7*t);yaw=.09*cos(2.84*t);bank=.04*sin(2*t)
    roll=.19*sin(t*2.8);land=0.;splash=t-20
    sun=unit(V(.94,.42,-.17))
    offset=V(0,.24,0)
    phase=t*2*pi*7.22+.43*sin(3.3*t)
    if t<4:
        world=0;u=t/4
        pos=V(-40+t*9,25+.65*sin(t*1.5)+bob,1.9*sin(t*1.24))
        angle=.27+u*1.26
        eye=V(cos(angle),.05+.31*u,sin(angle))*(3.96+1.57*u)
        offset=V(.11+.33*u,.094,0);fov=.49;ap=.039
        sun=unit(V(-.81,.62,-.36))
    elif t<7.5:
        world=0;u=(t-4)/3.5
        pos=V(-36+u*51,23-19*sm(u)+bob,3.06*cos(2*pi*u))
        pitch-=.5*sin(pi*u);yaw+=.34*sin(2*pi*u)
        eye=V(-5.2,.78+3.7*sin(pi*u),1.86*cos(pi*u))
        offset=V(1.,-.75*sin(pi*u)+.22,-.18);fov=.68;ap=.046
        bank=-.21*cos(2*pi*u);roll+=.42*cos(2*pi*u)
    elif t<11.5:
        world=0;u=(t-7.5)/4
        pos=V(-30+60*u,3.64+.72*sin(u*8.)+bob,1.25*sin(9*u))
        angle=1.73+1.02*sm(u)
        eye=V(cos(angle),.13+.22*cos(u*6),sin(angle))*(4.2+2*u)
        offset=V(.58,.23,0);fov=.61;ap=.084
        bank+=.13*sin(7*u)
    elif t<15.5:
        world=1;u=(t-11.5)/4
        pos=V(-17+u*32,3.8+1.52*cos(1.6*pi*u)+bob,1.06*sin(3*pi*u))
        yaw-=.32*cos(3*pi*u);pitch-=.24*sin(1.6*pi*u)
        roll-=.48*sin(3*pi*u)
        eye=V(-4.51,.76+.56*cos(7*u),1.59*cos(3*pi*u))
        offset=V(.58,.22,0);fov=.683;ap=.094
        bank+=.16*sin(3*pi*u)
    elif t<19:
        world=4;u=(t-15.5)/3.5
        pos=V(-13+u*24,3.24+.58*cos(7*u)+bob,.38*sin(8*u))
        eye=V(2.68-3.9*u,.2+.56*cos(6*u),4.08)
        offset=V(.36,.14,0);fov=.51;ap=.096
        sun=unit(V(.14,.48,-1))
    elif t<24:
        world=2;u=(t-19)/5
        splash=(t-19.94)*.31
        pos=V(-2.6+6.47*u,1.09-.37*sin(1.86*pi*u)+bob*.62,1.21+1.02*sin(pi*u))
        phase=19*2*pi*7.22+(t-19)*10.3
        eye=V(2.18-4.15*u,1.08+.62*u,4.29+1.05*sin(pi*u))
        offset=V(.57-.68*u-.51*sin(pi*u),.205,-.63);fov=.58;ap=.066
        sun=unit(V(-.37,.36,-1))
        pitch+=.18*sin(pi*u)
    elif t<27.5:
        world=2;u=(t-24)/3.5
        splash=1.31+u*2.26
        pos=V(-8+u*22,.94+sm(u)*3.56+bob,1.22*sin(5*u))
        eye=V(-4.32,.48+1.22*cos(4*u),2.25-3.1*u)
        offset=V(.29,.06,0);fov=.61;ap=.089
        pitch+=.24*sin(pi*u);bank+=.19*cos(u*5.)
        sun=unit(V(1,.34,-.22))
    else:
        world=3;u=sm((t-27.5)/5)
        land=sm((t-31.65)/1.14)
        pos=V(-.034-12.4*(1-u)**1.28,4.754+(1-u)*1.2+sin(u*pi)*.72+bob*(1-land),.57*sin(pi*u*2.1)*(1-land))
        pitch=pitch*(1-land)-.23*sin(u*pi*.88)-land*(.041+.023*sin(t*5.2))
        yaw*=1-land;roll*=1-land;bank*=1-land
        a=2.51-1.79*sm((t-27.5)/8.5)
        eye=V(cos(a),.17+.17*cos(t*.8),sin(a))*(6.4-2.77*u+1.66*sm((t-33)/3))
        offset=V(.79-.51*u,.06-.19*u,0);fov=.536;ap=.113-.047*u
        sun=unit(V(-.52,.57,-1.))
    return world,pos,rot(roll,yaw,pitch),pos+eye,pos+offset,bank,fov,ap,sun,phase,land,splash
