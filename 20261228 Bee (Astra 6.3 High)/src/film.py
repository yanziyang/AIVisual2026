from model import *
import os, sys, time, argparse
from pathlib import Path
home=Path(__file__).resolve().parent
os.chdir(home.parent)
sys.path.insert(0,'work/lib')
import moderngl as gl
from PIL import Image

def view(eye,look,bank=0):
    back=unit(eye-look);rt=unit(np.cross(V(0,1,0),back))
    r=rt*cos(bank)+np.cross(back,rt)*sin(bank)
    return np.array([r,np.cross(back,r),back])
def camera(eye,axes,fov,shift=(0,0),ortho=False,far=720):
    m=np.eye(4);m[:3,:3]=axes;m[:3,3]=-axes@eye
    proj=np.eye(4)
    if ortho:
        proj[0,0]=proj[1,1]=1/fov;proj[2,2]=-2/far;proj[2,3]=-1
    else:
        proj[0,0]=1/fov;proj[1,1]=16/9/fov;proj[:2,2]=-np.array(shift)*[1,16/9]
        proj[2]=[0,0,-1.0002,-.1440144];proj[3]=[0,0,-1,0]
    return proj@m
def uniform(pr,**kw):
    for k,v in kw.items():
        if k not in pr:continue
        if isinstance(v,np.ndarray) and v.ndim>1:pr[k].write(v.T.astype('f4').tobytes())
        else:pr[k].value=tuple(v) if isinstance(v,np.ndarray) else v
quad="""#version 430
out vec2 uv;
void main(){uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(uv*2.-1.,.999999,1.);}
"""
class Film:
    def __init__(self,w):
        self.c=c=gl.create_standalone_context(require=430)
        self.w=w;size=(w,w*9//16)
        print(c.info['GL_RENDERER'],size,flush=True)
        vs=(home/'scene.vert').read_text();fs=(home/'scene.frag').read_text()
        self.scene=c.program(vertex_shader=vs,fragment_shader=fs)
        self.sh=c.program(vertex_shader=vs,fragment_shader='#version 430\nvoid main(){}')
        def screen(source):
            prog=c.program(vertex_shader=quad,fragment_shader=source)
            return prog,c.vertex_array(prog,[])
        self.sky=screen(fs.split('float visibility')[0]+"""
        in vec2 uv;uniform mat3 axes;uniform vec2 shift;uniform float fov;
        void main(){vec2 a=(uv*2.-1.)*vec2(1,.5625)-shift;frag=vec4(sky(normalize(vec3(a*fov,-1.)*axes)),1.);}
        """)
        self.copy=screen("""#version 430
        uniform sampler2D src;in vec2 uv;out vec4 frag;
        void main(){frag=vec4(min(texture(src,uv).rgb,vec3(21.)),1.);}
        """)
        self.blur=screen("""#version 430
        uniform sampler2D src;uniform vec2 axis;in vec2 uv;out vec4 frag;
        void main(){vec3 c=vec3(0);float w=0.;for(int i=-12;i<=12;i++){
            float f=exp(-float(i*i)*.025);c+=texture(src,uv+axis*i).rgb*f;w+=f;}frag=vec4(c/w,1.);}
        """)
        self.grade=screen((home/'grade.frag').read_text())
        def target(size,d=False,typ='f2'):
            t=c.texture(size,4,dtype=typ);t.repeat_x=t.repeat_y=False
            return c.framebuffer([t],c.depth_renderbuffer(size) if d else None)
        self.hdr=target(size,True);self.total=target(size,False,'f4')
        self.ref=target((w//2,w*9//32),True)
        self.bloom=[target((w//4,w*9//64)) for _ in range(3)]
        self.glass=target((w//2,w*9//32))
        self.out=target(size,False,'f1')
        self.depth=c.depth_texture((3072,3072));self.depth.repeat_x=self.depth.repeat_y=False
        self.shadow=c.framebuffer(depth_attachment=self.depth)
        self.bee,self.wings=map(self.upload,bee())
        self.world=-1
    def upload(self,mesh):
        a,b=mesh.data();c=self.c
        buf=c.buffer(a);ix=c.buffer(b)
        def vao(pr):
            return c.vertex_array(pr,[(buf,'3f 3f 3f 1f 2f 1f','p','n','pigment','id','tex','detail')],ix,skip_errors=True)
        return vao(self.scene),vao(self.sh),buf,ix
    def load(self,i):
        if self.world==i:return
        if self.world!=-1:
            for batch in self.batches:
                for b in batch:b.release()
        self.world=i
        from places import place
        self.batches=[self.upload(m) for m in place(i)]
        print('set',i, [b[0].vertices//3 for b in self.batches],flush=True)
    def frame(self,t,samples):
        from shots import shot
        w=self.w;c=self.c
        info=shot(t)
        world=info[0];self.load(world)
        landmesh,water,particles,*effects=self.batches
        def draw(batch,shadow=0):batch[shadow].render()
        def render_sky(axes,shift):
            c.disable(gl.DEPTH_TEST|gl.BLEND)
            uniform(self.sky[0],axes=axes,shift=shift,fov=fov,time=now,light=sun)
            self.sky[1].render(vertices=3)
            c.enable(gl.DEPTH_TEST)
        def post(dest,src,op,**kw):
            dest.use();src.color_attachments[0].use(0);uniform(op[0],**kw);op[1].render(vertices=3)
        self.total.use();self.total.clear()
        for i in range(samples):
            r,theta,x,y,dt=sample(i,samples,t)
            now=t+dt/24
            _,pos,body,eye,target,bank,fov,aperture,sun,phase,land,splash=shot(now)
            axes=view(eye,target,bank);focus=-(axes@(pos-eye))[2]-.58*max(0,axes[2]@body[:,0])-.103*abs(axes[2]@body[:,2])-(.51*max(0,-axes[2]@body[:,0]) if world else 0)
            lens=V(cos(theta),sin(theta))*r*aperture
            eye=eye+lens@axes[:2]
            shift=lens/(focus*fov)+V(x,y)*2/w
            vp=camera(eye,axes,fov,shift)
            uniforms=dict(pos=pos,body=body,time=now,phase=phase,land=land,splash=splash)
            if i==0:
                center=info[1]
                sunMat=camera(center+sun*90,view(sun,V(0,0,0)),31 if world==0 else 13,ortho=True,far=180)
                self.shadow.use();self.shadow.clear();c.enable_only(gl.DEPTH_TEST)
                uniform(self.sh,vp=sunMat,**uniforms)
                draw(landmesh,1);draw(self.bee,1)
            self.depth.use(1)
            uniform(self.scene,light=sun,world=float(world),depth=1,refl=2,backplate=3,sunMat=sunMat,**uniforms)
            if world==2 and (i==0 or i%12==0):
                a=axes*[1,-1,1];e=eye*[1,-1,1];refVP=camera(e,a,fov,shift)
                self.ref.use();self.ref.clear()
                render_sky(a,shift)
                uniform(self.scene,vp=refVP,eye=e)
                draw(landmesh);draw(self.bee)
                uniform(self.scene,refVP=refVP)
            self.ref.color_attachments[0].use(2)
            self.hdr.use();self.hdr.clear()
            render_sky(axes,shift);uniform(self.scene,vp=vp,eye=eye)
            draw(landmesh);draw(self.bee)
            c.enable(gl.BLEND);c.blend_func=gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA
            if world==2:
                draw(water)
                if splash<1.42:
                    c.disable(gl.BLEND|gl.DEPTH_TEST)
                    post(self.glass,self.hdr,self.copy)
                    self.hdr.use();c.enable(gl.BLEND|gl.DEPTH_TEST)
                    self.glass.color_attachments[0].use(3);uniform(self.scene,backplate=3)
                    draw(effects[0])
            self.hdr.depth_mask=False
            draw(self.wings);draw(particles)
            self.hdr.depth_mask=True
            c.disable(gl.DEPTH_TEST);c.blend_func=gl.ONE,gl.ONE
            post(self.total,self.hdr,self.copy)
            c.disable(gl.BLEND)
        a,b,d=self.bloom
        post(a,self.total,self.blur,axis=(1.8/w,0))
        post(b,a,self.blur,axis=(0,3.2/w))
        post(a,b,self.blur,axis=(8./w,0))
        post(d,a,self.blur,axis=(0,14.22/w))
        b.color_attachments[0].use(1);d.color_attachments[0].use(2)
        sc=axes@sun
        post(self.out,self.total,self.grade,blur1=1,blur2=2,ns=float(samples),time=t,solar=sc,angle=fov)
        return Image.frombytes("RGB",self.out.size,self.out.read(components=3,alignment=1)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
def sample(i,n,t):
    if i==0:return 0,0,0,0,0
    def halton(k,b):
        f=1.;r=0.
        while k:
            f/=b;r+=f*(k%b);k//=b
        return r
    return sqrt((i-.5)/(n-1)),2*pi*i*.61803399,halton(i,2)-.5,halton(i,3)-.5,(halton(i,5)-.5)*.49
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('-w',type=int,default=960)
    parser.add_argument('-n',type=int,default=8)
    parser.add_argument('-t',type=float,nargs='+')
    parser.add_argument('-f',type=int,nargs=2)
    parser.add_argument('-o',default='work')
    args=parser.parse_args()
    if args.f and args.f[0]>=660 and args.w==1920:args.n=max(args.n,512)
    f=Film(args.w)
    out=Path(args.o);out.mkdir(exist_ok=True)
    for k in (args.t if args.t else range(*args.f)):
        start=time.perf_counter()
        pic=f.frame(k if args.t else (k+.5)/24,args.n)
        pic.save(out/(f't{k:.2f}.jpg' if args.t else f'{k:04d}.png'),quality=96,subsampling=0,compress_level=1)
        print(k,round(time.perf_counter()-start,3),f.c.error,flush=True)
