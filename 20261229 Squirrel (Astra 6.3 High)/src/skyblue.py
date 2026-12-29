from mesh import *
def build():
    m=Mesh(412);m.b=51
    ink=v(.009,.009,.014)
    m.ball(O,[.018,.019,.109],ink)
    m.ball(Z*.083,[.025,.025,.026],ink)
    for h in (-1,1):
        m.tube([Z*.091,v(h*.023,.036,.122),v(h*.056,.054,.161)],[.0024,.0014,.0023],ink,m=5)
        for j in range(3):
            a=v(0,-.014,j*.037-.023)
            m.tube([a,a+v(.057*h,-.007,0),a+v(h*.036,-.032,.016)],[.002,.002,.001],ink,m=4)
    for i,h in enumerate((-1,1)):
        m.b=52+i
        for j in range(2):
            u,t=coords(18,56)
            angle=mix(-.206,1.09,u) if not j else mix(-1.264,.15,u)
            length=(.324 if not j else .222)*(.61+.39*np.sin(u*pi)**.47+.036*np.sin(u*27+j))
            x=np.cos(angle)*length*t;z=np.sin(angle)*length*t
            y=.017*np.sin(t*pi)*np.sin(u*pi)-.027*z+j*.003
            p=np.stack([h*x,y,z],-1)
            tex=np.stack([u,t,u*0+j],-1)
            m.add(p,rings(p),ink,13,grid(18,56),tex)
    m.export('blue')
def butterfly(b,t,p,A,rate=1,scale=1):
    a=mix(.51+.77*sin(40.8*t*rate),.98+.13*sin(14*t),ease(35.13,35.44,t))
    b[51]=mat(p,A,scale)
    for i,h in enumerate((-1,1)):b[52+i]=b[51]@mat(O,rz(h*a))
if __name__=='__main__':build()
