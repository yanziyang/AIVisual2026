"""A blue skimmer. Geometry spans the head, eyes, thorax, ten abdominal rings,
jointed legs and four independently articulated membrane wings."""
from shape import *
def smooth(x):
    x=np.clip(x,0,1)
    return x*x*(3-2*x)
def hover(t):
    a=max(0,31.76-t)
    b=max(0,t-33.66)
    return A([.076+.403*a*a-.334*b*b+.029*sin(4*t),-.068-.168*a*a+.37*b*b+.022*cos(3*t),.084+.105*a+.168*b+.017*cos(t*5)])
def dragon(m,t):
    if t<29.4 or t>35.8:return
    pos=hover(t)
    yaw=2.48+.38*sin(3.1*t)+.54*smooth((t-31.8)/.91)
    f=vec(yaw);r=vec(yaw-pi/2)
    green=A([.019,.529,.501])
    blue=A([.023,.409,.714])
    indigo=A([.04,.117,.151])
    def p(x,y=0,z=0):
        return pos+.001*(f*np.asarray(x)[...,None]+r*np.asarray(y)[...,None]+Z*np.asarray(z)[...,None])
    m.blob(pos,[.013,.0071,.0074],indigo,17,12,19,yaw)
    m.blob(p(12),[.0062,.0075,.005],indigo,17,13,19,yaw)
    for i in range(10):
        x=-7-i*7.28
        end=p(x-7.28,0,1.9+i*.46)
        start=p(x,0,1.44+i*.46)
        m.rod(start,end,.004-i*.00018,.0034-i*.00014,indigo,17,13)
        m.rod(start,start+(end-start)*.82,.0041-i*.00018,.0036-i*.000147,blue if i<8 else green,17,13)
    for s in [-1,1]:
        m.blob(p(13,s*4.7,1.2),[.0052,.0045,.00475],green*.79,17,12,18)
        m.blob(p(1,s*4.2,3.7),[.009,.0032,.0034],green,17,11,16,yaw)
        for j in range(3):
            x=6-j*5.
            mid=p(x+6-j*5,s*7.6,-6)
            m.rod(p(x,s*4.5,-3),mid,.00069,.00044,indigo,17)
            m.rod(mid,p(x+6,s*5,-13+j),.00047,.00018,indigo,17)
        for j in [0,1]:
            u,v=uvgrid(37,13)
            b=2*v-1
            k=t*tau*7.7+j*1.61
            beat=.17+.47*sin(k)
            length=[67.,63.][j]
            w=(.05+sin(u*pi)**.49)*(7.4+j*2.4)*(1+.135*sin(u*11.))
            x=4-8*j+u*(13-28*j)+w*b
            d=4+u*length
            z=3.+d*sin(beat)+u*u*6.3*cos(k)+b*w*.44*cos(k)+1.5*sin(b*pi)
            wing=p(x,s*d*cos(beat),z)
            m.surface(wing,[.24,.72,.815],18,u,b)
            for i in range(0,len(wing)-3,3):
                m.rod(wing[i,-1],wing[i+3,-1],.00041,.00038,indigo,17,4)
            m.rod(wing[28,-1],wing[32,-1],.00114,.00091,[.42,.19,.043],17,5)
