from model import *
def rx(t):
    c,s=cos(t),sin(t)
    return v([1,0,0],[0,c,-s],[0,s,c])
def ry(t):
    c,s=cos(t),sin(t)
    return v([c,0,s],[0,1,0],[-s,0,c])
def rz(t):
    c,s=cos(t),sin(t)
    return v([c,-s,0],[s,c,0],[0,0,1])
def sat(a):return max(0,min(1,a))
def ramp(a,b,t):
    u=sat((t-a)/(b-a));return u*u*(3-2*u)
def mix(a,b,u):return a+(b-a)*u
def basis(dir,roll=0):
    z=unit(-dir);x=unit(np.cross(v(0,1,0),z));y=np.cross(z,x)
    return np.stack([x,y,z],axis=1)@rz(roll)
def view(rot,eye):
    a=np.eye(4);a[:3,:3]=rot.T;a[:3,3]=-rot.T@eye;return a
cuts=[0,3.5,5.5,8.5,11,13,16,20.25,24]
def sequence(t,k):
    u=t-cuts[k];a=u/(cuts[k+1]-cuts[k])
    objs={};zero=v(0,0,0);I=np.eye(3)
    def plane(i,p=zero,r=I,h=1.,vap=0):
        objs[i]=(p,r,h,vap)
    aim=zero;roll=0;f=1.05;shake=1.;g=.5;drift=.02;terrain=0
    if k==0:
        # chase camera falls behind
        j=ramp(2.42,3.65,u)
        eye=v(12+6*a-11*j,4+3*sin(a*pi)-6*j,-29+23*a+29*j)
        aim=v(0,.4,-1.8+1.6*a)
        plane(0,zero,rx(.048)@rz(.24-.99*ramp(.26,3.42,u)),1.17,.72)
        f=.945-.27*j;roll=-.28*a;g=.49-.19*a
    elif k==1:
        eye=v(-11.,15.-9*a,-11.+24*a)
        plane(1,zero,rx(-.1)@rz(-.34+.86*a),1.12,.84)
        terrain=1;roll=-.34+a*.91;f=.7+.153*a;drift=.22
    elif k==2:
        eye=v(-8+11*a,4.9-2.6*a,16+12*a)
        enemy=v(11-34*a,7.1+1.8*a,-87+22*a)
        plane(1,enemy,rz(-.65+.8*a),1.13,.84)
        plane(0,zero,rx(.064)@rz(.31*sin(5*a)-.19),1.15,1)
        aim=v(-.3-1.5*a,2.5,-4)
        f=.77+.25*a;roll=.18*sin(a*5);g=.65-.21*a
    elif k==3:
        # release from below, motor lights after separation
        j=ramp(.29,1.27,u);b=max(0,u-1.15)
        missile=v(.48,-.71-2.85*j,-1.-.52*j-22*b*b)
        eye=v(9.-3*a,-4.8-1.4*a,-5+13*a)
        aim=v(.2,-.8-2.26*j,-1.4-7*b*b)
        plane(0,zero,rz(-.035),1.,.34)
        if u>.24:plane(2,missile,I,ramp(1.13,1.19,u),b)
        f=.72+.19*a;roll=.19-.41*a;shake=1+3*exp(-((u-1.22)/.21)**2);g=.27+.31*a
    elif k==4:
        eye=v(4.8-3.8*a,1.44,1.+6*a)
        target=v(-8+4*a,3,-115+58*a)
        plane(2,zero,rz(6*a),1.,2.)
        plane(1,target,rz(.88-.61*a),1.09,.7)
        aim=v(.0-.47*a,.21,-.1-4*a);terrain=1;f=.81+.27*a;roll=.33-.71*a;shake=1.55
    elif k==5:
        eye=v(16.+12*a,6+5*a,24.-31*a)
        aim=v(0,.2,4.+4*sin(pi*a))
        plane(1,zero,rx(-.05)@rz(.72-1.48*a),1.08,1.)
        plane(2,v(-3*(1-a),1.2*(1-a),7.+87*(1.-a)),rx(-.014)@ry(-.034),1.,2.)
        f=.956-.21*sin(a*pi);roll=-.21*a;g=.31+.34*a
    elif k==6:
        # compressed time at impact
        eye=v(37+30*a,9+18*a,-9+34*a)
        d=max(0,u-.06)
        wreck=v(1.6*d,-1.76*d*d,-8*d)
        aim=wreck*.74+v(0,1,2)
        plane(1,wreck,rx(-.13-.41*d)@rz(-.75-2.46*d),.0,.0)
        f=.94-.35*ramp(0,2,u);shake=1.+15*exp(-u*3.8);roll=.04-.42*a;g=.65-.36*a
    else:
        b=ramp(.32,3.71,u)
        eye=v(-17.+18*b,6+9*sin(pi*a),-11+27*b+42*b**4)
        plane(0,zero,rx(.09+.32*b)@rz(-.33+1.61*sin(a*pi)),1.23,1.)
        f=.76+.15*b;roll=.29*sin(a*pi);g=.45-.29*a
        aim=v(0,.5-2*b,-.84);shake=1.1
    wobble=v(sin(11*t)+.45*sin(37*t)+.22*cos(78*t),.81*sin(13*t)+.36*cos(32*t)+.31*sin(66*t),0)
    cam=basis(aim-eye,roll+.004*shake*sin(17*t))@rx(.0021*shake*wobble[1])@ry(.0023*shake*wobble[0])
    proj=v([f*2,0,0,0],[0,f*32/9,0,0],[0,0,-1.0001,-.24],[0,0,-1,0])
    return dict(cam=cam,eye=eye,vp=proj@view(cam,eye),f=f,region=g,terrain=terrain,pan=(a-.5)*drift,objs=objs)
