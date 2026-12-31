"""High-resolution insert. Continuous pendant, capillary bridge and free drop."""
import render
from render import *
from dragon import smooth
def bead(t):
    m=Mesh()
    dt=clock(t)-7.199
    s=smooth((dt+.113)/.113)
    b=smooth((dt+.059)/.059)
    if dt<0:
        r=.002+.0113*((dt+2.14)/2.14)**2.3
        u,v=uvgrid(106,152)
        a=(u-.5)*(pi-.001);theta=v*tau
        cap=.0125*1.23
        R=.0125/sqrt(1.23)
        rad=r*(cos(a)*(.92-.36*sin(a))+.32*exp(-((a-1.45)/.38)**2))
        h=r*(1.34*sin(a)-.95)+.002
        # The lower bulb becomes round while the stem above it thins.
        blend=smooth((dt+.157)/.147)
        rad=rad*(1-blend)+R*cos(a)*blend
        h=h*(1-blend)+(cap*sin(a)-.024)*blend
        m.surface(DRIP+xyz(rad*cos(theta),rad*sin(theta),h),[1.,1.,1.],20,u,v,-1,True)
    else:
        stretch=1+.23*cos(dt*75)*exp(-dt*6)
        m.blob(DRIP-Z*(.024+4.765*dt*dt),[.0125/sqrt(stretch)]*2+[.0125*stretch],[1,1,1],20,106,152)
    # Surface tension draws the bridge back onto the cut edge.
    u,v=uvgrid(65,80)
    a=tau*v
    h=.007-(.012+.009*s)*u
    throat=.0031*(1-.969*b)
    r=.0058*(1-u)**4+(.0047+.0007*s)*u**4+throat
    if dt<.0:
        taper=.39+.61*smooth((dt+1.32)/1.26)
        r*=taper
        h=h*(.53+.47*s)
        r*=1.-b*.82*exp(-((u-.47)/.196)**2)
    else:
        h=.007-(.01+.004*exp(-dt*85))*u
        r=.0057*sqrt(1-u*u)
    m.surface(DRIP+xyz(r*cos(a),r*sin(a),h),[1.,1.,1.],20,u,v,1,True)
    # Residual water on the underside and on the inner edge of the cane.
    for a,offset,r in [(-.19,.032,.0022),(.42,.012,.0016),(.67,.028,.00094),(-.47,.043,.0014),(.28,.061,.0023),(.64,.049,.0017),(-.29,.076,.0026),(-.62,.037,.00089)]:
        direction=SIDE*sin(a)-TOP*cos(a)
        o=MOUTH+direction*.055-B*(.015*cos(a)+offset)
        m.blob(o,[r*1.55,r,r*.88],[1,1,1],20,18,26,-.31)
    return m.data()
def init(w):
    render.drops=bead
    r=Render(w,w*9//16,4096)
    return r
if __name__=='__main__':
    if '--final' in sys.argv:
        r=init(2560)
        folder=Path('work/macro')
        folder.mkdir(exist_ok=True)
        tic=time.perf_counter();count=0
        for i in range(144,312):
            f=folder/f'{i:04d}.png'
            if f.exists():continue
            im=r.frame((i+.5)/24,56).resize((1920,1080),Image.Resampling.LANCZOS)
            part=f.with_suffix('.part')
            im.save(part,format='PNG',compress_level=2)
            os.replace(part,f);count+=1
            print(time.strftime('%H:%M:%S'),i,round((time.perf_counter()-tic)/count,2),flush=True)
    else:
        r=init(960)
        for i in [144,166,208,230,238,242,245,247,248,249,250,251,252,269,288]:
            r.frame((i+.5)/24,4).save('work/macro%d.jpg'%i,quality=95)
