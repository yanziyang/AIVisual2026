from garden import *
from dragon import dragon
# Screen time maps to physical time, with a high speed camera at the impact.
def clock(t):
    if t<6:return t
    if t<10.5:return 6+(t-6)*.27
    if t<13:return 7.215+(t-10.5)*.094
    if t<17.5:return 7.45+.049*(t-13)+.0041*(t-13)**2
    return 7.753525+(t-17.5)
def phase(t):
    return (clock(t)-7.45+.30)%2.14-.30
def track(t,k):
    q=clock(t)
    angle=[.428*q+.69+.11*sin(q*1.52),-.557*q+2.14+.18*sin(q),.793*q-1.87+.134*sin(2*q),.351*q+3.74+.076*sin(q*.9)][k]
    x=[.537,.41,.222,.558][k]*cos(angle)+.026*sin(angle*3+1.5*k)
    y=[.47,.319,.205,.466][k]*sin(angle)+.024*sin(angle*2+k)
    return xyz(x,y,[-.071,-.122,-.071,-.085][k]+.012*cos(q*1.9+k))
def fish(m,t,k,detail=False):
    q=clock(t)
    length=[.351,.323,.248,.292][k]
    o=track(t,k)
    f=unit(track(t+.001,k)-track(t-.001,k))
    s=unit(np.cross(Z,f))
    up=np.cross(f,s)
    tail=q*[7.71,8.71,10.31,8.37][k]+k*1.3+.31*sin(3*q+k)
    def point(a,b=0,h=0):
        a,b,h=np.broadcast_arrays(a,b,h)
        bend=(.006+.136*a**2.65)*sin(7.7*a-tail)+(.29 if k!=1 else -.37)*(a-.36)**2
        roll=.094*sin(2.75*q+k)
        return o+length*((.394-a)[...,None]*f+(b+bend-h*roll)[...,None]*s+(h+b*roll+.009*cos(a*6-tail*.5))[...,None]*up)
    u,v=uvgrid(55,42)
    a=u*.805
    w=np.interp(a,[0,.012,.04,.1,.16,.235,.32,.415,.53,.627,.725,.805],[.017,.04,.058,.079,.094,.105,.106,.094,.069,.045,.026,.018])
    h=np.interp(a,[0,.02,.07,.136,.2,.29,.39,.54,.64,.75,.805],[.012,.038,.066,.092,.108,.127,.126,.092,.064,.04,.027])
    side=w*sin(v*tau); height=h*cos(v*tau)-.012*exp(-a*27)
    m.surface(point(a,side,height),[.946,.902,.803],10+k,a,v,wrap=True)
    ivory=A([1.,.914,.754]);gold=A([1.,.56,.072]);orange=A([1.,.261,.028])
    fin=[ivory,orange,gold,ivory][k]
    u,v=uvgrid(20,40)
    b=v*2-1
    end=.947+.124*abs(b)**1.3-.07*abs(b)**9
    if detail:end=.945+.137*abs(b)**1.8-.049*abs(b)**12+.007*sin(b*31)*b
    a=.753+(end-.753)*u
    m.surface(point(a,.032*u*sin(3*b+tail),b*(.026+u**.95*.134)),fin,14,u,v)
    u,v=uvgrid(18,25)
    for sign in [-1,1]:
        for x,wid,extent in [(.215,.078,.108),(.50,.047,.065)]:
            a=x+.048*v+u*(.043+.093*v+.041*sin(pi*v)**.6+.005*sin(44*v))
            b=wid+extent*u*(1-.81*v**2+.104*sin(pi*v)+.048*sin(31*v))*(.84+.15*sin(tail*.7+sign))
            h=-.024+u*(.035*cos(pi*v)+.029*sin(tail*.69+sign))
            if detail:
                b=b*(.75 if x>.4 else .966)
                h=-.044-.045*u+.058*cos(3.14*v)*u+.044*sin(tail*.75+sign)*u+.007*cos(6.3*v)*sin(3.*u)
                h-=.016 if x>.4 else 0
                a+=.029*(u-.5*v)
            m.surface(point(a,sign*b,h),fin,14,u,v)
        eye=point(.096,sign*.069,.032)
        for dist,r,col,mat in [(0,.018,[.81,.52,.176],15),(.009,.0158,[.024,.019,.014],15),(.017,.0036,[1,1,.98],16)]:
            m.blob(eye+length*(s*sign*dist+(.011*up+.003*f if mat==16 else .007*up if dist>0 else 0)),length*r,col,mat,9,14)
        if detail:
            m.blob(eye+length*(sign*s*.024+.011*up+.002*f),length*.00381,[1.,1.,1.],16,8,12)
            m.blob(point(.036,sign*.046,.031),length*.0038,[.22,.085,.033],15,7,10)
            # An arc of thin, reflective tissue at the edge of the operculum
            angle=np.linspace(.91,2.59,22)
            x=.187-.062*(angle-1.65)**2
            arc=point(x,sign*(.081+.208*(x-.096))*sin(angle),(.095+.23*(x-.15))*cos(angle))
            for i in range(len(arc)-1):
                m.rod(arc[i],arc[i+1],.00048,.0005,[.393,.175,.121],15,5)
        m.rod(point(.006,.021*sign,-.017),point(.056,.057*sign,-.044),.00083,.00024,ivory,15)
        m.rod(point(.056,.057*sign,-.044),point(.115,.07*sign,-.052),.00031,.00012,ivory,15)
    m.surface(point(.31+.374*v+.062*u,.006*u*sin(v*12+tail),.124-.079*v+.069*u*sin(pi*v)**.42),fin,14,u,v)
    if detail:
        m.surface(point(.582+.132*v+.064*u,.006*u*sin(9*v+tail),-.074+.029*v-.055*u*sin(pi*v)**.56),fin,14,u,v)
        m.blob(point(.009,0,-.021),length*A([.016,.025,.009]),[.924,.453,.29],15,10,19,np.arctan2(f[1],f[0]))
    m.blob(point(.003,0,-.012),length*A([.012,.023,.011]),[.924,.508,.281],15,8,12,np.arctan2(f[1],f[0]))
def leaf(t):
    u=t-27.1
    a=max(-3.5,min(0,u))
    d=max(0,u)
    return A([.18-.11*a+.13*sin(a*3)-.036*d,.092+.118*a-.08*sin(a*2)-.019*d,.0045-a*.174+.0019*sin(t*3)])
def action(t):
    m=Mesh()
    for k in range(4):fish(m,t,k)
    q=clock(t)
    maple(m,A([.524-.026*sin(q),.277+.067*cos(q*.53),.004]),.078,2.05+q*.18,[.935,.277,.019],.021,.074)
    maple(m,A([-.503+.035*cos(.8*q),-.323+.071*sin(.54*q),.004]),.065,-q*.13,[.96,.57,.026],.044,.061)
    a=min(0,t-27.1)
    if t>=24:maple(m,leaf(t),.093,.7+.17*t+2.87*a,[.88,.082,.009],-.042+.62*sin(5*a),.119)
    dragon(m,t)
    return m.data()
def drops(t):
    m=Mesh()
    dt=phase(t)
    age=(dt+.251)%2.14
    r=.002+.0113*(age/2.14)**2.3
    u,v=uvgrid(84,132)
    a=(u-.5)*(pi-.001);b=v*tau
    rr=r*(cos(a)*(.92-.36*sin(a))+.32*exp(-((a-1.45)/.38)**2))
    p=DRIP+xyz(rr*cos(b),rr*sin(b),r*(1.34*sin(a)-.95)+.002)
    m.surface(p,[1,1,1],20,u,v,-1,True)
    if -.251<=dt<.006:
        d=dt+.251
        center=DRIP-Z*(.024+4.765*d*d)
        stretch=1+.23*cos(d*75)*exp(-d*6)
        m.blob(center,[.0125/sqrt(stretch),.0125/sqrt(stretch),.0125*stretch],[1,1,1],20,88,136)
    if .029<dt<.26:
        for i in range(17):
            a=i*2.4
            d=dt-.036-.012*sin(a*2)
            z=.009+d*(.474+.254*sin(i*13.7))-4.905*d*d
            if z>.003 and d>0:
                m.blob(DRIP*[1,1,0]+vec(a)*(.022+d*(.23+.082*sin(i)))+Z*z,.00145+.00069*cos(i*17),[1,1,1],20,9,15)
        d=dt-.108
        z=.034+.613*d-4.905*d*d
        if z>0 and d>0:
            m.blob(DRIP*[1,1,0]+Z*z,[.0054,.0054,.0073],[1,1,1],20,28,38)
    return m.data()
