"""Floating maple insert and garden-wide finishing pass."""
import render,shot,life
from render import *
from dragon import smooth
def flutter(t):
    if t>=27.1:return leaf(t)
    a=t-27.1
    return leaf(t)+A([.015*sin(5*a),.01*sin(2.3*a),.029*sin(3.6*a)])
def maple_pass(t):
    m=Mesh()
    for k in range(4):fish(m,t,k)
    q=clock(t)
    maple(m,A([.524-.026*sin(q),.277+.067*cos(q*.53),.004]),.078,2.05+q*.18,[.935,.277,.019],.021,.074)
    maple(m,A([-.503+.035*cos(.8*q),-.323+.071*sin(.54*q),.004]),.065,-q*.13,[.96,.57,.026],.044,.061)
    a=min(0,t-27.1)
    gain=smooth(-a/.42)
    phase=.7+.17*t+gain*(2.73*a+.33*sin(3.1*a)-.067)
    lift=gain*(.54*sin(4.12*a+.25)+.28*cos(3.6*a))
    # The blade rolls across its spine, changing the apparent width of the lobes.
    v=Mesh()
    maple(v,A([0.,0.,0.]),.093,0,[.88,.082,.009],-.042,.119)
    data,idx=v.data()
    roll=gain*(-.19+.47*cos(3.52*a-.21)+.36*sin(6.18*a+.4))
    x=vec(phase)*cos(lift)+Z*sin(lift);y=vec(phase+pi/2)
    z=np.cross(x,y)
    rot=A([x,cos(roll)*y+sin(roll)*z,z*cos(roll)-sin(roll)*y])
    p=data[:,:3]
    p[:,2]+=gain*.006*cos(44*p[:,0]+5*a)*sin(35*p[:,1])
    p[:]=p@rot+flutter(t)
    data[:,3:6]=data[:,3:6]@rot
    v,i=m.data()
    return np.vstack([v,data]),np.hstack([i,idx+len(v)]).astype('i')
def focus(t,aspect=16/9,mirror=False,shift=(0,0),jitter=(0,0)):
    if not 24<=t<30:return camera(t,aspect,mirror,shift,jitter)
    vp,eye,r,b=camera(t,aspect,mirror,shift,jitter)
    pos=flutter(t)
    if mirror:pos[2]*=-1
    r=(vp@np.r_[pos,1])[3]
    return vp,eye,r,b*.46
def lens(t):
    if not 24<=t<30:return oldlens(t)
    c,a,e,r,fov,ap=oldlens(t)
    u=(t-24)/6
    r-=.37*(1-smooth(u*1.91))
    a-=18*(1-smooth(u*2.))
    e+=17*(1-smooth(u*2.16))
    return c,a,e,r,fov,ap
oldlens=shot.lens
def init(w):
    shot.lens=lens
    render.camera=focus
    render.action=maple_pass
    return Render(w,w*9//16,4096)
if __name__=='__main__':
    if '--final' in sys.argv:
        r=init(2560)
        folder=Path('work/leaf')
        folder.mkdir(exist_ok=True)
        tic=time.perf_counter();count=0
        for i in range(576,720):
            f=folder/f'{i:04d}.png'
            if f.exists():continue
            im=r.frame((i+.5)/24,48).resize((1920,1080),Image.Resampling.LANCZOS)
            part=f.with_suffix('.part')
            im.save(part,format='PNG',compress_level=2)
            os.replace(part,f);count+=1
            print(time.strftime('%H:%M:%S'),i,round((time.perf_counter()-tic)/count,2),flush=True)
    else:
        r=init(960)
        for i in [576,581,587,592,599,605,611,618,625,633,641,647,651,663,713]:
            r.frame((i+.5)/24,3).save('work/leaf%d.jpg'%i,quality=95)
