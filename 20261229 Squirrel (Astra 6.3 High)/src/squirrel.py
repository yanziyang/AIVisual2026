from mesh import *
red=v(.52,.125,.025);auburn=v(.31,.053,.013);cream=v(.94,.73,.46);brown=v(.108,.026,.014)
dark=v(.024,.008,.006)
def animal():
    s=Mesh(739)
    s.b=1
    def suit(n):
        x,y,z=n.reshape(-1,3).T
        return mix(red*.84,cream,ease(.76,.94,z-.03*y)[:,None]).reshape(n.shape)
    s.ball(O,[.426,.589,.45],suit,res=36,hair=(38500,.086,-Y-.35*Z,.007))
    s.b=2
    s.ball(O,[.365,.553,.37],suit,res=40,hair=(42500,.073,-Y,.0065))
    s.b=3
    def color(n):
        x,y,z=n.reshape(-1,3).T
        v1=ease(.17,.75,y+.16*abs(x))[:,None]
        base=mix(red*1.1,auburn,v1*.83)
        base=mix(base,cream,ease(-.16,-.38,y-.08*z+.075*np.cos(x*6))[:,None])
        return base.reshape(n.shape)
    def shape(n):
        n[...,0]*=1-.15*n[...,1]-.13*np.maximum(n[...,2],0)**3
        n[...,2]+=.16*np.maximum(n[...,2],0)**4*(.2-n[...,1])
        return n
    def comb(n):
        return n*v(.8,.5,0)-Z+v(0,-.045,0)
    s.ball(O,[.433,.414,.479],color,res=64,hair=(112000,.046,comb,.0043,.13),warp=shape)
    for h in [-1,1]:
        s.ball(v(.117*h,-.128,.37),[.166,.14,.168],cream*.97,res=30,hair=(14500,.03,v(h*.63,-.38,-.8),.003))
    s.ball(v(0,-.233,.386),[.136,.081,.113],cream*.83,hair=(4200,.022,-Y,.003))
    for i,h in enumerate([-1,1]):
        ang=.655*h;A=ry(ang)
        pos=v(.269*h,.055,.363)
        for depth,sz,col in [(-.036,[.159,.162,.073],v(.43,.136,.036)),(-.023,[.144,.146,.078],brown),(-.013,[.132,.139,.081],dark)]:
            s.b=4+i
            s.ball(Z*depth,sz,col,res=32,hair=(2400,.023,v(h*.28,.35,-.63),.003) if depth==-.036 else None)
        s.b=4+i
        s.ball(O,[.123,.13,.092],dark,k=2,res=44)
        s.b=54+i
        arc=np.linspace(-1,1,24)
        s.tube(np.stack([arc*.124,.025*arc**2-.011,.046-.041*arc**2],-1),.012*(1.-.86*abs(arc)),dark,m=8)
        s.b=3
        # guard hairs and whiskers
        for j in range(17):
            t=np.linspace(0,1,10)
            p=v(h*s.rng.uniform(.09,.18),s.rng.uniform(-.17,-.09),.483)
            end=v(h*s.rng.uniform(.29,.53),s.rng.uniform(-.16,.11),s.rng.uniform(-.24,.08))
            s.tube(p+t[:,None]*end+np.sin(t*pi)[:,None]*v(0,.032,.041),.0023*(1-t*.96),cream*.82 if j%3==0 else brown*.63,m=4)
        arc=np.linspace(0,1,16)
        s.tube(v(0,-.16,.529)+arc[:,None]*v(.119*h,-.011,.007)+np.sin(arc*pi)[:,None]*v(0,-.035,0),.007*(1-.85*arc),dark)
        s.b=6+i
        def ear(n):
            n[...,0]*=1-.36*n[...,1]
            return n
        s.ball(v(0,.155,0),[.133,.22,.082],auburn*.76,res=28,hair=(9800,.07,Y,.004),warp=ear)
        s.ball(v(0,.164,.042),[.094,.171,.055],v(.40,.105,.06),res=32,hair=(3300,.027,Y,.003),warp=ear)
        rng=s.rng
        roots=rng.normal(size=(2400,3))*v(.036,.019,.028)+v(0,.328,0)
        s.coat(roots,unit((roots-v(0,.27,0))*v(1,.4,1)),brown*1.2,.158,v(.14*h,1,-.42),.0034,.094)
        s.b=3
    s.b=48
    s.ball(O,[.085,.055,.06],v(.126,.035,.023),k=3,res=32,warp=lambda n:n*np.stack([1+.37*n[...,1],n[...,0]*0+1,n[...,2]*0+1],-1))
    for h in [-1,1]:
        s.ball(v(.045*h,-.006,.052),[.022,.014,.012],dark,A=rz(h*.3))
    # A continuously skinned brush. Two tones of dark guard hair over a gold undercoat.
    s.b=8
    def tuft(t,a):
        n=np.stack([np.cos(a),np.sin(a),a*0],-1)
        radius=.05+.331*np.sin(t*pi*.98)**.67*(.6+.93*t)
        radius*=1-.86*ease(.89,1,t)
        p=Z*(t[...,None]*3.28)+n*radius[...,None]
        c=mix(auburn,red,(.2+.8*t[...,None]))
        c=mix(c,cream,ease(.75,1.03,t[...,None])*.86)
        return p,n,c
    def bind():
        d=s.data[-1];d[:,13]=8+np.clip(d[:,2]/3.28,0,.99999)*23
        d[:,:3][:,2]=0
    u,t=coords(96,48)
    s.add(*tuft(t,u*tau),0,grid(96,48));bind()
    for j in range(2):
        count=[74000,46000][j];r=s.rng
        t=r.random(count);a=r.random(count)*tau
        p,n,c=tuft(t,a)
        c*=r.lognormal(-.1,.32,(count,1))
        if j:c=mix(c,cream,r.random((count,1))**5*.84)
        s.coat(p,n,c,[.361,.516][j]*(.57+.6*t[:,None]),Z,[.011,.0065][j],.22);bind()
    s.export('hero')
    s=Mesh(104)
    for i,h in enumerate([-1,1]):
        s.b=32+i*4
        s.ball(O,[.122,.722,.129],red,res=22,hair=(7300,.052,Y,.005))
        s.b+=1
        s.ball(O,[.089,.646,.096],red*.86,res=22,hair=(9000,.05,Y,.004))
        s.b+=1
        s.ball(v(0,0,.015),[.101,.057,.117],auburn*1.08,res=21,hair=(5400,.033,Z,.0038))
        for j in range(4):
            u=j-1.5;L=.15-.024*abs(u)
            p=v(.043*u,-.005,.067)
            a=p+v(.012*u,.001,L*.69);b=a+v(.009*u,-.037,L*.34)
            s.tube([p,a,b],[.027,.022,.014],auburn*.77,m=12)
            s.tube([b,b+v(.003*u,-.012,.023),b+v(.003*u,-.042,.03)],[.014,.01,.001],brown*.65,m=9)
    s.export('hands')
    s=Mesh(332)
    for i,h in enumerate([-1,1]):
        s.b=40+4*i
        s.ball(O,[.216,.79,.244],red*.89,res=29,hair=(17400,.068,Y,.006))
        s.b+=1
        s.ball(O,[.115,.702,.113],red*.79,res=22,hair=(5600,.068,Y,.006))
        s.b+=1
        s.ball(v(0,0,.075),[.113,.079,.249],auburn*1.25,hair=(4300,.04,Z,.005))
        for j in range(4):
            p=v(.051*(j-1.5),-.01,.24)
            s.tube([p,p+Z*.104,p+Z*.158-Y*.016,p+Z*.169-Y*.062],[.034,.023,.011,.001],brown,m=9)
    s.export('hind')
def nut():
    s=Mesh(456);s.b=50
    def shape(n):
        n[...,[0,2]]*=1+.184*n[...,1:2]
        n[...,1]-=.08*ease(-.95,-1,n[...,1])
        return n
    s.ball(O,v(.188,.263,.188),v(.65,.201,.035),4,res=68,warp=shape)
    s.ball(v(0,.151,0),[.215,.138,.215],v(.218,.073,.019),5,res=35)
    for j in range(8):
        a0=-.326+j*.229
        N=max(6,int(36*cos(a0)))
        for i in range(N):
            a=i*tau/N+j*2.4
            p=v(.207*sin(a)*cos(a0),.151+.131*sin(a0),.207*cos(a)*cos(a0))
            s.ball(p,[.024,.041,.015],v(.302,.125,.043)*s.rng.uniform(.65,1.16),5,A=ry(a)@rx(.36-a0)@rz(.35),res=6)
    s.tube([v(0,.262,0),v(.017,.325,0),v(.068,.363,.009),v(.073,.37,.009)],[.028,.019,.017,.001],brown,5,13)
    s.export('nut')
if __name__=='__main__':
    animal();nut()
