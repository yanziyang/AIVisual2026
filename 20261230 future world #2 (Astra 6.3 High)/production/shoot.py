import os,time,sys,argparse
from pathlib import Path
from PIL import Image
import moderngl as gl
import rail,pip7
from flight import *
os.chdir(Path(__file__).parent)
parser=argparse.ArgumentParser()
parser.add_argument('--w',type=int,default=960)
parser.add_argument('--spp',type=int,default=4)
parser.add_argument('--probe',type=int,default=192)
parser.add_argument('--out',default='rush')
parser.add_argument('--times',nargs='+',type=float)
parser.add_argument('--frames',type=int,nargs=2)
parser.add_argument('--shutter',type=float,default=.41)
parser.add_argument('--aperture',type=float,default=.010)
parser.add_argument('--probes',type=int,default=1)
parser.add_argument('--reflections',type=int,default=1)
parser.add_argument('--resume',action='store_true')
args=parser.parse_args()
out=Path(args.out);out.mkdir(exist_ok=True)
ctx=gl.create_standalone_context(require=430)
w=args.w;h=w*9//16
print(ctx.info['GL_RENDERER'],w,h,args.spp,flush=True)
common='#version 430 core\n'+Path('common.glsl').read_text()
def prog(f,v='quad'):
    return ctx.program(vertex_shader=common+Path(v+'.vert').read_text(),fragment_shader=common+Path(f+'.frag').read_text())
def quad(f):return ctx.vertex_array(prog(f),[])
solid=prog('solid','solid')
shadow=prog('shadow','shadow')
sparks=ctx.vertex_array(prog('spark','spark'),[])
shade=ctx.depth_texture((1024,1024))
shade.compare_func='<='
shade.repeat_x=shade.repeat_y=False
sbuf=ctx.framebuffer(depth_attachment=shade)
shadowparts={}
def shadowpass(t,i):
    pos=plan(t)[0][:3,3]
    a=2*pi*radical(i+1,11);rad=sqrt(radical(i+1,13))
    n=unit(V(cos(a)*rad*1.75+.12,sin(a)*rad*1.75-.28,1.))
    x=unit(np.cross(I[1],n));y=np.cross(n,x)
    vp=np.eye(4);vp[:3,:3]=np.stack((x/.93,y/.93,-n/3));vp[:3,3]=-vp[:3,:3]@pos
    buf=vp.T.astype('f4').tobytes()
    sbuf.use();sbuf.clear();ctx.enable_only(gl.DEPTH_TEST)
    shadow['light'].write(buf);solid['light'].write(buf)
    for name,m in cast(t):
        shadow['model'].write(m.T.astype('f4').tobytes());shadowparts[name].render()
    shade.use(13)

sky=quad('sky');acc=quad('accum');blur=quad('blur');grade=quad('grade')
ubo=ctx.buffer(reserve=160);ubo.bind_to_uniform_block(0)
def texture(name,i):
    img=Image.open(name+'.png').transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    tex=ctx.texture(img.size,len(img.getbands()),img.tobytes());tex.build_mipmaps();tex.anisotropy=4;tex.use(i)
    return tex
maps=[texture(k,i) for i,k in enumerate(['alloy','print','windows'])]
def target(w,h,depth=False,typ='f2'):
    tex=ctx.texture((w,h),4,dtype=typ);tex.repeat_x=tex.repeat_y=False
    return ctx.framebuffer([tex],ctx.depth_renderbuffer((w,h)) if depth else None)
p=args.probe
refl=target(3*p,2*p,True)
mir=target(w//2,h//2,True)
main=target(w,h,True)
total=target(w,h,False,'f4')
glow=[[target(max(1,w>>i),max(1,h>>i)) for j in range(2)] for i in range(1,7)]
streak=[target(w//4,h//4) for i in range(2)]
final=target(w,h,False,'f1')
def tx(fb):return fb.color_attachments[0]
def mesh(o,key=None):
    v,i=o.data()
    vb=ctx.buffer(v.tobytes());ib=ctx.buffer(i.tobytes())
    if key:shadowparts[key]=ctx.vertex_array(shadow,[(vb,'3f 52x','P')],ib)
    return ctx.vertex_array(solid,[(vb,'3f 3f 2f 4f 4f','P','N','UV','col','params')],ib)
models={key:mesh(build(),key) for key,build in [('body',pip7.body),('whip',pip7.antenna),('foot',pip7.foot),('rotor',pip7.impeller),('deck',rail.deck),('dock',rail.dock),('city',rail.city)]}
for j in (-1,1):
    models['fan'+str(j)]=mesh(pip7.fan(j),'fan'+str(j))
    for tag,n in [('cab',1),('car',0),('end',2)]:models[tag+str(j)]=mesh(rail.traincar(j,n))
for i in range(3):models['bay'+str(i)]=mesh(rail.bay(i))
floor=Mesh();floor.sheet((0,157,0),(1.47,380),M('32383a',.26,.4,0,5))
models['floor']=mesh(floor)
def draw(name,m):
    solid['model'].write(m.T.astype('f4').tobytes());models[name].render()
def frame(t,eye,d,u,r,fov,shake=(0.,0.),reflection=False):
    y=tan(radians(fov)*.5);x=y*(16/9 if fov!=90 else 1.)
    r=r*x;u=u*y
    mat=np.eye(4);mat[:3,:3]=np.array([r/(x*x)-shake[0]*d,u/(y*y)-shake[1]*d,d])
    mat[:3,3]=-mat[:3,:3]@eye
    a=.023;b=610
    m=mat.copy();m[3]=mat[2];m[2]=mat[2]*(b+a)/(b-a);m[2,3]-=2*b*a/(b-a)
    if reflection:
        m[:,2]*=-1;eye=eye*V(1,1,-1);d=d*V(1,1,-1);r=r*V(1,1,-1);u=u*V(1,1,-1)
    cen=plan(t)[0][:3,3]
    pulse=(.61+.24*cos(t*56)+.15*cos(t*18))*smooth(t,8.2,9.)*(1-smooth(t,11.5,12.7))
    a=np.r_[m.T.ravel(),eye,t,cen,clock(t),d,y,r,w,u,h,train(t,-1),train(t,1),pulse,smooth(t,21.3,21.5)]
    ubo.write(a.astype('f4').tobytes());return m
def scene(t,eye,d,u,r,fov,shake=(0.,0.),mode=0):
    vp=frame(t,eye,d,u,r,fov,shake,mode==2)
    ctx.enable_only(gl.DEPTH_TEST)
    solid['hero']=0
    def seen(x,y,z,w,h,k):
        v=vp[:,:3]@V(x,y,z)+vp[:,3]
        # conservative box using homogeneous planes
        ext=np.abs(vp[:,:3])@V(w,h,k)
        return v[3]+ext[3]>0 and abs(v[0])-ext[0]<v[3]+ext[3] and abs(v[1])-ext[1]<v[3]+ext[3] and abs(v[2])-ext[2]<v[3]+ext[3]
    if mode!=1:
        solid['hero']=1
        for name,transform in cast(t):draw(name,transform)
        solid['hero']=0
    if abs(eye[1]-pad)<77 and seen(0,pad,2,4,5,3):draw('dock',pose((0,pad,0)))
    for j,count in [(1,18),(-1,5)]:
        nose=train(t,j)
        for i in range(count):
            end=i==count-1
            y=nose+j*(20*i+10)
            if abs(y-eye[1])>163 or not seen(2.56*j,y,1.6,1.86,10.5,2.13):continue
            draw(('end' if end else 'cab' if i==0 else 'car')+str(j),pose((j*2.56,y+j*(10 if end else -10),0),R(0,0,180 if (j>0)!=end else 0)))
    if mode==0:draw('floor',pose())
    for i in sorted(range(-6,39),key=lambda i:abs(eye[1]-i*10)):
        y=i*10
        if abs(y-eye[1])>128 or not seen(0,y,2,5.6,5.1,3.3):continue
        tr=pose((0,y,0))
        typ=1 if 4<=i<=9 or 25<=i<=29 else 2 if 13<=i<=24 else 0
        draw('bay'+str(typ),tr)
        if mode!=2:draw('deck',tr)
    draw('city',pose())
    sky.render(vertices=3)
    if mode!=1:sparks.render(vertices=6,instances=3200)
def capture(t):
    tx(mir).use(4);maps[0].use(3)
    refl.use();refl.clear()
    c=plan(t)[0][:3,3]
    for i,(d,u) in enumerate([(I[0],I[2]),(-I[0],I[2]),(I[1],I[2]),(-I[1],I[2]),(I[2],I[1]),(-I[2],I[1])]):
        ctx.viewport=(i%3*p,i//3*p,p,p)
        scene(t,c,d,u,np.cross(d,u),90,mode=1)
    tx(refl).build_mipmaps();tx(refl).use(3)
def view(t,a,b,px,py,mode):
    root,e,g,roll,angle=plan(t)
    d=unit(g-e);r=unit(np.cross(d,I[2]));u=np.cross(r,d)
    dr=r*cos(radians(roll))+u*sin(radians(roll));du=np.cross(dr,d)
    focus=np.linalg.norm(root[:3,3]-e)-.135-.104*smooth(t,17,21)
    factor=tan(radians(angle)*.5)
    jitter=(-a/(focus*factor*16/9)+px/w,-b/(focus*factor)+py/h)
    scene(t,e+dr*a+du*b,d,du,dr,angle,jitter,mode)
def filt(source,tgt,x,y,thr=0):
    tx(source).use(5);tgt.use()
    blur.program['axis'].value=x,y;blur.program['threshold'].value=thr
    blur.render(vertices=3)
def radical(i,b):
    x=0;f=1/b
    while i:
        i,r=divmod(i,b);x+=r*f;f/=b
    return x
def render(t,frameid):
    total.use();total.clear()
    spp=args.spp
    for i in range(spp):
        u=(i+.5)/spp
        dt=(u-.5)*args.shutter/24
        tm=t+dt
        shadowpass(tm,i)
        if i%max(1,spp//args.probes)==0:capture(tm+args.shutter/48*(1/args.probes-1/spp))
        if i%max(1,spp//args.reflections)==0:
            mir.use();mir.clear();maps[0].use(4)
            view(tm+args.shutter/48*(1/args.reflections-1/spp),0.,0.,0.,0.,2)
            tx(mir).build_mipmaps();tx(mir).use(4)
        main.use();main.clear()
        angle=2*pi*(radical(i+1,2)+.361)
        radius=args.aperture*(1-.79*max(exp(-((t-4.17)/.65)**2),exp(-((t-7.1)/.55)**2)))*sqrt(radical(i+1,3)) if spp>1 else 0
        px,py=(2*radical(i+1,5)-1,2*radical(i+1,7)-1) if spp>1 else (0,0)
        view(tm,radius*cos(angle),radius*sin(angle),px,py,0)
        ctx.enable_only(gl.BLEND);ctx.blend_func=gl.ONE,gl.ONE
        total.use();tx(main).use(5)
        acc.program['weight'].value=1./spp;acc.program['seed'].value=i*.3178
        acc.render(vertices=3)
    ctx.enable_only(0)
    last=total
    for i,(ta,tb) in enumerate(glow):
        filt(last,ta,1./ta.width,0.,1 if i==0 else 0)
        filt(ta,tb,0.,1./ta.height)
        tx(tb).use(6+i);last=tb
    filt(glow[0][1],streak[0],.009,0)
    filt(streak[0],streak[1],.032,0)
    tx(streak[1]).use(12)
    final.use();tx(total).use(5);grade.render(vertices=3)
    return Image.frombytes('RGB',(w,h),final.read(components=3)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
if __name__=='__main__':
    seq=[(i,i/24) for i in range(*args.frames)] if args.frames else [(round(t*24),t) for t in args.times]
    t0=time.time();count=0;prev=None
    for i,t in seq:
        file=out/('%04d.png'%i)
        if args.resume and file.exists():continue
        pic=render(t,i)
        check=pic.resize((96,54)).tobytes()
        if check==prev or len(set(check))<24 or ctx.error!='GL_NO_ERROR':
            raise RuntimeError(f'Invalid or repeated result at frame {i}')
        prev=check
        temp=file.with_suffix('.part')
        pic.save(temp,'PNG',compress_level=1);os.replace(temp,file);count+=1
        if count<5 or count%5==0 or i==seq[-1][0]:print(i,round((time.time()-t0)/count,3),'s/f',time.strftime('%H:%M:%S'),flush=True)
