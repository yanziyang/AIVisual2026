from bird import *
from bike import crank,seat,grip
# speed of the camera vehicle vs screen time
speed=CubicSpline([0,3,7,10,13,16.1,17.4,19,21,23,24,26,30,32],[4.7,4.83,4.88,5,6.18,7.33,2.33,1.81,2.8,4.73,5.75,5.25,4.47,4.6],bc_type='clamped')
dist=speed.antiderivative()
launch=16.45; land=24.24
A=float(dist(launch));B=float(dist(land))
def road(x):
    if x<A:return 1.04*max(0.,1.+(x-A)/7.)**2
    if x>B:return .36*max(0.,1.-(x-B)/5.)**2
    u=(x-A)/(B-A)
    return blend(1.04,.36,u)+sin(pi*u)*2.65
def path(t):
    return float(dist(t))
def cyclic(t,c,w):
    return exp(-((t-c)/w)**2)
def track(t):
    x=path(t)
    return v([x,.194*sin(t*1.28)+.094*cos(2*t),.5*(road(x-.93)+road(x+.93))])
def pose(t):
    center=track(t);x,y,z=center
    air=smooth(16.48,17.7,t)*smooth(24.35,23.31,t)
    ready=cyclic(t,16.11,.31);thud=cyclic(t,24.41,.144)
    power=cyclic(t,13.8,2.08)
    spin=x/.48
    c=spin/1.81
    nod=.019*cos(2*c-.4)
    roll=.031*sin(c-.428)+.041*sin(1.28*t)+.15*air*sin(t*1.71)
    a=-atan((road(x+.93)-road(x-.93))/1.86)-.09*air*cos(1.68*t)
    frame=T(center)@rz(.049*cos(t*1.28)+.028*cos(t*2+.37))@rx(roll)@ry(a)
    bob=.022*sin(2*c)+.009*cos(c)+.0019*sin(67*t)-.105*(ready+thud)
    body=frame@T(0,-.034*sin(c),bob)@pivot(seat,ry(.028*cos(c-.1)+.077*power+.15*(ready+thud)-.059*air)@rx(-roll*.56))
    mats={'world':I,'frame':frame,'body':body,'crank':frame@pivot(crank,ry(c))}
    for j in (0,1):
        mats['wheel'+str(j)]=frame@pivot([(-.93,.93)[j],0,.48],ry(spin))
    wink=max(cyclic(t,k,.058) for k in (2.4,5.52,7.39,9.88,11.01,14.62,16.37,20.23,24.39,26.01,28.64,28.89,30.2))
    wonder=cyclic(t,8.46,1.1)+cyclic(t,27.15,1.14)
    yaw=interp([(0,-.22),(3,-.08),(4.6,-.38),(5.43,-.38),(6.45,.06),(7.4,-.01),(8.46,-.36),(9.46,-.11),(10.4,-.02),(13,-.09),(15,-.06),(17,-.23),(19,-.48),(21,-.02),(23.7,-.15),(25,-.19),(26,-.1),(27.6,-.31),(28.36,-.34),(28.96,-.23),(29.36,-.49),(32,-.04)],t)
    nod+=interp([(0,-.07),(4,-.05),(5,.004),(7,-.01),(7.96,-.205),(8.9,.075),(9.8,-.09),(11,.035),(13.4,-.108),(16,.016),(17.71,-.12),(20,-.08),(22.2,.16),(23.77,.116),(24.56,-.177),(25.9,-.08),(26.83,-.19),(27.65,-.013),(28.27,-.004),(28.73,.08),(29.26,-.27),(30.34,-.07)],t)
    nod-=a*.58
    H=body@T(head)@rz(yaw+.023*sin(t*5))@ry(nod)@rx(.045*sin(t*3.6)-.16*wonder)
    mats['head']=H
    for i in range(4):mats['crest'+str(i)]=H@pivot([0,0,.3],ry(.055*sin(17*t+i)+.037*sin(9*t)-.061*power))
    jaw=.011+.062*cyclic(t,4.4,.74)+.132*cyclic(t,8.24,.57)+.152*cyclic(t,17.8,1.33)+.125*cyclic(t,29.41,.31)+.01*(1+sin(13*t))
    mats['pouch']=H@pivot([.1,0,-.1],ry(jaw))
    for s in (-1,1):
        k=str(s)
        p=v([.226,s*.337,.11])
        blink=1.-smooth(.033,.883,wink)
        eye=H@T(p)
        for j in [-1,1]:
            mats['lid'+k+'_'+str(j)]=eye@rz(s*.971)@ry(-j*(1.67*blink-.022))@S(.00001+.99999*smooth(.002,.179,wink))
        mats['eye'+k]=eye
        look=.084*sin(t*3.33)+.19*cyclic(t,7.89,.59)+.093*cyclic(t,26.5,.51)-.153*cyclic(t,28.06,.94)
        mats['gaze'+k]=eye@S(1.-.086*smooth(.17,.74,wink))@rz(s*(.73-.427*wonder)-.036+.19*cyclic(t,4.66,.73)*s)@ry(-look)
        mats['brow'+k]=H@T(.187,s*.316,.303+.056*wonder-.065*wink+.017*sin(7*t+s))@rz(-s*.77)@ry(.024+.21*power+.12*s*cyclic(t,27.72,.63))
        # Pedal platforms rotate at the axle. Analytic two-link knee bend.
        pedal=mats['crank']@T(crank+v([-.239*s,.235*s,0]))@ry(-c+.177*sin(c)*s)
        mats['pedal'+k]=pedal
        ankle=point(pedal,[-.103,0,.107])
        P=point(body,[-.274,.26*s,1.596])
        D=ankle-P;L=np.linalg.norm(D);D/=L
        e=unit(X-np.dot(X,D)*D)
        l1=.586;l2=.704
        h=(L*L+l1*l1-l2*l2)/(2*L)
        knee=P+D*h+e*sqrt(max(.001,l1*l1-h*h))+.047*s*Y
        mats['thigh'+k]=align(P,knee);mats['shin'+k]=align(knee,ankle)
        # Wing arcs blend from a grip constraint to flight
        free=smooth(16.3,17.96,t)*smooth(24.2,22.56,t)
        wave=smooth(29.14,29.86,t)*smooth(31.96,31.57,t) if s<0 else 0
        w=free+wave
        start=point(body,shoulder+[0,s*.297,0])
        gripworld=point(frame,grip*(1,s,1))
        elbow=blend(start,gripworld,.525)+frame[:3,:3]@v([-.025,s*.121,.122])
        flap=.101+.36*cos(3.53*(t-18.22))
        flight=body@T(shoulder+[0,s*.297,0])@rz(s*(1.62-.93*wave))@ry(-flap-.6*wave)@rx(-s*.75)
        joint=blend(elbow,point(flight,[.681,0,0]),w)
        tip=blend(gripworld,point(flight,[1.33,.16*s,.165*cos(t*3.53)+.305*wave]),w)
        def bone(p,q,length,twist):
            d=unit(q-p);f=unit(cross(Z,d))
            return basis(d,f,cross(d,f),p)@rx(twist)@S(np.linalg.norm(q-p)/length,1,1)
        mats['arm'+k]=bone(start,joint,.614,-s*w*1.08)
        mats['wrist'+k]=bone(joint,tip,.513,-s*w*1.16+.34*wave*sin(t*12))
        stretch=.0001+smooth(.04,.97,free)
        mats['primary'+k]=mats['wrist'+k]@S(stretch)
        mats['secondary'+k]=mats['arm'+k]@S(stretch)
    for j in (0,1):
        for i in range(63):
            f=i/62;u=f*(1.26-.263*j)
            z=.13*u+.092*sin(u*6.52-9*t+j)*u+.033*sin(u*14-15*t+2*j)*u-.173*j*u
            mats['tail%d_%d'%(j,i)]=body@T(-.46-u,-.19-.143*u+.069*sin(u*5-7*t)*u+.09*j,2.36+z)@ry(.23*cos(u*6.52-9*t+j))@rx(.38*sin(u*5-t*7))
    return mats

