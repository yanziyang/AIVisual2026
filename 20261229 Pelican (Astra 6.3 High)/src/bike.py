from form import *
chrome=mat("d8edee",.2,.88)
nickel=mat("8598a4",.32,.85)
brass=mat("ffb74e",.24,.78)
black=mat("212236",.57,0,5)
rubber=mat("1c2531",.47,0,5)
white=mat("ffebbf",.6,0,5)
enamel=mat("059b9b",.235,.28,7)
paint=mat("37c3bb",.25,.22,7)
wine=mat("a13218",.46,0,5)
leather=mat("753121",.4,0,5)
crank=v([-.115,0,.49])
rear=v([-.93,0,.48])
front=v([.93,0,.48])
seat=v([-.34,0,1.33])
grip=v([.545,.372,1.57])
def bicycle(g):
    for j,P in enumerate((rear,front)):
        with g.part('wheel'+str(j)):
            g.ring(P,Y,.425,.055,rubber,112,24)
            g.ring(P,Y,.412,.052,white,112,22)
            g.ring(P,Y,.383,.032,black,112,12)
            g.ring(P,Y,.368,.023,chrome,112,12)
            for side in [-1,1]:
                g.ring(P+Y*.049*side,Y,.425,.003,leather,112,6)
                g.ring(P+Y*.046*side,Y,.395,.003,brass,112,6)
                g.ring(P+Y*.019*side,Y,.363,.005,enamel,112,6)
                p=P+Y*side*.048
                g.rod(p-.004*Y,p+.004*Y,.056,nickel,32)
                g.ring(p,Y,.049,.009,chrome,32,8)
                for i in range(14):
                    a=(i+.25*side)*tau/14
                    d=ry(a)@I;d=d[:3,0]
                    p1=p+.044*ry(a+(-1)**i*.62)[:3,0];p2=P+d*.35
                    g.rod(p1,p2,.0026,chrome,6,caps=False)
                    g.rod(p2-.019*d,p2,.0053,nickel,7,caps=False)
                    g.egg(p1,.005,brass,n=6)
            for a in [.82,pi+.82]:
                d=ry(a)[:3,0]
                g.egg(P+.27*d,(.026,.011,.058),mat("ff9c19",.24,0,4),ry(a),16)
            g.rod(P-Y*.09,P+Y*.09,.032,chrome,28)
            g.rod(P+.35*Z,P+.314*Z,.005,black)
            g.rod(P+.316*Z,P+.309*Z,.006,brass)
        with g.part('frame'):
            for s in [-1,1]:
                g.rod(P-Y*.015,P+Y*.119*s,.016,nickel,18)
                g.rod(P+Y*.08*s,P+Y*.103*s,.033,enamel,20)
                g.rod(P+Y*.104*s,P+Y*.125*s,.023,chrome,6)
                g.egg(P+Y*.126*s,(.012,.006,.012),brass,n=12)
            # Hand rolled mudguards, with gold piping and twin stays
            a=np.linspace(-.4 if j else -.93,1.96 if j else 1.39,76)[:,None,None]
            b=np.linspace(-1.24,1.24,14)[:,None]
            d=np.cos(a)*Z+np.sin(a)*X
            q=P+d*(.475+.075*np.cos(b))+Y*(.075*np.sin(b))
            g.grid(q,enamel,wrap=False)
            g.tube((P+d*.551)[:,0],.005,brass,8,ref=Y)
            for s in [-1,1]:
                g.tube(q[:,0 if s==-1 else -1],.006,chrome,8,ref=Y)
                for ang in ([1.74] if j else [-.81,1.24]):
                    g.rod(P+s*.088*Y,P+.5*(Z*cos(ang)+X*sin(ang))+s*.066*Y,.006,nickel,8)
            if not j:
                # rear red lens
                C=P+v([-.429,0,.325])
                g.egg(C,(.05,.06,.07),chrome,ry(.68))
                g.egg(C+v([-.022,0,.018]),(.043,.053,.059),mat("fa2314",.2,.1,4),ry(.68))
    with g.part('frame'):
        A=v([.818,0,1.008]);B=v([.737,0,1.291]);C=v([-.292,0,1.145])
        for a,b,r in [(crank,C,.039),(crank,A,.043),(C,B,.035),(A,B,.056)]:
            g.rod(a,b,r,enamel,24)
            for e,h in [(a,b),(b,a)]:
                d=unit(h-e);g.rod(e,e+d*.093,r*1.16,paint,22)
                for u in [.092,.109]:g.rod(e+u*d,e+(u+.007)*d,r*1.22,brass,22)
        g.tube([C-.10*Z,(.32,0,.97),A+.012*Z],.016,paint,steps=30)
        g.rod(C,seat,.027,chrome,20)
        for s in [-1,1]:
            P=rear+Y*.088*s
            for b in [crank+Y*.064*s,C+Y*.023*s]:
                g.rod(P,b,.018,enamel,14,.022)
            g.tube([front+s*.088*Y,(.875,s*.088,.55),(.817,s*.081,.94),A], [.02,.023,.029,.034],enamel,16,26)
            g.rod((.817,s*.081,.916),(.817,s*.081,.946),.031,brass,16)
            g.rod(C+.026*Y*s,C+Y*.045*s,.014,brass,8)
            g.tube([seat+(-.14,s*.112,-.02),seat+(0,s*.076,-.075),seat+(.18,s*.044,-.026)],.012,chrome,10,16)
            a=np.linspace(0,tau*4.5,64)
            g.tube(seat+np.stack((-.126+.03*np.cos(a),s*.108+.03*np.sin(a),-.089+.077*a/a[-1]),1),.007,chrome,7)
        g.egg(seat-.05*X,(.236,.194,.061),leather,n=32)
        g.egg(seat+.117*X,(.166,.085,.042),wine,ry(.06),28)
        g.egg(seat-.065*X+.018*Z,(.215,.19,.056),wine,n=32)
        for a in np.arange(8)*pi/7:
            g.egg(seat+(-.067-.213*sin(a),.19*cos(a),.012),.008,brass,n=10)
        g.rod(B,(.702,0,1.421),.033,chrome,24)
        for z in [1.306,1.386]:
            g.rod((.73,0,z),(.721,0,z+.021),.049,nickel,6)
        for s in [-1,1]:
            g.tube([(.703,0,1.418),(.716,.168*s,1.432),(.736,.28*s,1.532),(.685,.353*s,1.562),(.49,.38*s,1.57)],.02,chrome,16,32,ref=Z)
            d=unit(v([1.,-s*.079,-.032]))
            p=grip*(1,s,1)
            g.lathe(p,d,[(-.121,.001),(-.12,.028),(-.11,.038),(-.088,.041),(.068,.036),(.082,.045),(.092,.042),(.097,.001)],leather,24)
            for u in [-.109,.076]:g.lathe(p,d,[(u,.037),(u+.01,.042)],brass,18)
            for u in np.linspace(-.081,.057,9):
                g.ring(p+u*d,d,.039-.029*(u+.081),.0016,wine,18,6)
            g.tube([p+(.115,0,0),(.62,s*.33,1.49),(.83,s*.18,1.22),(.899,0,1.154),(.86,s*.049,.965)],.0055,black,9,26)
            g.rod(p+(.108,0,0),p+(.047,s*.028,-.096),.011,nickel)
        # spring bell
        p=v([.717,-.24,1.534])
        g.rod(p-.082*Z,p,.015,nickel)
        g.lathe(p,Z,[(-.016,.001),(-.009,.057),(.003,.058),(.027,.051),(.045,.032),(.048,.007)],brass,32)
        g.ring(p-.008*Z,Z,.057,.004,black,32)
        g.egg(p+.05*Z,.009,chrome,n=12)
        g.rod(p,p-.08*X,.006,nickel);g.egg(p-.082*X,.017,black,n=12)
        # headlight with fluted glass
        p=v([.966,0,1.228])
        g.rod(A,p,.016,chrome,12)
        g.lathe(p,X,[(-.135,.001),(-.115,.052),(-.06,.097),(-.01,.105),(.008,.104)],enamel,40)
        g.ring(p,X,.103,.011,chrome,44)
        g.egg(p,(.044,.098,.098),mat("ffdf99",.16,.2,4),n=40)
        for k in range(-4,5):
            l=.019*k
            g.egg(p+v([.035*sqrt(1-(l/.09)**2),l,0]),(.009,.004,.062*sqrt(1-(l/.09)**2)),mat("fff9d8",.24,0,4),n=10)
        g.rod(crank-.098*Y,crank+.098*Y,.074,enamel,36)
        g.rod(rear-.081*Y,rear-.064*Y,.082,nickel,36)
        for s in [-1,1]:
            a=crank+v([.02,-.108,s*.165]);b=rear+v([-.005,-.108,s*.078])
            g.rod(a,b,.009,black,8)
            for k in range(39):g.rod(blend(a,b,k/39),blend(a,b,(k+.77)/39),.0112,nickel,6,caps=False)
    with g.part('crank'):
        P=crank-.106*Y
        g.ring(P,Y,.155,.016,chrome,64)
        g.ring(P,Y,.168,.009,black,64)
        g.ring(P,Y,.134,.006,brass,64)
        for i in range(42):
            d=ry(i*tau/42)[:3,0]
            g.rod(P+.161*d,P+.176*d,.007,nickel,6,caps=False)
        for i in range(5):
            d=ry(i*tau/5)[:3,0];g.rod(P,P+.145*d,.014,chrome)
            g.egg(P+.132*d-.01*Y,.009,brass,n=10)
        for s in [-1,1]:
            p=crank+s*.14*Y;d=X*(-s)
            g.rod(crank,p,.039,chrome,24)
            g.rod(p,p+d*.239,.024,chrome,16,.018)
            g.egg(p,(.043,.018,.043),nickel)
            g.rod(p+d*.239,p+d*.239+.183*s*Y,.016,chrome,16)
    for s in [-1,1]:
        with g.part('pedal'+str(s)):
            g.block((0,0,0),(.148,.202,.036),rubber)
            for k in [-1,1]:
                g.block((k*.067,0,0),(.021,.21,.043),chrome)
                g.block((k*.08,0,0),(.01,.154,.029),mat("ff9905",.36,0,4))
            g.egg((0,s*.104,0),(.022,.007,.022),brass,n=16)
    g.commit('bike')

