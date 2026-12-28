from flight import *
rng=np.random.default_rng(191)
scatter=rng.normal(size=(600,3))
random=rng.uniform(size=(600,4))
def particles(k,t,scene):
    u=t-cuts[k];out=[]
    cam=scene['cam'];eye=scene['eye']
    def add(p,r,style,alpha,seed=0,axis=(0,0,0)):
        if alpha>.004:out.append([*p,r,*axis,alpha,style,seed])
    for i,(P,R,heat,vapor) in scene['objs'].items():
        if i==2 and heat>0:
            tail=P+R@v(0,0,1.74)
            L=min(118,3+25*vapor*vapor)
            for j in range(210):
                z=(j/209)**1.53*L
                r=.13+.037*z
                pos=tail+R@v(.024*z*sin(.27*z),.017*z*sin(.39*z),z)
                add(pos,r*1.52,0,.42*heat*exp(-z*.014),j)
            add(tail,.64,1,heat)
            add(tail+R@v(0,0,1.65),.154,1,2.*heat,0,R@v(0,0,2.73))
            continue
        if i==2:continue
        if heat>0:
            for x in ([-1.,1.] if i==0 else [0.]):
                tail=P+R@v(x,0,8.45 if i==0 else 7.23)
                glow=heat*(1+.09*sin(137*t+x))
                add(tail,.92,1,.57*glow)
                add(tail+R@v(0,0,1.45),.46,2,.69*glow,1,R@v(0,0,2.36))
                add(tail+R@v(0,0,.51),.39,1,.68*glow,0,R@v(0,0,.84))
        for side in (-1,1):
            if vapor>0:
                for j in range(110):
                    z=(j/109)**1.57*52
                    x=side*(6.74 if i==0 else 4.86)
                    start=3.15 if i==0 else 4.55
                    p=P+R@v(x+.003*z*side,.14+.006*z*sin(t*4.-z*.46),start+z)
                    p[1]+=.0021*z*z*sin(t*2.3)
                    add(p,.041+z*.014,0,vapor*.43*exp(-.055*z),j,R@v(0,0,.24+.023*z))
                if i==0:
                    for j in range(23):
                        delta=random[j]
                        p=P+R@v(side*(2.14+2.22*delta[0]),.45,.37+delta[1]*2.)
                        add(p,.69,0,.067*vapor,j,R@v(0,0,2.44))
    if k==5:
        for j in range(12):
            dt=u-.13-.134*j
            if dt<0:continue
            def path(s):
                return v((1-2*(j%2))*(4+8*s),3*s*cos(j*12.17)-5*s*s,4+26*s)
            pos=path(dt)
            add(pos,.46,1,1.6*exp(-.95*dt),j)
            add(pos,.11,1,2.,j,path(dt)-path(dt-.033))
            for b in range(45):
                s=dt*.91*b/44.
                add(path(dt-s)+v(0,0,s*33),.12+.38*s,0,.34*exp(-s*3.-dt*.87),b)
    if k==6:
        # ballistic fragments, soot and multiple independently expanding fire lobes
        root=v(0,0,5.35)
        add(root,18+13*u,1,2.9*exp(-u*3.))
        for j in range(112):
            r,s,b,c=random[j];age=u-.32*r
            if age<0:continue
            expansion=1-exp(-age*3.3)
            pos=root+scatter[j]*v(4.9,4.4,6.6)*expansion+v(0,age*2.74,age*2)
            radius=(2.+s*6.1)*sqrt(expansion)+age*1.18
            add(pos,radius,3,max(.01,1.25-age*.29-.29*b),j)
        for j in range(220):
            r,s,b,c=random[j]
            vel=unit(scatter[j])*v(23,21,27)*(.55+1.64*r)+v(0,3,-5)
            def path(d):return root+vel*(1.-exp(-d*1.12)) +v(0,-3.44*d*d,0)
            pos=path(u)
            if j<20:
                for a in range(36):
                    d=u*a/36.
                    add(path(d),(.24+.92*c)*(1+u-d),4,.53*exp(-u*.57),j+a)
            add(pos,.027+.089*b,5,.91,j,vel*.007)
            if c<.8:add(pos,.08+.096*r,1,2.4*exp(-.95*u),j,vel*.025*exp(-u*.64))
        for j in range(109):
            a=u*(j/108.)
            pos=v(a*1.6,-1.76*a*a,-8*a)+v(0,0,1.74)
            add(pos+scatter[j]*.42,1.7+1.74*(u-a),3,1.1*exp(-(u-a)*1.44),j)
    if not out:return
    a=np.array(out,'f')
    return a[np.argsort(a[:,:3]@cam[:,2])].copy()
