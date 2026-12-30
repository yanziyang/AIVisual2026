from mesh import *
def smooth(t,a,b):
    x=min(1,max(0,(t-a)/(b-a)));return x*x*(3-2*x)
def ramp(t,a,b):
    x=min(1,max(0,(t-a)/(b-a)));return (b-a)*x**3*(1-.5*x)+max(0,t-b)
def clock(t):return t-.72*(t-4.35)*exp(-((t-4.35)/.665)**2)-.89*(ramp(t,6.75,8.95)-ramp(t,11.65,13.55))
def run(t):
    s=clock(t);a=clock(16);b=clock(20.3)
    return 22*(s-ramp(s,a,b))
pad=run(21)
def train(t,j):
    start=4.35 if j==1 else 7.5
    return run(start)-j*(clock(t)-clock(start))*(45 if j==1 else 52)
def spline(rows):
    a=np.array(rows,float);ts=a[:,0];v=a[:,1:];dt=np.diff(ts)[:,None];sl=np.diff(v,axis=0)/dt
    mm=np.zeros_like(v)
    mm[1:-1]=np.where(sl[1:]*sl[:-1]>0,2*sl[1:]*sl[:-1]/(sl[1:]+sl[:-1]+1.e-20),0.)
    mm[0]=sl[0];mm[-1]=sl[-1]
    def f(t):
        i=max(0,min(len(ts)-2,np.searchsorted(ts,t)-1));u=max(0,min(1,(t-ts[i])/dt[i,0]));q=1-u
        return q*q*((1+2*u)*v[i]+u*dt[i]*mm[i])+u*u*((1+2*q)*v[i+1]-q*dt[i]*mm[i+1])
    return f
# x, height, pitch, bank, heading
pilot=spline([
(0,-.6,1.22,-7,-12,-8),(1.32,.27,.84,-12,18,6),(2.6,.38,1.53,-9,-13,4),
(3.68,-.55,1.13,-4,-6,1),(4.48,-.37,.97,-11,14,-5),(5.35,-.1,1.39,-10,-6,0),
(6.32,.055,1.67,-5,13,-4),(7.2,-.06,1.3,-8,-17,3),
(8.42,.065,.91,-6,31,-8),(9.76,.194,.73,2,55,-12),(11.15,.055,.85,4,30,-5),
(12.35,-.047,1.23,-11,-25,6),(13.31,.008,1.55,-13,9,-2),(14.36,-.02,1.1,-6,-10,2),
(15.37,.38,.63,-7,24,-11),(16.45,-.52,1.3,2,-27,9),(17.72,.19,1.79,15,13,1),
(18.72,.13,1.14,9,-6,-12),(19.6,-.05,.79,4,4,0),(20.29,0,.881,0,0,3),
(20.96,0,.52,0,0,0),(21.28,0,.407,0,0,0),(21.39,0,.389,0,0,0),(21.59,0,.407,0,0,0),
(22.02,0,.407,0,0,0),(22.6,0,.407,2,-3,-7),(23.26,0,.407,0,0,-3),(24,0,.407,0,0,-3)])
# azimuth from rear, range, rise, camera roll, framing offsets and vertical angle
lens=spline([
(0,-51,1.62,.32,-5,-.05,.015,37),(1.3,-21,1.98,.18,7,.16,.01,40),
(2.83,7,2.55,.67,-4,.03,.115,42),(3.84,-10,1.87,.29,-9,.245,.038,44),
(4.56,-22,1.4,.08,5,.065,.012,44),(5.46,-86,1.53,-.09,7,0,.04,37),
(6.44,-158,1.77,.21,-5,-.135,.058,38),(7.28,-175,2.11,.29,-9,-.432,.112,41),
(8.65,-193,1.565,.045,5,-.042,-.031,43),(10.56,-194,1.516,-.15,11,-.055,-.047,45),
(11.86,-181,1.513,-.135,3,.08,-.014,42),(12.95,-162,1.78,.12,-13,.095,.09,42),
(14.24,-172,2.4,.36,4,0,.045,40),(15.4,-168,1.88,.23,11,-.08,.022,41),
(16.77,-210,1.89,-.206,-13,.067,.064,36),(17.78,-236,2.75,-.47,-6,.08,.05,35),
(19.02,-209,2.36,.16,5,0,-.15,34),(20.74,-156,1.91,.29,1,0,-.024,32),
(21.7,-145,1.7,.14,0,0,.034,31),(23.05,-163,1.76,.118,-2,0,.047,31),
(24,-169,1.735,.113,0,0,.047,31)])
def plan(t):
    s=clock(t);x,z,p,b,h=pilot(t);f=1-smooth(t,20.25,21.26)
    x+=f*.009*sin(7*s);z+=f*.025*sin(6.4*s)
    p+=f*1.3*sin(8*s);b+=f*1.7*sin(11*s);h+=f*1.8*sin(7*s)
    pos=V(x,run(t),z)
    root=pose(pos,R(p,b,h))
    a,d,dz,r,ox,oz,fov=lens(t);a=radians(a)
    across=V(cos(a),sin(a),0)
    shake=f*(.002+.009*sum(exp(-((t-u)/.32)**2) for u in [4.44,7.55,12.95,14.37]))+.009*exp(-((t-21.36)/.11)**2)
    eye=pos+V(d*sin(a),-d*cos(a),dz)+shake*V(cos(s*33),sin(s*22),sin(s*31))
    aim=pos+across*ox+V(0,0,oz)+shake*V(sin(s*38),0,cos(s*29))
    return root,eye,aim,r,fov
def cast(t):
    root=plan(t)[0];s=clock(t)
    yield 'body',root
    flutter=(1-smooth(t,18,21))*(-17+4*cos(29*s))+10*sin(37*(t-21.3))*exp(-max(t-21.3,0)*4)*smooth(t,21.18,21.3)
    yield 'whip',root@pose((-.109,-.108,.206),R(-flutter,5*cos(17*s)))
    for j in [-1,1]:
        spin=1-smooth(t,21.31,22.75)
        pod=root@pose((j*.512,0,.006),R((-16+2*sin(s*7+j))*(1-smooth(t,16,19)),j*sin(s*9)*3*spin))
        yield 'fan'+str(j),pod
        yield 'rotor',pod@pose(rot=R(0,0,j*360*32*(s-ramp(t,21.31,22.75))))
        leg=root@pose((j*.143,0,-.222+max(0,.407-root[2,3])))
        if t>21.52:leg=pose((j*.143,pad,.185))
        yield 'foot',leg
if __name__=='__main__':
    print('pad',pad)
    for t in np.arange(0,24,.5):
        root,e,*_=plan(t);print('%5.1f pos %6.1f cam %5.2f %5.2f relative train noses %5.1f %5.1f'%(t,run(t),e[0],e[2],train(t,1)-run(t),train(t,-1)-run(t)))
