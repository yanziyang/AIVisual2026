from life import *
from dragon import hover,smooth
def lens(t):
    # yaw measured from south, elevation above the pond. HFOV in degrees.
    q=clock(t)
    if t<6:
        u=t/6
        return A([-.033,.024,.048]),5+10*u,42+10*u,3.98-1.12*u,48,.82
    if t<10.5:
        u=(t-6)/4.5
        return DRIP+Z*(.014-.038*u),31-u*18,4-7*u,.475-.162*u,30,3.8
    if t<13:
        u=(t-10.5)/2.5
        a=phase(t)+.251
        return DRIP-Z*(.026+4.765*a*a),20+17*u,6+10*u,.228+.042*u,18+23*u,4.
    if t<17.5:
        u=(t-13)/4.5
        return DRIP*[1,1,0]+Z*(.006+.02*sin(pi*u)),58+38*u,19+24*u,.306+.38*u*u,38+5*u,2.54
    if t<24:
        u=(t-17.5)/6.5
        return track(t,0)*[.89,.89,.7],-39+52*u,63+17*u,1.245+.33*sin(pi*u),41,1.12
    if t<30:
        u=(t-24)/6
        c=leaf(t)
        k=min(0,t-27.1)
        c=c+A([-.091*sin(k*3),.056*sin(k*2),.009])
        return c,24-45*u,18+14*u,1.51-.48*u,38,2.58
    if t<35:
        u=(t-30)/5
        lock=smooth((t-30.22)/1.04)*smooth((34.94-t)/1.21)
        spot=leaf(t)*.55+track(t,2)*.4-Z*.047
        spot=spot*(1-lock)+lock*(.49*leaf(t)+.51*hover(t))
        return spot,8-39*u,78-21*u,1.12+.548*u-.49*lock,42,1.06
    u=(t-35)/5
    return A([.01,.021,.042]),-11+20*u,53-12*u,2.62+1.46*u,48,.91
def camera(t,aspect=16/9,mirror=False,shift=(0,0),jitter=(0,0)):
    c,a,e,r,fov,blur=lens(t)
    a,e=np.radians([a,e])
    right=vec(a)
    front=vec(a+pi/2)*cos(e)-Z*sin(e)
    up=np.cross(right,front)
    eye=c-r*front
    x,y=jitter
    offset=(right*x+up*y)*r*np.tan(np.radians(fov)/2)*blur*.0075
    eye+=offset
    shift=(shift[0]-x*blur*.0075,shift[1]-y*blur*.0075*aspect)
    if mirror:
        for val in [eye,front,up,right]:val[2]*=-1
    w=1/np.tan(np.radians(fov)/2)
    mat=np.eye(4)
    mat[:3,:3]=A([right,up,-front])
    mat[:3,3]=-mat[:3,:3]@eye
    near=.024;far=20
    proj=A([[w,0,shift[0],0],[0,w*aspect,shift[1],0],[0,0,-(far+near)/(far-near),-2*far*near/(far-near)],[0,0,-1,0.]])
    return proj@mat,eye,r,blur
def sunlight(t):
    a=min(1,max(0,(t-29)/11))
    a=a*a*(3-2*a)
    return unit(A([.45-.91*a,.32+.16*a,1-.52*a])),a
def sunmatrix(sun):
    x=unit(np.cross(Z,sun));y=np.cross(sun,x)
    mat=np.eye(4)
    mat[:3,:3]=A([x/1.94,y/1.94,-sun/4])
    return mat
