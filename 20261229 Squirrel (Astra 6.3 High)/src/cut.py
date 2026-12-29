from stage import *
from skyblue import butterfly
HERO=['hero','hands','hind']
SET=['arch','grove','woods','air','water','hills']
def env(z):
    return (['log0'] if z<55 else [])+(['log1'] if z>24 else [])+SET
def camera(eye,target,lens,ap,sun,b,center,width,names,focus=None,roll=0):
    if focus is None:focus=target
    return eye,target,lens,np.linalg.norm(eye-focus),ap,roll,unit(sun),b,center,width,names
def opening(t):
    b=pose(t,'start')
    f=b[3,:3,3]
    a=.82-.92*ease(0,4.8,t)
    target=mix(v(-.21,1.36,.18),f+v(-.085,.026,.129),ease(0,3.8,t))
    eye=target+ry(a)@v(0,-.22+.36*ease(0,4.5,t),5.19-2.14*ease(0,4.5,t))
    return camera(eye,target,.475,.053,v(-.57,.63,-.62),b,target,2.95,HERO+env(0),mix(b[5,:3,3],b[4,:3,3],ease(2.35,3.2,t))+Z*.071)
def acorn(t):
    b=pose(t,'start');p=b[50,:3,3]
    u=(t-4.5)/3
    eye=p+ry(.54-.76*u)@v(0,.39-.257*u,-2.53+.77*u)
    fly=ease(5.34,6.94,t)
    q=p+v(.022+.76*fly+.23*sin(fly*6),.304+.65*fly+.045*sin(24*t)*fly,-.048-.36*fly)
    butterfly(b,t,q,ry(-.49)@rx(-.31+.27*fly),1,.77)
    return camera(eye,p+v(.057,.143-.123*fly,.014),.437,.028,v(.86,.62,-.35),b,p,1.56,['nut','blue']+env(62),mix(q,p-Z*.128,ease(5.21,6.31,t)))
def race(t):
    z=1+(t-7.5)*4.05-.81*sin((t-7.5)*tau/4.5)*ease(12,11.1,t)+.53*sin((t-15.5)*tau/2.5)*ease(15.5,15.91,t)
    phase=(z-.12)/2.258
    return z,phase
def side(t):
    z,phase=race(t)
    b=pose(t,'run',z,phase)
    f=track(z)+v(0,.68,-.32)
    u=(t-12)/3.5
    eye=f+v(-5.75-.75*sin(u*pi),1.43-.76*u,2.17-3.44*u)
    return camera(eye,f,.566,.058,v(.67,.64,.32),b,f,4.73,HERO+env(z),b[3,:3,3],-.061*sin(u*pi))
def pov(t):
    z,phase=race(t)
    flight=ease(17.68,18.99,t)
    fall=ease(23.5,25.17,t)
    reach=ease(27.29,29.8,t)
    if t>=18:
        z=43.525+3.56*(t-18)
    if t>=23:
        z=52.16+3.89*(t-23.5)-.893*max(t-25.26,0)**2
        if t>=24.85:z=60.96-1.0662*max(0,26.674-t)**2
        phase=(z-.12)/2.258
    leap=ease(17.71,18.21,t)*ease(25.11,24.73,t)
    land=pulse(t,24.75,.162)
    run=(1-leap)*(1-ease(25.83,26.68,t))
    f=phase*tau
    yaw=.069*sin(t*3.6)*run
    a=track(z)
    eye=a+v(.034*sin(f)*run,.906+.054*cos(f)*run-.22*land-.18*reach,0)
    eye[1]+=flight*1.72*(1-fall) if t<23 else 0
    if t>=23:eye[1]+=1.915*(1-fall)
    target=track(z+3.62)+v(.11*sin(t*4)*run,.29+.063*sin(f-.65)*run,0)
    target[1]+=.96*flight-.78*fall
    if t>=23:target[1]-=.29*(1-fall)
    target=mix(target,track(62)+v(.04,.275,0),ease(25.08,26.48,t))
    b=pose(t,'run',z,phase)
    pickup=ease(28.91,30.17,t)
    nut,orient=prize(t)
    nut+=v(-.016,.236,-.11)*pickup
    b[50]=mat(nut,orient@rx(-.16*pickup))
    for i,h in enumerate([-1,1]):
        a=32+4*i
        direction=facing(z)
        swing=cos(f+i*.81)
        wrist=eye+direction@v(.334*h,-.545+.088*swing,.548+.16*swing)
        wrist=mix(wrist,eye+v(.411*h,-.508+.035*sin(11*t+i),.713+.063*cos(t*5+i)),leap)
        grasp=nut+v(h*(.235+.123*(1-ease(28.09,28.99,t))),-.079,-.161)
        wrist=mix(wrist,grasp,ease(27.18+.27*i,28.96+.05*i,t))
        elbow=eye+v(.273*h,-.465,.012)
        b[a]=mat(Y*-93);b[a+1]=seg(elbow,wrist)
        b[a+2]=mat(wrist,direction@ry(h*(.112-.665*reach))@rx(-.075-.24*leap-.38*reach)@rz(-h*(.24+.84*leap+1.09*reach)))
    names=['hands']+(['nut'] if z>38 else [])+env(z)
    if t<12:
        q=track(z+2.74+.905*sin(3.2*t)+3.72*ease(10.7,12,t))
        q+=v(.77*cos(3.61*t),.996+.23*sin(6.8*t)+.071*sin(t*34),0)
        butterfly(b,t,q,ry(.54*cos(2.6*t))@rx(-.56)@rz(.56*sin(t*3.6)),1,1.27)
        names.insert(0,'blue')
    target+=Y*pickup*.259+v(.038*sin(t*4.1),.022*cos(t*6.3),0)*ease(26,27,t)*(1-pickup)
    lens=1.01+.12*leap-.334*reach
    focus=mix(eye+Z*3.46,nut-Z*.129,ease(25.3,26.65,t))
    return camera(eye,target,lens,.016-.009*reach-.007*leap,v(.61,.52,.66),b,track(z+2),5.14-3.96*reach,names,focus,yaw+.144*leap*sin(t*2.19)-.087*land)
def flight(t):
    u=(t-19)/4.5
    z=47.085+5.075*u
    b=pose(t,'fly',z,u,1.61+.58*sin(pi*u))
    f=b[3,:3,3]
    target=mix(b[1,:3,3],f,.22)
    eye=target+ry(-.36+.91*u)@v(-5.57,.78+1.07*cos(pi*u),1.89)
    return camera(eye,target,.532+.058*sin(pi*u),.065,v(.82,.49,.34),b,target,4.12,HERO+env(z),f,-.138+.29*u)
def ending(t):
    b=pose(t,'end',61.64)
    base=track(61.64)
    u=(t-30.5)/5.5
    target=base+v(.056,1.38-.134*u,.21)
    eye=target+ry(-.81+.79*u)@v(0,.097-.65*u,3.79+2.36*u)
    end=ease(33.36,35.28,t)
    point=b[48,:3,3]+v(2.86*(1-end),.071+(1-end)*(.372+.317*sin(t*8)),.054+.69*(1-end))
    butterfly(b,t,point,ry(-1.1)@rx(-.21),1,.706)
    target+=Y*(.09+.33*end)
    eye+=Y*(.077+.42*end)-Z*end*.8
    focus=mix(b[4,:3,3]+Z*.064,point,ease(34.87,35.66,t))
    return camera(eye,target,.465-.184*end,.053,v(.65,.48,-.73),b,target,3.61,HERO+['nut','blue']+env(62),focus)
cuts=[0,4.5,7.5,12,15.5,19,23.5,30.5,36]
scenes=[opening,acorn,pov,side,pov,flight,pov,ending]
def shot(t):return scenes[sum(t>=c for c in cuts[1:-1])]
