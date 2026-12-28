from scene import *
bank=curve((-1,.06),(0,-.25),(.95,-.48),(2.03,.08),(2.8,.41),(3.92,-.39),(4.32,-.56),(5.14,-.1),(5.89,-.48),(6.8,.18),(7.48,.74),(8.5,.34),(9.14,-.21),(10.0,-.56),(10.61,-.25),(11.51,-.42),(12.4,.12),(13.28,.62),(14.2,.14),(15,-.19),(16,.25),(17.4,.60),(18.63,-.12),(19.84,-.67),(21,-.32))
dist=curve((0,2.32),(1.2,2.95),(2.91,3.62),(4.27,2.96),(5.6,2.6),(6.95,3.88),(8.14,4.35),(9.88,2.94),(10.81,2.58),(12.22,3.37),(13.7,2.54),(14.39,2.71),(15.56,3.6),(17,3.21),(18.15,2.58),(19.3,4.7),(20.25,8.1))
az=curve((0,-.042),(1.6,.04),(2.8,.04),(4.12,-.08),(5.38,.05),(6.9,.12),(8.2,-.085),(9.76,.06),(10.44,.03),(11.34,-.12),(12.85,.21),(14.36,-.12),(15.85,-.23),(17,.03),(18,.37),(19.5,-.07),(20.4,-.15))
el=curve((0,.155),(1.48,.103),(2.5,.2),(3.7,.31),(5.4,.13),(6.4,.162),(7.65,.152),(9.3,.21),(10.46,.13),(11.97,.34),(13.3,.31),(14.8,.16),(16.6,.1),(18.37,.47),(19.75,.19),(20.3,.09))
def basis(fwd,b):
    right=unit(np.cross([0,1,0],fwd))
    up=np.cross(fwd,right)
    return np.column_stack([right*cos(b)+up*sin(b),up*cos(b)-right*sin(b),fwd])
def frame(t):
    target=pos(t)
    tangent=unit(pos(t+.005)-pos(t-.005))
    f=basis(tangent,0)
    roll=bank(t)+.032*sin(t*8)+.012*sin(t*21)
    pitch=.135+.038*cos(t*3.1)+.043*sin(t*1.7)
    rot=basis(unit(tangent+f[:,1]*pitch+f[:,0]*(.047*sin(t*3.51))),roll)
    d=dist(t)
    eye=target+f@unit(v([az(t),el(t),-1]))*d
    shake=.0024+.004*(smooth(2,3,t)-smooth(5.2,5.9,t)+smooth(9.5,10.2,t)-smooth(10.4,11.,t))
    r=bank(t-.28)*.31+.018*sin(t*5.93)+shake*sin(22*t)
    zoom=.462+.062*(smooth(1.,2.6,t)-smooth(5.5,6.8,t))-.066*(smooth(6.,7.3,t)-smooth(8.,9.9,t))+.062*(smooth(9.1,10.5,t)-smooth(11.,12.2,t))-.075*smooth(18.35,20,t)
    lead=.13+.19*smooth(1.84,.0,t)+.064*cos(1.84*t)+.12*(smooth(5.1,6.5,t)-smooth(7.91,9.52,t))+.08*smooth(14.2,15.4,t)
    aim=target+f@v([d*(.026*sin(3.1*t)+shake*(sin(t*25)+.47*sin(t*48))),d*(zoom*lead+shake*(cos(t*29)+.52*sin(t*44))),0])
    look=basis(unit(aim-eye),r)
    pr=np.zeros((4,4))
    pr[0,0]=.5625/zoom;pr[1,1]=1/zoom;pr[2,2]=1;pr[2,3]=-.30;pr[3,2]=1
    view=np.eye(4);view[:3,:3]=look.T;view[:3,3]=-look.T@eye
    late=t>=13.3
    scale=(.73 if late else .715)+.34*(zoom-.46)-.26*abs(r)
    shift=v([.5+.245*look[0,2]+.085*late,(.367 if late else .44)-(.14 if late else .27)*look[1,2]])
    tilt=-r*1.52
    shift[1]=np.clip(shift[1],.5*scale*(1+.78*abs(tilt)),1-.5*scale*(1+.78*abs(tilt)))
    solar=v([.742,.177])-shift
    solar=solar/v([scale*.756,-scale])
    solar=v([[cos(tilt),-sin(tilt)],[sin(tilt),cos(tilt)]])@solar+.5
    return dict(vp=pr@view,eye=eye,rot=rot,target=target,basis=look,zoom=zoom,time=t,scale=scale,shift=shift,tilt=tilt,solar=solar)
