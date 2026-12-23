"""Offline film renderer. Run in film/ with Python, ModernGL, Pillow, NumPy and FFmpeg."""
import moderngl as m, time, os,sys,subprocess as sp,argparse
from pathlib import Path
from scene import *
from PIL import Image
arg=argparse.ArgumentParser()
arg.add_argument('-w',type=int,default=960)
arg.add_argument('--samples',type=int,default=1)
arg.add_argument('--frames',type=float,nargs='*',default=[2,10,18,28,34,37,41,45,49,53,56,58,60,62,65,72,78,84,90,93])
arg.add_argument('--movie')
arg.add_argument('--start',type=int,default=0)
arg.add_argument('--end',type=int,default=2304)
arg.add_argument('--fast',action='store_true')
arg.add_argument('--bench',type=int,default=0)
o=arg.parse_args()
W=o.w;H=W*9//16
os.makedirs('work',exist_ok=True)
start=time.time()
ctx=m.create_standalone_context(require=330)
print(ctx.info['GL_RENDERER'],flush=True)
def read(n):return Path(n).read_text('utf8')
def program(v,f,flag=''):
    shared=read('common.glsl')
    a=ctx.program(vertex_shader=(shared if v=='world.vert' else '')+read(v),fragment_shader=shared+'\n'+flag+'\n'+read(f))
    return a
world=program('world.vert','world.frag')
sky=program('screen.vert','sky.frag')
fog,soft,grade,finish=[program('screen.vert','post.glsl','#define '+n)for n in ['FOG','SOFT','GRADE','FINISH']]
screen={p:ctx.vertex_array(p,[]) for p in [sky,fog,soft,grade,finish]}
def uniform(p,**args):
    for n,val in args.items():
        if n not in p:continue
        if isinstance(val,np.ndarray):
            if val.ndim>1:p[n].write(val.astype('f').T.copy().tobytes());continue
            val=tuple(val)
        p[n].value=val
def bind(p,name,tex,unit):
    if name in p:
        tex.use(unit);p[name].value=unit
textures={}
for n in ['stone','ground','wood','valley']+sprites:
    pic=Image.open('assets/'+n+'.png').convert('RGBA').transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    tex=ctx.texture(pic.size,4,pic.tobytes());tex.build_mipmaps()
    tex.filter=(m.LINEAR_MIPMAP_LINEAR,m.LINEAR)
    tex.anisotropy=4
    if n in sprites or n=='valley':tex.repeat_x=tex.repeat_y=False
    textures[n]=tex
rng=np.random.default_rng(17)
noise=ctx.texture((256,256),2,rng.integers(0,256,(256,256,2),dtype='u1').tobytes())
noise.filter=m.LINEAR,m.LINEAR
def target(w,h,depth=False,dtype='f2'):
    c=ctx.texture((w,h),4,dtype=dtype)
    c.repeat_x=c.repeat_y=False
    d=ctx.depth_texture((w,h)) if depth else None
    if d:d.compare_func='';d.repeat_x=d.repeat_y=False
    return ctx.framebuffer([c],d)
main=target(W,H,True);mirror=target(W//2,H//2,True)
raylight=target(W//4,H//4)
lo=target(W//6,H//6);hi=target(W//6,H//6)
color=target(W,H);out=target(W,H,False,'f1')
shadow=ctx.depth_texture((4096,8192)if not o.fast else (2048,4096))
shadow.repeat_x=shadow.repeat_y=False
sh=ctx.framebuffer(depth_attachment=shadow)
sun=unit(V(-.51,.64,1.))
ld=unit(V(-.55,.83,.76));right=unit(np.cross([0,1,0],ld));up=np.cross(ld,right)
light=np.eye(4);light[:3,:3]=np.stack((right/48,up/68,-ld/99))
light[:3,3]=-light[:3,:3]@V(0,3,58)
vao={}
cache=Path('work/world.npz')
if not cache.exists() or cache.stat().st_mtime<os.stat('scene.py').st_mtime:
    geo={str(k)+suffix:a for k,p,f in assemble() for a,suffix in [(p,'p'),(f,'f')]}
    np.savez(cache,**geo)
else:geo=np.load(cache)
for key in geo.keys():
    if key.endswith('f'):continue
    k=int(key[:-1]);p=geo[key];f=geo[str(k)+'f']
    # Spatial batches for coarse visibility culling.
    if k in [6,7,8,9] or k>=20:
        tile=np.zeros(len(f),dtype=int)
    else:tile=(p[f[:,0],2]//9).astype(int)
    order=np.argsort(tile,kind='stable');f=f[order]
    groups,offset,n=np.unique(tile[order],return_index=True,return_counts=True)
    vao[k]=ctx.vertex_array(world,[(ctx.buffer(p.tobytes()),'3f 3f 2f 3f','vertex','normal','coords','color')],ctx.buffer(f.tobytes())),list(zip(groups*9,offset*3,n*3))
def draw(k,passid,z):
    if k not in vao:return
    if 10<=k<20 or k==25:bind(world,'surface',textures[sprites[10 if k==25 else k-10]],0)
    else:bind(world,'surface',textures['stone'],0)
    uniform(world,kind=k)
    obj,groups=vao[k]
    for low,first,count in groups:
        if passid!=2 and (k<6 or 10<=k<20):
            if low<z-18 or low>z+(48 if z<40 else 77):continue
        obj.render(vertices=int(count),first=int(first))
def bases(p):
    uniform(p,sun=sun,light=light,px=(1/W,1/H))
    for idx,(n,v) in enumerate([('rock','stone'),('timber','wood'),('earth','ground'),('sky','valley')],1):bind(p,n,textures[v],idx)
    bind(p,'randTex',noise,5)
    bind(p,'shade',shadow,6)
for p in [world,*screen.keys()]:bases(p)
bind(world,'mirrorTex',mirror.color_attachments[0],7)
bind(fog,'depth',main.depth_attachment,8)
bind(grade,'hdr',main.color_attachments[0],9)
bind(grade,'depth',main.depth_attachment,8)
bind(grade,'lightTex',raylight.color_attachments[0],10)
bind(grade,'blurred',hi.color_attachments[0],11)
bind(finish,'source',color.color_attachments[0],12)
def fullscreen(p,dest,**kw):
    ctx.disable(m.DEPTH_TEST);dest.use()
    uniform(p,**kw)
    screen[p].render(vertices=3)
ctx.enable(m.DEPTH_TEST)
uniform(world,passId=2,t=0.)
sh.use();sh.clear()
for k in [0,1,2,3,4,10,11,12,13,14,15,16,17,18,19,25]:draw(k,2,0)
print('Loaded & baked',round(time.time()-start,2),flush=True)
def sample(t,j):
    eye,view,angle,boat,heading=camera(t)
    args=dict(eye=eye,view=view,t=t,boat=boat,heading=heading,fov=angle,jitter=(j[0]/W,j[1]/H))
    for p in [world,sky,fog,grade]:uniform(p,**args)
    z=eye[2]
    for passid in ([1,0] if z<41.2 or z>51 else [0]):
        dest=mirror if passid else main
        dest.use();dest.clear()
        fullscreen(sky,dest,passId=passid)
        ctx.enable(m.DEPTH_TEST)
        uniform(world,passId=passid)
        for k in ([21,24,26] if z<40.6 and not passid else [])+[0,2,1,3,4,14,15,17,18,25,10,16,12,13,11,19,9,8,6,7,5]:
            if passid and k in (5,7):continue
            if z<45 and k in (8,9,13,14,15,17,18,25):continue
            if k==5 and 41.2<=z<=51:continue
            draw(k,passid,z)
        ctx.disable(m.DEPTH_TEST)
    fullscreen(fog,raylight)
    bind(soft,'source',main.color_attachments[0],13)
    fullscreen(soft,lo,delta=(6/W,0))
    bind(soft,'source',lo.color_attachments[0],13)
    fullscreen(soft,hi,delta=(0,6/H))
    if o.samples>1:
        ctx.enable(m.BLEND);ctx.blend_func=m.ONE,m.ONE
    fullscreen(grade,color)
    ctx.disable(m.BLEND)
def render(t):
    color.use();color.clear()
    for i in range(o.samples):
        j=(0.,0.) if o.samples==1 else (2*((i*5%o.samples+.5)/o.samples)-1,2*((i+.5)/o.samples)-1)
        sample(max(0,t+((i+.5)/o.samples-.5)/47),j)
    fullscreen(finish,out,t=t,samples=float(o.samples))
    return out.read(components=3,alignment=1)
start=time.time()
if o.movie:
    v=sp.Popen(['ffmpeg','-v','error','-nostdin','-y','-f','rawvideo','-pixel_format','rgb24','-video_size',f'{W}x{H}','-framerate','24','-i','pipe:0','-vf','vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-preset','fast','-crf','16','-g','48','-threads','3','-movflags','+faststart',o.movie],stdin=sp.PIPE)
    for i in range(o.start,o.end):
        v.stdin.write(render(i/24))
        if (i-o.start)%48==0:print(i,round(time.time()-start,1),'sec',flush=True)
    v.stdin.close();assert v.wait()==0
else:
    for t in o.frames:
        img=Image.frombytes('RGB',(W,H),render(t)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        img.save('work/test%05d.jpg'%round(t*100),quality=96,subsampling=0)
        print(t,round(time.time()-start,3),flush=True)
    if o.bench:
        for t in [7,50,75]:
            tick=time.time()
            for i in range(o.bench):render(t+i/24)
            print(t,round(o.bench/(time.time()-tick),2),'fps',flush=True)
