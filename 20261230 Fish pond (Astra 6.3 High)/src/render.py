"""Offline renderer. Run from project root. All colour targets stay in floating point until resolve."""
import sys,os,time,argparse
from pathlib import Path
import moderngl as gl
from PIL import Image
from shot import *
ROOT=Path(__file__).resolve().parent
def source(file):
    return (ROOT/file).read_text()
def volume():
    rng=np.random.default_rng(19);x=np.arange(96)
    vals=[]
    for i in [1,2,4,8]:
        tex=rng.random((96,96,96),dtype='f')
        ix=(x*i)%96
        vals.append(tex[np.ix_(ix,ix,ix)])
    return (np.stack(vals,-1)*255).astype('u1')
def surface():
    a,b=uvgrid(378,768)
    r=.00003+.136*a+1.231*a**3.54
    d=vec(b*tau)
    p=DRIP*[1,1,0]+r[...,None]*d
    p[...,:2]=np.clip(p[...,:2],[-.76,-.69],[.76,.69])
    return p.astype('f'),grididx(378,768)
class Render:
    def __init__(self,w,h,smap=3072):
        self.w=w;self.h=h
        c=self.c=gl.create_standalone_context(require=330)
        print(c.info['GL_RENDERER'],w,h,flush=True)
        self.progs=[]
        def make(v,f):
            a=source('common.glsl')
            pr=c.program(vertex_shader=a+source(v+'.vert'),fragment_shader=a+source(f+'.frag'))
            self.progs.append(pr)
            for name,i in [('field',0),('shade',1),('mirrorTex',2),('under',3),('scene',4)]:
                if name in pr:pr[name].value=i
            return pr
        self.model=make('model','model')
        self.water=make('water','water')
        self.motes=make('pollen','pollen')
        self.particles=c.vertex_array(self.motes,[])
        self.grade=make('full','grade')
        self.shadow=c.program(vertex_shader=source('common.glsl')+source('model.vert'),fragment_shader='#version 330\nvoid main(){}')
        self.progs.append(self.shadow)
        self.tex=c.texture3d((96,96,96),4,volume().tobytes());self.tex.use(0)
        self.sd=c.depth_texture((smap,smap)); self.sd.compare_func='<=';self.sd.repeat_x=self.sd.repeat_y=False
        self.smap=c.framebuffer(depth_attachment=self.sd)
        def target(scale=1):
            wh=(w//scale,h//scale)
            tex=c.texture(wh,4,dtype='f2')
            tex.repeat_x=tex.repeat_y=False
            return c.framebuffer([tex],c.depth_renderbuffer(wh)),tex
        self.reflect,self.rt=target(2)
        self.lab,self.base=target()
        self.main,self.sc=target()
        self.out=c.simple_framebuffer((w,h),4,dtype='f1')
        self.post=c.vertex_array(self.grade,[])
        g=Path('work/garden.npz')
        if not g.exists():np.savez(g,*scene())
        garden=np.load(g)
        self.static=self.batch(garden['arr_0'],garden['arr_1'])
        p,i=surface()
        self.plane=c.vertex_array(self.water,[(c.buffer(p.tobytes()),'3f','pos')],c.buffer(i.tobytes()))
        self.samp=c.program(vertex_shader=source('common.glsl')+source('full.vert'),fragment_shader="""#version 330
in vec2 uv;out vec4 result; uniform sampler2D film;uniform float weight;
void main(){result=texture(film,uv)*weight;}""")
        self.samp['film']=5
        self.blend=c.vertex_array(self.samp,[])
        self.film=c.texture((w,h),4,dtype='f2')
        self.buf=c.framebuffer([self.film])
        self.make_cube()
    def batch(self,p,i,drop=False):
        vb=self.c.buffer(p.tobytes())
        ib=self.c.buffer(i.tobytes())
        if drop:
            return [self.c.vertex_array(self.water,[(vb,'3f 3f 24x','pos','normal')],ib),vb,ib]
        return [self.c.vertex_array(self.model,[(vb,'3f 3f 3f 3f','pos','normal','color','params')],ib),
                self.c.vertex_array(self.shadow,[(vb,'3f 24x 3f','pos','params')],ib),vb,ib]
    def set(self,p,**kw):
        for k,v in kw.items():
            if k in p:
                if type(v)==np.ndarray:
                    if v.ndim==2:p[k].write(v.T.astype('f').tobytes())
                    else:p[k].value=tuple(v.tolist())
                else:p[k].value=v
    def make_cube(self):
        c=self.c
        c.enable_only(gl.DEPTH_TEST)
        t=10.8
        scene_anim=self.batch(*action(t))
        sun,dusk=sunlight(t)
        sp=sunmatrix(sun)
        self.smap.use();self.smap.clear()
        self.set(self.shadow,vp=sp,mode=2,time=clock(t))
        self.static[1].render();scene_anim[1].render()
        self.sd.use(1)
        self.cube=c.texture_cube((512,512),4,dtype='f2')
        target=c.simple_framebuffer((512,512),4,dtype='f2')
        eye=DRIP-Z*.092
        for i,d in enumerate([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]):
            u=A([0,-1,0]) if i<2 or i>3 else A([0,0,1 if i==2 else -1])
            mat=np.eye(4)
            mat[:3,:3]=A([np.cross(d,u),u,-A(d)])
            mat[:3,3]=-mat[:3,:3]@eye
            proj=A([[1,0,0,0],[0,1,0,0],[0,0,-1.002,-.02],[0,0,-1,0]])
            self.set(self.model,vp=proj@mat,eye=eye,mode=0,sunVP=sp,sun=sun,time=clock(t),drip=DRIP,age=-.2,dusk=0.)
            target.use();target.clear(.31,.48,.778,19.)
            self.static[0].render();scene_anim[0].render()
            self.cube.write(i,target.read(components=4,dtype='f2'))
        self.cube.build_mipmaps()
        self.cube.use(6)
        self.water['probe']=6
        for b in scene_anim:b.release()
        target.release()
    def sample(self,t,shift,jitter):
        c=self.c
        ob=self.batch(*action(t))
        dropset=self.batch(*drops(t),True)
        vp,eye,focus,blur=camera(t,shift=shift,jitter=jitter)
        mir,em,_,_=camera(t,mirror=True,shift=shift,jitter=jitter)
        sun,dusk=sunlight(t)
        sp=sunmatrix(sun)
        for p in self.progs:self.set(p,vp=vp,eye=eye,sunVP=sp,sun=sun,time=clock(t),story=t,age=phase(t),drip=DRIP,dusk=dusk,size=(self.w,self.h),focus=focus,aperture=blur)
        c.enable_only(gl.DEPTH_TEST)
        self.smap.use();self.smap.clear()
        self.set(self.shadow,vp=sp,mode=2)
        self.static[1].render();ob[1].render()
        self.sd.use(1)
        self.reflect.use();self.reflect.clear(.05,.072,.051,20.)
        self.set(self.model,vp=mir,eye=em,mode=1)
        self.static[0].render();ob[0].render()
        self.lab.use();self.lab.clear(.201,.251,.19,19.)
        self.set(self.model,vp=vp,eye=eye,mode=0)
        self.static[0].render();ob[0].render()
        c.copy_framebuffer(self.main,self.lab)
        self.main.use()
        self.rt.use(2);self.base.use(3)
        self.base.build_mipmaps(max_level=5)
        self.set(self.water,drop=0)
        self.plane.render()
        c.copy_framebuffer(self.lab,self.main)
        self.base.build_mipmaps(max_level=5)
        self.main.use()
        if 29.4<t<35.8:
            self.set(self.model,mode=3)
            ob[0].render()
        self.set(self.water,drop=1)
        dropset[0].render()
        if t<6 or t>=24:
            c.enable(gl.PROGRAM_POINT_SIZE|gl.BLEND)
            c.blend_func=gl.ONE,gl.ONE
            self.particles.render(mode=gl.POINTS,vertices=132)
        c.enable_only(0)
        self.sc.build_mipmaps(max_level=6);self.sc.use(4)
        self.buf.use()
        self.post.render(vertices=3)
        for b in ob+dropset:b.release()
    def frame(self,t,samples=1):
        c=self.c
        self.out.use();self.out.clear()
        # Floating-point accumulation at jittered shutter and lens sample times.
        acc=self.c.texture((self.w,self.h),4,dtype='f2')
        out=c.framebuffer([acc])
        out.use();out.clear()
        for j in range(samples):
            dx,dy=(np.mod(A([.754877666,.56984029])*(j+1),1)-.5) if samples>1 else (0,0)
            a=2.39996323*j
            rad=sqrt(((j*5%samples)+.5)/samples) if samples>1 else 0.
            self.sample(t+(.45/24)*((j+.5)/samples-.5),(dx*2/self.w,dy*2/self.h),(rad*cos(a),rad*sin(a)))
            out.use()
            self.film.use(5)
            c.enable_only(gl.BLEND)
            c.blend_func=gl.ONE,gl.ONE
            self.samp['weight']=1./samples
            self.blend.render(vertices=3)
        c.disable(gl.BLEND)
        self.out.use()
        acc.use(5);self.samp['weight']=1.
        self.blend.render(vertices=3)
        img=Image.frombytes('RGB',(self.w,self.h),self.out.read(components=3)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        acc.release();out.release()
        return img
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--width',type=int,default=960)
    parser.add_argument('--spp',type=int,default=1)
    parser.add_argument('--frames',type=float,nargs='+',default=[0,7,12,13.85,15.1,19,26,30,38])
    parser.add_argument('--label',default='look')
    args=parser.parse_args()
    r=Render(args.width,args.width*9//16)
    for t in args.frames:
        tic=time.perf_counter()
        im=r.frame(t,args.spp)
        im.save('work/%s%05d.png'%(args.label,round(t*100)))
        print(t,round(time.perf_counter()-tic,3),flush=True)
