import os,time,sys,argparse,subprocess
from pathlib import Path
from PIL import Image
import moderngl as gl
from mesh import *
from car import vehicle
from route import route,cuts
import world
os.chdir(Path(__file__).parent)
parser=argparse.ArgumentParser()
parser.add_argument('--w',type=int,default=960)
parser.add_argument('--spp',type=int,default=1)
parser.add_argument('--env',type=int,default=256)
parser.add_argument('--out',default='review')
parser.add_argument('--times',nargs='+',type=float)
parser.add_argument('--frames',nargs=2,type=int)
parser.add_argument('--span',type=int,nargs=2,default=[0,90])
parser.add_argument('--film',action='store_true')
parser.add_argument('--shutter',type=float,default=.49)
args=parser.parse_args()
base=Path(args.out);base.mkdir(exist_ok=True)
ctx=gl.create_standalone_context(require=430)
w=args.w;h=w*9//16
print(ctx.info['GL_RENDERER'],w,h,flush=True)
def source(f):
    common=Path('common.glsl').read_text()
    if args.film and args.span==[0,34]:
        common=common.replace('-.26,.168,-.9508','-.462,.235,-.855').replace('1.,.54,.24','1.,.59,.32')
    return '#version 430 core\n'+common+'\n'+Path(f).read_text()
def program(f,v='full'):return ctx.program(vertex_shader=source(v+'.vert'),fragment_shader=source(f+'.frag'))
def full(f):
    p=program(f);return ctx.vertex_array(p,[])
rain=ctx.vertex_array(program("rain","rain"),[])
geo=program('mesh','mesh');sky=full('sky');post=full('post');blur=full('blur');acc=full('acc')
def texture(f):
    a=Image.open(f+'.png');b=ctx.texture(a.size,len(a.getbands()),a.tobytes())
    b.build_mipmaps();b.anisotropy=4;return b
maps=[texture(x) for x in ('panels','lights','signs','noise')]
vol=ctx.texture3d((128,)*3,1,Path('fog.bin').read_bytes());vol.build_mipmaps()
def target(size,depth=False,dtype='f2'):
    a=ctx.texture(size,4,dtype=dtype);a.repeat_x=a.repeat_y=False
    return ctx.framebuffer([a],ctx.depth_renderbuffer(size) if depth else None)
def tex(f):return f.color_attachments[0]
env=target((3*args.env,2*args.env),True)
refl=target((w,h),True);main=target((w,h),True)
output=target((w,h),False,'f1');summ=target((w,h))
bl=[target((max(w>>i,2),max(h>>i,2))) for i in range(1,7)]
def setv(p,**kw):
    for k,v in kw.items():
        if k not in p:continue
        if type(v)==np.ndarray:
            if v.ndim==2:p[k].write(v.T.astype('f4').tobytes())
            else:p[k].value=tuple(v)
        else:p[k].value=v
def bind(p,**kw):
    for i,(k,v) in enumerate(kw.items()):
        if k in p:v.use(i);p[k].value=i
def trs(p=(0,0,0),R=np.eye(3)):
    a=np.eye(4);a[:3,:3]=R;a[:3,3]=p;return a
def camera(v,roll=0):
    z=unit(v);x=unit(np.cross(z,Y));y=np.cross(x,z)
    return np.stack([x,y,z],1)@rot(Z,roll)
class GPU:
    def __init__(self,a):
        v,i=a.arrays()
        self.v=ctx.buffer(v);self.i=ctx.buffer(i)
        self.vao=ctx.vertex_array(geo,[(self.v,'3f 3f 2f 3f 1f','position','normal','uv','tint','material')],self.i)
    def draw(self,p=(0,0,0),R=np.eye(3)):
        setv(geo,model=trs(p,R));self.vao.render()
    def free(self):self.v.release();self.i.release();self.vao.release()
car=GPU(vehicle());taxi=GPU(world.shuttle())
def plane(y,width,m):
    a=Mesh();a.quad((0,y,0),X*width,-Z*850,D,m);return GPU(a)
current=None
def load(z):
    global current,city,ground,floor,mascot,pad
    if z==current:return
    if current!=None:
        city.free()
        if floor:floor.free()
        if current==2:mascot.free();pad.free()
    current=z;ground=0.;floor=None
    if z==0:a=world.hall();floor=plane(0,29,ROAD)
    if z==1:a=world.alley();ground=-20;floor=plane(ground,30,ROAD)
    if z==2:
        a=world.alley(True);mascot=GPU(world.mascot());pad=GPU(world.plinth());ground=-16.;floor=plane(ground,78,WATER)
    if z==3:a=world.harbor();ground=0;floor=plane(0,350,WATER)
    if z==4:a=world.tunnel()
    if z==5:a=world.high()
    if z==7:a=world.works()
    if z==6:a=world.viaduct();floor=plane(0,13.12,ROAD)
    city=GPU(a);print('district',z,a.num,flush=True)
def stage(d,mode,eye,cam,fov,size,jit=(0.,0.)):
    kw=dict(passID=mode,eye=eye,cam=cam,res=size,jit=jit,fov=fov)
    ctx.enable_only(gl.DEPTH_TEST)
    setv(geo,**kw)
    bind(geo,panels=maps[0],lights=maps[1],signs=maps[2],noiseTex=maps[3],envMap=tex(env) if mode!=2 else maps[0],mirrorTex=tex(refl) if mode==0 else maps[1])
    if mode!=2:car.draw(d['p'],d['R'])
    if mode==0 and floor:floor.draw()
    if current==2:
        mascot.draw((0,1+.41*sin(d['t']*2),0),rot(Y,.21*sin(d['t']*1.5))@rot(Z,.061*cos(d['t']*2)));pad.draw()
    city.draw()
    t=d['t']
    if current in (1,2,6):
        for j in range(9):
            s=1 if j%2 else -1
            taxi.draw((s*(4.7 if current!=2 else 19),(11.5 if 10<=t<14 else 7.9)+sin(j*4)+.35*sin(t+j),95-((t*(17+s*4)+j*32)%290) if s==1 else -195+((t*22+j*25)%290)),rot(Y,pi if s<0 else 0))
    if current in (3,7):
        for j in range(22):
            s=1 if j%2 else -1
            taxi.draw((s*(15+11*(j%3)),(49 if current==7 else 53)+9*sin(j*5),155-((t*(33+s*9)+j*47)%462) if s==1 else -308+((t*42+j*47)%462)),rot(Y,pi if s<0 else 0)*1.5)
    if current==5:
        for j in range(56):
            s=1 if j%2 else -1
            taxi.draw((s*(18+11*(j%5)),24+40*sin(j*5)+.7*sin(t+j),242-((t*(33+s*9)+j*37)%1530) if s==1 else -1288+((t*42+j*47)%1530)),rot(Y,pi if s<0 else 0)*1.6)
    setv(sky.program,**kw);bind(sky.program,noiseTex=maps[3]);sky.render(vertices=3)
    ctx.enable_only(0)
def render(t,n):
    d=route(t);load(d['zone']);eye=d['eye'];p=d['p']
    kw=dict(tm=float(t),car=p,day=d['day'],boost=d['boost'],zone=current,ground=ground,wet=1.-d['day'],flash=d['flash'])
    for a in [geo,sky.program,post.program]:setv(a,**kw)
    env.use();env.clear()
    for i,(x,y,z) in enumerate([(Z,Y,X),(-Z,Y,-X),(X,Z,Y),(X,-Z,-Y),(-X,Y,Z),(X,Y,-Z)]):
        ctx.viewport=(i%3*args.env,i//3*args.env,args.env,args.env)
        stage(d,2,p,np.stack([x,y,z],1),1.,(args.env,args.env))
    tex(env).build_mipmaps()
    summ.use();summ.clear()
    for j in range(n):
        dt=((j+.5)/n-.5)*args.shutter/30
        if not any(min(t,t+dt)<cut<=max(t,t+dt) for cut in cuts):d=route(t+dt)
        else:d=route(t)
        eye=d['eye'];cam=camera(d['at']-eye,d['roll']);fov=math.tan(d['f']*pi/360)
        jitter=((((j*.754877666+.5)%1)-.5)/w,(((j*.569840291+.5)%1)-.5)/h)
        theta=2.39996323*j
        lens=d['apert']*sqrt((j+.5)/n) if n>2 else 0.
        dx,dy=cos(theta)*lens,sin(theta)*lens
        focal=np.linalg.norm(d['at']-eye)
        eye=eye+cam[:,0]*dx+cam[:,1]*dy
        jitter=jitter+V(dx*h/w,dy)/(2*fov*focal)
        setv(geo,car=d['p'],tm=d['t'])
        if floor:
            refl.use();refl.clear()
            stage(d,1,eye*V(1,-1,1)+2*ground*Y,np.diag((1,-1,1))@cam,fov,(w,h),jitter)
            tex(refl).build_mipmaps()
        main.use();main.clear();stage(d,0,eye,cam,fov,(w,h),jitter)
        summ.use();ctx.enable_only(gl.BLEND);ctx.blend_func=gl.ONE,gl.ONE
        params=dict(eye=eye,car=d['p'],cam=cam,res=(w,h),jit=jitter,fov=fov,tm=float(d['t']),zone=current,day=d['day'],ground=ground,boost=d['boost'],model=trs(d['p'],d['R']),rnd=(j*.61803399)%1)
        setv(acc.program,**params)
        bind(acc.program,src=tex(main),clouds=vol);acc.render(vertices=3)
        if current in (1,2,3,6,7):
            setv(rain.program,**params);bind(rain.program,src=tex(main))
            rain.render(gl.LINES,vertices=62000 if current!=2 else 27000)
        ctx.enable_only(0)
    prev=tex(summ)
    for i,a in enumerate(bl):
        a.use();bind(blur.program,src=prev)
        setv(blur.program,stepUV=(.77/prev.width,.77/prev.height),weight=1./n if not i else 1.,passID=5 if not i else 6)
        blur.render(vertices=3);prev=tex(a)
    output.use();bind(post.program,src=tex(summ),**{'bl'+str(i):tex(a) for i,a in enumerate(bl)})
    setv(post.program,weight=1./n,tm=t)
    post.render(vertices=3);return output.read(components=3,alignment=1)
def export(start,end,out):
    proc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r','30','-i','-','-vf','vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:v','libx264','-preset','fast','-crf','13','-threads','4',str(out)],stdin=subprocess.PIPE)
    begin=time.time()
    for f in range(start,end):
        proc.stdin.write(render((f+.5)/30,args.spp))
        if (f-start)%15==0:print(f,round((time.time()-begin)/(f-start+1),3),'s/f',time.strftime('%H:%M:%S'),flush=True)
    proc.stdin.close()
    if proc.wait():raise RuntimeError('encoder')
if args.times:
    for t in args.times:
        start=time.time();rgb=render(t,args.spp)
        Image.frombytes('RGB',(w,h),rgb).transpose(Image.Transpose.FLIP_TOP_BOTTOM).save(base/f'f{t:g}.jpg',quality=96)
        print(t,round(time.time()-start,3),ctx.error,flush=True)
elif args.frames:export(*args.frames,base/f'v{args.frames[0]:04}.mp4')
elif args.film:
    for a,b in zip(cuts,cuts[1:]):
        if a<args.span[0] or b>args.span[1]:continue
        out=base/f'v{30*a:04}.mp4'
        if out.exists():continue
        tmp=out.with_suffix('.tmp.mp4');export(a*30,b*30,tmp);tmp.replace(out)
