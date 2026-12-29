from action import *
cuts=[0,54,170,246,324,394,498,558,618,702,768]
def camera(t):
    f=floor(t*24+.5)
    shot=min(9,max(0,np.searchsorted(cuts,f,side='right')-1))
    u=(t*24-cuts[shot])/(cuts[shot+1]-cuts[shot])
    e=.43*u+.57*smooth(0,1,u)
    ap=.049;roll=0.;offset=-.16
    origin=track(t)
    if shot==0:
        # macro tracking the moving chainset
        aim=[-.179+.39*e,0,.499+.264*e]
        rel=[-.62+1.41*e,-1.68-.99*e,.328+.44*e]
        lens=24+6*e;ap=.028;roll=.053*sin(u*4.)-.041
    elif shot==1:
        az=-.386+1.04*e
        r=7.83-.71*e
        aim=[.211,0,1.585+.055*e]
        rel=[r*sin(az),-r*cos(az),1.034+1.157*e]
        lens=31.55+.29*e;roll=.039*sin(u*4.1-.96);ap=.079
    elif shot==2:
        az=.316-.384*u
        aim=[.971+.059*u,0,2.964+.028*e+.062*sin(7*u)]
        rel=[sin(az)*4.12,-cos(az)*4.12,2.876+.366*cos(5*u)]
        lens=28.17-3*e;roll=.046*sin(5*u);ap=.034;offset=-.461
    elif shot==3:
        az=1.396-.623*e
        aim=[.235,0,1.508+.19*u]
        r=6.4-.55*u
        rel=[sin(az)*r,-cos(az)*r,.781-.48*e]
        lens=38.78+2.*e;roll=-.087*sin(u*pi)-.043;ap=.049
    elif shot==4:
        # rising chase cam
        aim=[1.673+2.836*e,0,1.384-.57*u]
        rel=[-5.54-e*1.61,-2.666+2.212*e,3.96+3.66*e]
        lens=44.;roll=.073*sin(u*5.);offset=-1.-3.16*e
    elif shot==5:
        az=.673+1.153*e
        r=7.484-.972*sin(u*pi)
        aim=[.172,0,1.654+.134*sin(u*pi)]
        rel=[sin(az)*r,-cos(az)*r,.266+2.01*e]
        lens=36.34+.4*e;roll=.116*cos(pi*u);ap=.047;offset=-.536
    elif shot==6:
        # pull out to see the canal and both ends of the broken pier
        r=10.12+6.413*e
        rel=[-r*.4*e,-r,4.35+3.36*e]
        aim=[.84+2.4*u,0,1.234-1.473*e]
        lens=30.7;roll=-.098+.13*u;ap=.092
    elif shot==7:
        aim=[.373,0,1.642+.112*sin(pi*u)]
        rel=[2.317-3.73*e,-6.77-.53*e,.815+.397*sin(pi*e)-.21*e]
        lens=35.68;ap=.056;roll=-.065+.111*e
    elif shot==8:
        az=.295+.315*e
        aim=[.695+.033*u,0,2.928-.089*e+.113*smooth(.81,1,u)]
        rel=[sin(az)*4.03,-cos(az)*4.03,3.24-.45*e]
        lens=27.3-5.77*e;ap=.038;offset=-.547
    else:
        az=.874-.649*e
        r=7.22+5.04*e
        aim=[.117+.65*e,0,1.781-.38*e]
        rel=[r*sin(az),-r*cos(az),1.184+4.*e]
        lens=34.53;roll=-.061+.087*e;ap=.074
    eye=origin+rel
    p=origin+aim
    p+=v([.008*sin(5*t),0,.011*sin(t*3.2)])
    return eye,p,lens,roll,ap,np.linalg.norm(eye-p)+offset

