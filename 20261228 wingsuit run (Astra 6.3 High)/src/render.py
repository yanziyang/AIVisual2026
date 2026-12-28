import sys,os,time
os.chdir(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0,'lib')
from camera import *
import moderngl as gl
from PIL import Image
from pathlib import Path
start=time.time()
W=int(sys.argv[1]);H=W*9//16
ctx=gl.create_standalone_context()
print(ctx.info['GL_RENDERER'],file=sys.stderr)
def source(name):return Path(name+'.frag').read_text()
def setvars(pr,**kw):
    for k,a in kw.items():
        if k not in pr:continue
        if np.ndim(a)==2: pr[k].write(a.astype('f').T.copy().tobytes())
        elif np.ndim(a)==1: pr[k].value=tuple(a)
        else:pr[k].value=a
def surface(name):
    p=ctx.program(vertex_shader="""#version 330
    out vec2 uv;
    void main(){
        uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
        gl_Position=vec4(uv*2.-1.,.999999,1.);
    }""",fragment_shader=source(name))
    geo=ctx.vertex_array(p,[])
    def draw(**kw):
        setvars(p,**kw)
        geo.render(vertices=3)
    return draw
sky,cloud,blend,post=map(surface,['sky','cloud','blend','post'])
def texture(name):
    im=Image.open(name+'.png').convert('RGB')
    tx=ctx.texture(im.size,3,im.tobytes());tx.build_mipmaps()
    tx.repeat_x=tx.repeat_y=name=='rock'
    tx.anisotropy=4.
    return tx
day,late,rock=map(texture,['sky','valley','rock'])
random=np.random.default_rng(71)
vapor=ctx.texture3d((96,)*3,1,random.integers(0,256,(96,96,96),dtype='u1').tobytes())
def loadgeo(name):
    if not Path(name+'.npz').exists():
        p,i=merge(suit() if name=='pilot' else rockworld())
        np.savez(name+'.npz',p=p,i=i)
    data=np.load(name+'.npz')
    return ctx.buffer(data['p']),ctx.buffer(data['i'])
world,idx=loadgeo('world')
man,mix=loadgeo('pilot')
prog=ctx.program(vertex_shader="""#version 330
in vec3 position;
uniform mat4 vp,old;
out vec4 now,prev;
out vec3 wp;
void main(){wp=position;prev=old*vec4(wp,1.);gl_Position=now=vp*vec4(wp,1.);}
""",fragment_shader=source('rock'))
geo=ctx.vertex_array(prog,[(world,'3f','position')],idx)
pilot=ctx.program(vertex_shader="""#version 330
in vec3 position,normal,material;
uniform mat4 vp,old;
uniform mat3 rot,oldRot;
uniform vec3 target,oldTarget;
uniform float time;
out vec3 wp,norm,local,thing;
out vec4 now,prev;
vec3 bend(vec3 p,float t){
    float x=abs(p.x);
    float arm=smoothstep(-.61,.05,p.z)*smoothstep(.15,.88,x);
    float boot=smoothstep(.3,1.1,-p.z);
    p.y+=arm*(.044*sin(t*5.+p.x*2.)+.011*sin(23.*t+p.x*8.)+.013*cos(47.*t+p.z*12.));
    p.y+=boot*(.039*sin(t*6.+p.x*3.)+.012*sin(14.*t+p.x*4.));
    if(material.x>6.5)p.y+=.006*sin(46.*t+19.*p.z+p.x)*material.z;
    return p;
}
void main(){
    local=position;thing=material;norm=rot*normal;
    wp=target+rot*bend(position,time);
    gl_Position=now=vp*vec4(wp,1.);
    prev=old*vec4(oldTarget+oldRot*bend(position,time-.016667),1.);
}
""",fragment_shader=source('pilot'))
fly=ctx.vertex_array(pilot,[(man,'3f 3f 3f','position','normal','material')],mix)
sun=unit(v([.67,.61,.51]))
light=np.eye(4)
light[:3,:3]=basis(-sun,0).T/v([515,380,730])[:,None]
light[:3,3]=-light[:3,:3]@v([0,-152,445])
shp=ctx.program(vertex_shader="""#version 330
in vec3 position;uniform mat4 light;
void main(){gl_Position=light*vec4(position,1.);}
""",fragment_shader="""#version 330
void main(){}""")
shGeo=ctx.vertex_array(shp,[(world,'3f','position')],idx)
shadow=ctx.depth_texture((4096,4096))
shadow.repeat_x=shadow.repeat_y=False
sfbo=ctx.framebuffer([],shadow)
sfbo.use();sfbo.clear();ctx.enable(gl.DEPTH_TEST)
setvars(shp,light=light)
shGeo.render()
def tex(w,h,n=4,dtype='f1'):
    a=ctx.texture((w,h),n,dtype=dtype);a.repeat_x=a.repeat_y=False
    return a
depth=ctx.depth_texture((W,H));depth.compare_func='';depth.filter=(gl.NEAREST,gl.NEAREST)
color=tex(W,H,4,'f2');vel=tex(W,H,2,'f2')
scene=ctx.framebuffer([color,vel],depth)
fog=tex(W//2,H//2,4,'f2');ffbo=ctx.framebuffer([fog])
combined=tex(W,H,4,'f2');cfbo=ctx.framebuffer([combined])
out=ctx.framebuffer([tex(W,H)])
rock.use(1);shadow.use(2);vapor.use(3);depth.use(4);fog.use(5);color.use(6);vel.use(7);combined.use(8)
def render(t):
    kp=frame(t);prev=frame(t-1/60)
    kp.update(old=prev['vp'],oldRot=prev['rot'],oldTarget=prev['target'],sun=sun,light=light)
    scene.use();scene.clear()
    ctx.disable(gl.DEPTH_TEST)
    (day if t<13.3 else late).use(0)
    sky(plate=0,**kp)
    ctx.enable(gl.DEPTH_TEST)
    setvars(pilot,rock=1,**kp)
    fly.render()
    setvars(prog,rock=1,shadow=2,**kp)
    geo.render()
    ctx.disable(gl.DEPTH_TEST)
    ffbo.use()
    cloud(vapor=3,depth=4,**kp)
    cfbo.use()
    blend(frame=6,clouds=5,depth=4,vapor=3,**kp)
    combined.build_mipmaps(0,7)
    out.use()
    expo=1.+.255*np.exp(-((t-14.66)/.27)**2)+.065*(smooth(2.,2.7,t)-smooth(5.,5.9,t))
    post(frame=8,velocity=7,exposure=expo,**kp)
    return out.read(components=4)
if sys.argv[2]=='test':
    for s in sys.argv[3:]:
        im=Image.frombytes('RGBA',(W,H),render(float(s))).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        im.convert('RGB').save('f'+s+'.jpg',quality=94)
        print(s,round(time.time()-start,2))
else:
    for k in range(int(sys.argv[2]),int(sys.argv[3])):
        a=np.frombuffer(render(k/30.-.0045),dtype='u1')
        b=np.frombuffer(render(k/30.+.0045),dtype='u1')
        sys.stdout.buffer.write((a&b)+((a^b)>>1))
        if k%15==0:print(k,round(time.time()-start,2),file=sys.stderr,flush=True)
