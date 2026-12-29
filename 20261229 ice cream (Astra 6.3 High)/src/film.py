"""Thin lens integration of the animated gelato scene. See Implementation.html."""
import time, argparse
from model import *
from camera import camera
from bake import gl,shadowV,shadowF,matrix,setmat,bake
from PIL import Image
def source(file):return Path('src',file).read_text()
def disk(i,n):
    r=np.sqrt((i+.5)/n)
    return np.array([r*cos(i*2.399963),r*sin(i*2.399963)])
class Film:
    def __init__(self,W,mode=0,dry=False):
        self.W=W; self.H=H=W*9//16
        c=self.c=gl.create_standalone_context(require=430)
        print(c.info['GL_RENDERER'],W,H,flush=True)
        if not Path('work/base.npz').exists():bake(c)
        base=np.load('work/base.npz')
        self.static=c.program(vertex_shader=source('scene.vert'),fragment_shader=source('scene.frag'))
        self.shade=c.program(vertex_shader=shadowV,fragment_shader=shadowF)
        prog=self.static
        self.mode=mode
        prog['mode']=mode
        def build(v,i):
            return c.vertex_array(prog,[(v,'3f 3f 3f','pos','nrm','data')],i)
        self.solid=build(c.buffer(base['v']),c.buffer(base['i']))
        self.dry=dry
        self.field=c.texture((2048,2048),1,base['height'].astype('f4'),dtype='f4')
        self.field.build_mipmaps()
        prog['support']=2;prog['grain']=1;prog['sm']=0
        rng=np.random.default_rng(1729)
        self.noise=c.texture3d((96,96,96),3,rng.integers(0,256,(96,96,96,3),dtype='u1'))
        if not dry:
            from pour import Pour
            self.pour=Pour(base['height'])
            self.v=c.buffer(reserve=24000000,dynamic=True)
            self.i=c.buffer(reserve=16000000,dynamic=True)
            self.wet=build(self.v,self.i)
            self.caster=c.vertex_array(self.shade,[(self.v,'3f 24x','pos')],self.i)
        self.shadow=c.depth_texture((2048,2048))
        self.shadow.repeat_x=self.shadow.repeat_y=False
        self.shadow.compare_func='<='
        self.light=c.framebuffer(depth_attachment=self.shadow)
        self.light.clear(depth=1)
        self.im=c.texture((W,H),4,dtype='f2')
        self.buf=c.framebuffer([self.im],c.depth_renderbuffer((W,H)))
        self.sum=c.texture((W,H),4,dtype='f4')
        self.integral=c.framebuffer([self.sum])
        self.final=c.simple_framebuffer((W,H),components=4)
        flat="""#version 430
        void main(){gl_Position=vec4(-1.+vec2(gl_VertexID==1?4.:0.,gl_VertexID==2?4.:0.),0.,1.);}"""
        acc=c.program(vertex_shader=flat,fragment_shader="""#version 430
        uniform sampler2D im;
        uniform float weight;
        out vec4 result;
        void main(){result=texelFetch(im,ivec2(gl_FragCoord.xy),0)*weight;}""")
        self.add=c.vertex_array(acc,[])
        self.post=c.program(vertex_shader=flat,fragment_shader=source('post.frag'))
        self.grade=c.vertex_array(self.post,[])
        self.post['pixel']=(1/W,1/H)
        self.post['mode']=mode
    def frame(self,t,n,ap=1,exposure=1,shutter=.42):
        c=self.c; m=self.static
        c.blend_func=gl.ONE,gl.ONE
        self.integral.clear()
        W,H=self.W,self.H
        self.field.use(2);self.noise.use(1)
        sub=-1
        strata=min(6,max(1,n//8))
        order=sorted(range(n),key=lambda j:(j*.38196601125*1.513)%1)
        for ix,j in enumerate(order):
            tau=(((j*.38196601125*1.513)%1)-.5)*shutter/60 if n>1 else 0.
            if not self.dry and ix*strata//n!=sub:
                sub=ix*strata//n
                v,i=self.pour.mesh(t+((sub+.5)/strata-.5)*shutter/60)
                self.v.write(v);self.i.write(i)
                count=i.size
            jx=(j*.75487766625+.25)%1-.5
            jy=(j*.569840291+.62)%1-.5
            uv=disk(j,n) if n>1 else (0,0)
            eye,vp,d,focus,width=camera(t+tau,uv,(jx*2/W,jy*2/H),ap)
            phi=j*2.094395102+float(j//3)*2.399963
            rr=np.sqrt(((j*.61803399+.4)%1))*1.04
            L=unit(np.array([rr*cos(phi)+.14,rr*sin(phi)+.14,1.]))
            mat=matrix(L,36,(1,0,9),85)
            c.enable_only(gl.DEPTH_TEST)
            if not self.dry:
                self.light.use();self.light.clear(depth=1)
                setmat(self.shade,'light',mat)
                self.caster.render(vertices=count)
            self.buf.use()
            self.buf.clear(.018,.022,.026,1.,depth=1.)
            self.shadow.use(0)
            setmat(m,'light',mat);setmat(m,'vp',vp)
            m['eye'].value=tuple(eye)
            if not self.dry:self.wet.render(vertices=count)
            self.solid.render()
            self.integral.use()
            c.enable_only(gl.BLEND)
            self.im.use(0)
            self.add.program['weight']=1/n
            self.add.render(vertices=3)
        c.enable_only(0)
        self.final.use()
        self.sum.use(0)
        self.post['frame']=float(t*60)
        self.post['exposure']=exposure
        self.grade.render(vertices=3)
        raw=self.final.read(components=3)
        tag=round(t*60)
        if raw[:3]!=bytes([tag%256,tag//256,183]):
            raise RuntimeError('Stale GPU readback. Restart renderer')
        im=Image.frombytes('RGB',(W,H),raw)
        im.putpixel((0,0),im.getpixel((1,0)))
        return im.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
def main():
    pa=argparse.ArgumentParser()
    pa.add_argument('-w',type=int,default=960)
    pa.add_argument('-n',type=int,default=16)
    pa.add_argument('-t',type=float,nargs='+',default=[1,5,11,15.9])
    pa.add_argument('--dry',action='store_true')
    pa.add_argument('-o',default='view')
    pa.add_argument('-m',type=int,default=0)
    pa.add_argument('--ap',type=float,default=1.)
    pa.add_argument('--exp',type=float,default=1.)
    pa.add_argument('-f',type=int,nargs=2)
    args=pa.parse_args()
    film=Film(args.w,args.m,args.dry)
    Path('work/frames').mkdir(exist_ok=True,parents=True)
    for idx in (range(*args.f) if args.f else args.t):
        t=idx/60 if args.f else idx
        dst=Path(f'work/frames/{idx:04}.png' if args.f else f'work/{args.o}{t:g}.png')
        if args.f and dst.exists():continue
        start=time.time()
        im=film.frame(t,args.n,args.ap,args.exp)
        im.save(dst.with_suffix('.tmp'),'PNG',compress_level=1)
        dst.with_suffix('.tmp').replace(dst)
        print(dst,round(time.time()-start,3),film.c.error,flush=True)
if __name__=='__main__':main()
