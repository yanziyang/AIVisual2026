from mesh import *
def track(z):
    return np.stack([.72*np.sin(z*.235)+.32*np.sin(z*.46),.37*np.sin(z*.49)+.53*np.sin(z*.17),z],-1)
def way(z):return unit(track(z+.1)-track(z-.1))
def facing(z):return ry(atan2(*way(z)[[0,2]]))
def prize(t):
    return track(62)+v(.04,.282,0),ry(.51)@rz(-.29)
def pulse(t,k,width):return exp(-((t-k)/width)**2)
def pose(t,mode,z=0,phase=0,stretch=0):
    b=np.tile(np.eye(4),(72,1,1))
    run=mode in ('run','fly')
    final=mode=='end'
    f=phase*tau
    breath=sin(t*5.1)
    frame=mat(track(z),facing(z))
    if mode=='fly':
        frame=mat(track(z)+Y*stretch,ry(.05)@rx((phase-.5)*.86))
    bob=.064*cos(f) if run else .017*breath
    if run:
        lean=1.45+.19*sin(f)
        hip=v(0,.64+bob,-.56)
        chest=v(0,.662-bob,.128)
        skull=v(0,.78-bob,.734)
        aim=ry((-.21 if mode=='fly' else 0)+.044*sin(t*6))@rx(.061+.061*cos(f))
    else:
        hip=v(0,.613,-.227)
        lean=.49+.03*breath
        chest=v(0,1.075+bob,.021)
        peek=ease(.6,1.6,t)-ease(2.7,3.3,t)
        a=ease(1.25,1.54,t)-ease(2.26,2.57,t)
        nod=.107*peek
        yaw=.46-.49*a-.59*ease(2.95,3.32,t)
        roll=.16*a-.08*pulse(t,3.6,.57)
        if final:
            eat=ease(31.5,32.2,t)-ease(33.49,34.1,t)
            nod=.18*eat+.016*eat*sin(t*41)-.08*ease(33.5,34.5,t)
            yaw=.1+.47*ease(33.95,34.35,t)-.31*ease(34.6,35.27,t)
            roll=-.157*ease(34.2,34.8,t)
        skull=v(yaw*.135,1.626+bob-nod*.41,.313+nod*.48)
        aim=ry(yaw)@rx(nod-.075)@rz(roll)
    b[1]=mat(hip,rx(.3 if not run else 1.36))
    b[2]=mat(chest,rx(lean))
    head=b[3]=mat(skull,aim)
    blink=sum(pulse(t,k,.055) for k in (1.23,3.37,3.63,19.62,31.36,34.02,35.26))
    if final:blink+=.966*ease(32.25,32.48,t)*ease(33.8,33.57,t)
    for i,h in enumerate([-1,1]):
        b[i+4]=head@mat(v(.269*h,.055,.363),ry(h*.655),v(1,max(.036,1-blink),1-.19*blink))
        b[54+i]=head@mat(v(.269*h,.055,.363),ry(h*.655),max(.00001,ease(.66,.95,blink)))
        b[i+6]=head@mat(v(.248*h,.288,-.071),ry(h*.39)@rx((-.97 if run else -.255)-.28*pulse(t,1.51+i*.15,.074)+.065*sin(t*8+i))@rz(-.23*h))
    b[48]=head@mat(v(0,-.073+.007*sin(t*28),.527+.009*sin(t*28)))
    # Bend the tail with a chain of equal arc-length sections
    pos=hip+v(0,-.09,-.285)
    for i,u in enumerate(np.linspace(0,1,24)):
        angle=.13+3.17*u+.18*sin(t*4-u*4)
        if run:angle=.18+.52*sin(f-u*4.8)
        if mode=='fly':angle=.39*sin(t*1.9-u*6)+.28
        yaw=.13*sin(t*3-5*u)+(.58 if not run else 0)
        orient=ry(yaw)@rx(angle-pi)
        b[8+i]=mat(pos,orient)
        pos=pos+orient[:,2]*(3.28/23)
    nut=v(.016,.989+.038*breath,.737)
    if final:
        nut+=v(.017*sin(t*8),.19*eat+.012*sin(t*41)*eat,.068*eat)
        b[50]=mat(nut,rz(-.23+.14*sin(t*6))@rx(.25+eat*.57))
    for i,h in enumerate([-1,1]):
        a=32+4*i;f1=f+h*.47
        shoulder=chest+v(.256*h,.117,.1)
        toe=nut+v(.193*h,-.067,.01)
        elbow=chest+v(.337*h,-.235,.18)
        paw=ry(-h*.45)@rx(-.32)@rz(h*1.35)
        if not final:
            toe=v(.11*h,1.03+bob+.044*sin(7*t+i),.572)
            paw=ry(-h*.38)@rx(.84)@rz(h*1.05)
        if run:
            shoulder=chest+v(.224*h,0,.195)
            toe=v(.242*h,.096+.35*max(0,-sin(f1))**1.37,.596+.525*cos(f1))
            elbow=mix(shoulder,toe,.48)+v(.065*h,.015,-.22*max(0,-sin(f1)))
            paw=rx(.24+.78*max(0,-sin(f1)))
            if mode=='fly':
                toe=v(.333*h,.562+.071*sin(t*2+i)-.072,1.324-.052*i)
                elbow=mix(shoulder,toe,.5)+v(.018*h,-.14,0);paw=ry(.19*h)@rx(.17)
        b[a]=seg(shoulder,elbow);b[a+1]=seg(elbow,toe);b[a+2]=mat(toe,paw)
        a=40+4*i
        thigh=hip+v(.267*h,-.014,0)
        knee=v(.322*h,.33,.123)
        ankle=v(.289*h,.091,-.23)
        foot=ry(.31*h)
        if run:
            ankle=v(.245*h,.115+.337*max(0,sin(f1))**1.55,-.811-.56*cos(f1))
            knee=mix(thigh,ankle,.42)+v(.043*h,-.086,.38)
            foot=rx(.24+1.3*max(0,sin(f1)))
            if mode=='fly':
                ankle=v(.3*h,.525+.11*sin(t*2+i),-1.22)
                knee=mix(thigh,ankle,.36)+v(.03*h,-.146,0)
                foot=rx(2.68)
        b[a]=seg(thigh,knee);b[a+1]=seg(knee,ankle);b[a+2]=mat(ankle,foot)
    b[1:56]=frame@b[1:56]
    if not final:b[50]=mat(*prize(t))
    return b
