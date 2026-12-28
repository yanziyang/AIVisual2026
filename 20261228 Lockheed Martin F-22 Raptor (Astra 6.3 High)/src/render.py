from effects import *
from pathlib import Path
from PIL import Image
import moderngl as gl
import sys,time,os,subprocess
os.chdir(Path(__file__).parent)
start=time.time()
ctx=gl.create_standalone_context()
print(ctx.info['GL_RENDERER'],flush=True)
W=int(sys.argv[1]);H=W*9//16
def program(vs,fs):
    return ctx.program(vertex_shader='#version 330\n'+vs,fragment_shader=Path(fs+'.frag').read_text() if fs else '#version 330\nvoid main(){}')
def uniforms(pr,**kw):
    for k,a in kw.items():
        if k not in pr:continue
        if np.ndim(a)==2:pr[k].write(a.astype('f').T.copy().tobytes())
        elif np.ndim(a)==1:pr[k].value=tuple(a)
        else:pr[k].value=a
def fullscreen(shader):
    p=program("""
    out vec2 uv;
    void main(){uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(uv*2.-1.,.999999,1.);}
    """,shader)
    vao=ctx.vertex_array(p,[])
    def draw(**kw):
        uniforms(p,**kw)
        vao.render(vertices=3)
    return draw
world,post=map(fullscreen,['world','post'])
def tex(path):
    im=Image.open(path+'.png').convert('RGB')
    a=ctx.texture(im.size,3,im.tobytes());a.build_mipmaps()
    a.repeat_x=a.repeat_y=False
    return a
sky,land=map(tex,['sky','land'])
noise=ctx.texture3d((96,)*3,1,rng.integers(0,256,(96,)*3,dtype='u1').tobytes())
metal=program("""
    in vec3 pt,normal;
    in float mat;
    uniform mat4 vp,old;
    uniform mat3 R,oldR;
    uniform vec3 center,oldP;
    out vec4 clip,prior;
    out vec3 p,n,wp;
    flat out int m;
    void main(){
        p=pt;m=int(mat);n=R*normal;wp=center+R*p;
        gl_Position=clip=vp*vec4(wp,1.);
        prior=old*vec4(oldP+oldR*p,1.);
    }""",'metal')
dep=program("""
    in vec3 pt;
    uniform mat4 shade;
    uniform mat3 R;
    uniform vec3 center;
    void main(){gl_Position=shade*vec4(center+R*pt,1.);}
    """,None)
geo=[];shapes=[]
for i in range(3):
    b=ctx.buffer(craft(i))
    geo.append(ctx.vertex_array(metal,[(b,'3f 3f 1f','pt','normal','mat')]))
    shapes.append(ctx.vertex_array(dep,[(b,'3f 16x','pt')]))
shadow=ctx.depth_texture((1536,1536))
shadow.repeat_x=shadow.repeat_y=False
shadow_fb=ctx.framebuffer([],shadow)
fx=program("""
    in vec2 uv;
    in vec4 origin,axis;
    in vec2 info;
    uniform mat4 vp;
    uniform mat3 cam;
    out vec2 q;
    flat out vec3 params;
    void main(){
        vec2 a=(transpose(cam)*axis.xyz).xy;
        vec2 d=length(a)>.00001?normalize(a):vec2(1.,0.);
        vec2 xy=d*uv.x*(origin.w+length(a))+vec2(-d.y,d.x)*uv.y*origin.w;
        gl_Position=vp*vec4(origin.xyz+cam*vec3(xy,0.),1.);
        q=uv;params=vec3(axis.w,info);
    }""",'fx')
instances=ctx.buffer(reserve=4000*40)
sq=ctx.buffer(np.array([[-1,-1],[1,-1],[-1,1],[1,1]],'f'))
spr=ctx.vertex_array(fx,[(sq,'2f','uv'),(instances,'4f 4f 2f /i','origin','axis','info')])
img=ctx.texture((W,H),4,dtype='f2');vel=ctx.texture((W,H),2,dtype='f2')
for a in [img,vel]:a.repeat_x=a.repeat_y=False
depth=ctx.depth_renderbuffer((W,H))
scene=ctx.framebuffer([img,vel],depth)
layer=ctx.framebuffer([img],depth)
out=ctx.simple_framebuffer((W,H),components=4)
for i,tx in enumerate([sky,land,noise,shadow,img,vel]):tx.use(i)
sun=unit(v(-.68,.55,-.48))
def render(t):
    k=np.searchsorted(cuts[1:],t+1e-6,side='right')
    cur=sequence(t,k);prev=sequence(t-.014,k)
    u=t-cuts[k]
    objs=cur['objs']
    wind=v((prev['region']-cur['region'])*1.95+(prev['pan']-cur['pan']), (cur['cam'][1,2]-prev['cam'][1,2])*1.9)
    scene.use();scene.clear()
    ctx.disable(gl.DEPTH_TEST|gl.BLEND)
    world(**cur,time=t,sky=0,land=1,wind=wind,noiseTex=2)
    ctx.enable(gl.DEPTH_TEST)
    for i,(P,R,h,_) in objs.items():
        shade=view(basis(-sun),P)/12.
        shade[3,3]=1.
        shadow_fb.use();shadow_fb.clear()
        uniforms(dep,shade=shade,R=R,center=P)
        shapes[i].render()
        scene.use()
        oldP,oldR=prev['objs'].get(i,objs[i])[:2]
        uniforms(metal,**cur,time=t,shade=shade,center=P,R=R,sky=0,noiseTex=2,sun=sun,shadow=3,old=prev['vp'],oldR=oldR,oldP=oldP,heat=h)
        geo[i].render()
    pts=particles(k,t,cur)
    if pts is not None:
        layer.use();layer.depth_mask=False;ctx.enable(gl.BLEND)
        ctx.blend_func=gl.ONE,gl.ONE_MINUS_SRC_ALPHA
        instances.write(pts)
        uniforms(fx,**cur,time=t,noiseTex=2)
        spr.render(gl.TRIANGLE_STRIP,instances=len(pts))
        layer.depth_mask=True
    ctx.disable(gl.BLEND|gl.DEPTH_TEST)
    img.build_mipmaps(0,7)
    out.use()
    flash=0.;light=(.5,.5)
    if k==6:flash=2.48*exp(-u*9.)+.21*exp(-u)
    if k==3 and u>1.13:flash=1.04*exp(-(u-1.13)*5)
    if k in [0,2,7]:flash=.15*ramp(.3,.9,cur['cam'][2,2])
    exposure=(.47+.53*ramp(0,.22,t))*(1-ramp(23.29,23.96,t))
    post(img=4,vel=5,time=t,flash=flash,light=light,exposure=exposure)
    return out.read(components=4)
if sys.argv[2]=='test':
    Path('review').mkdir(exist_ok=True)
    for a in sys.argv[3:]:
        f=Image.frombytes('RGBA',(W,H),render(float(a))).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        f.convert('RGB').save('review/f'+a+'.jpg',quality=95)
        print(a,round(time.time()-start,2),flush=True)
else:
    a,b=map(int,sys.argv[2:4])
    proc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-s',f'{W}x{H}','-pix_fmt','rgba','-r','30','-i','-','-vf','vflip,scale=out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-preset','fast','-crf','15','-threads','5','-an',f'part{a}.mp4'],stdin=subprocess.PIPE)
    for j in range(a,b):
        t=j/30
        x=np.frombuffer(render(t+.001),dtype='u1')
        y=np.frombuffer(render(t+.011),dtype='u1')
        pic=(x&y)+((x^y)>>1)
        proc.stdin.write(pic)
        if j%30==0:print(j,round(time.time()-start,2),flush=True)
    proc.stdin.close();sys.exit(proc.wait())
