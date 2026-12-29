"""Offline progressive rasterization. Run from the project root."""
from action import *
from bike import bicycle
from pathlib import Path
from PIL import Image
import moderngl as gl, argparse,time,sys,os
src=Path(__file__).parent
def shader(n):return (src/n).read_text()
def setmat(pg,name,m):
    if name in pg:pg[name].write(m.T.astype('f4').tobytes())
def uni(pg,**kw):
    for key,val in kw.items():
        if key in pg:pg[key].value=val
def look(eye,target):
    d=unit(target-eye)
    r=unit(cross(d,Z));u=cross(r,d)
    return r,u,d
def view(eye,target,fov,shift,offset,roll,focus):
    r,u,d=look(eye,target)
    r,u=r*cos(roll)+u*sin(roll),u*cos(roll)-r*sin(roll)
    pos=eye+offset[0]*r+offset[1]*u
    vmat=basis(r,u,-d).T@T(-pos)
    h=tan(radians(fov)*.5);w=h*16/9
    sx=shift[0]-offset[0]/w/focus;sy=shift[1]-offset[1]/h/focus
    near=.06;far=440.
    proj=np.array([[1/w,0,sx,0],[0,1/h,sy,0],[0,0,-(far+near)/(far-near),-2*far*near/(far-near)],[0,0,-1,0]])
    return proj@vmat,np.stack([r*w,u*h,d+r*w*sx+u*h*sy],axis=1),pos
def disk(a,b):return sqrt(a)*v([cos(tau*b),sin(tau*b)])
def samples(N,frame):
    # stratify time; low-discrepancy film, aperture and sun samples
    from scipy.stats.qmc import Sobol
    pts=Sobol(7,scramble=True,seed=1344+frame//8).random_base2(ceil(log2(N)))[:N]
    if N==1:pts[0]=[.5,.5,.5,0,0,0,0]
    for a,b,c,d,e,f,g in pts:
        yield (a-.5,v([b-.5,c-.5]),disk(d,e),disk(f,g))
def testcam(t):
    p=track(t)+Z*1.51+X*.15
    eye=p+v([1.9,-6.1,.13])
    return eye,p,32,.0,.044,np.linalg.norm(p-eye)-.21
quad="""#version 330
out vec2 uv;
void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1., .99998,1.);}
"""
class Render:
    def __init__(self,w,env=True,sh=2048):
        self.ctx=ctx=gl.create_standalone_context(require=330)
        self.w=w;self.h=h=w*9//16;self.env=env
        print(ctx.info['GL_RENDERER'],w,h,flush=True)
        self.scene=pg=ctx.program(vertex_shader=shader('model.vert'),fragment_shader=shader('model.frag'))
        self.sun=sp=ctx.program(vertex_shader=shader('model.vert'),fragment_shader='#version 330\nvoid main(){}')
        self.sky=sky=ctx.program(vertex_shader=quad,fragment_shader=shader('bay.frag'))
        self.resolve=ao=ctx.program(vertex_shader=quad,fragment_shader=shader('resolve.frag'))
        self.grade=gr=ctx.program(vertex_shader=quad,fragment_shader=shader('grade.frag'))
        self.quad={p:ctx.vertex_array(p,[]) for p in (sky,ao,gr)}
        g=Model();bicycle(g);bird(g)
        if env:
            import port
            port.stage(g)
        else:
            g.block([70,0,-.133],[200,6,.26],mat('d79f67',.59,0,9));g.commit()
        self.names=list(g.bones)
        self.rig=ctx.texture((4,len(self.names)),4,dtype='f4')
        self.rig.filter=gl.NEAREST,gl.NEAREST
        self.groups=[]
        print(len(self.names),'bones',sum(len(f) for _,a,f in g.groups)//3,'triangles',flush=True)
        for label,a,f in g.groups:
            vb=ctx.buffer(a.tobytes());ib=ctx.buffer(f.astype('i4').tobytes())
            mesh=ctx.vertex_array(pg,[(vb,'3f 3f 3f 3f 1f 4x','pos','normal','base','props','bone')],ib)
            sm=ctx.vertex_array(sp,[(vb,'3f 36x 1f 4x','pos','bone')],ib)
            lo,hi=a[:,:3].min(0),a[:,:3].max(0)
            self.groups.append((label,mesh,sm,(hi+lo)/2,(hi-lo)/2))
        self.noise=ctx.texture((512,512),3,np.random.default_rng(2026).integers(0,256,(512,512,3),dtype=np.uint8).tobytes())
        self.noise.build_mipmaps()
        self.shadow=ctx.depth_texture((sh,sh))
        self.shadow.compare_func='<='
        self.shadow.repeat_x=self.shadow.repeat_y=False
        self.smb=ctx.framebuffer([],self.shadow)
        self.harbor=ctx.depth_texture((4096,4096))
        self.harbor.compare_func='<='
        farlight=ctx.framebuffer([],self.harbor)
        self.rig.write(np.broadcast_to(I.astype('f4'),(len(self.names),4,4)).copy().tobytes())
        self.rig.use(0);farlight.use();farlight.clear()
        ctx.enable_only(gl.DEPTH_TEST)
        r,u,d=look(v([-.873,.582,.601]),v([0.,0.,0.]))
        farVP=S(1/117.,1/93.,1/195.)@basis(r,u,-d).T@T(-77,-16,-5)
        setmat(sp,'VP',farVP)
        for tag,mesh,sm,_,_ in self.groups:
            if tag=='set':sm.render()
        self.harbor.use(6)
        setmat(pg,'farVP',farVP);uni(pg,harbor=6)
        self.colors=ctx.texture((w,h),4,dtype='f2')
        self.geom=ctx.texture((w,h),4,dtype='f2')
        self.geom.filter=(gl.NEAREST,gl.NEAREST)
        self.geom.repeat_x=self.geom.repeat_y=False
        self.fb=ctx.framebuffer([self.colors,self.geom],ctx.depth_renderbuffer((w,h)))
        self.refl=ctx.texture((w//2,h//2),4,dtype='f2')
        self.refl.repeat_x=self.refl.repeat_y=False
        self.mirror=ctx.framebuffer([self.refl],ctx.depth_renderbuffer((w//2,h//2)))
        self.result=ctx.texture((w,h),4,dtype='f4')
        self.result.repeat_x=self.result.repeat_y=False
        self.sum=ctx.framebuffer([self.result])
        self.out=ctx.simple_framebuffer((w,h),components=4)
        for p in (pg,sp,sky,ao,gr):uni(p,rig=0,shadow=1,noiseTex=2,beauty=3,geom=4,reflections=5)
        self.rig.use(0);self.noise.use(2)
    def draw(self,vp,sun=False):
        planes=np.concatenate([vp[3:]+vp[:3],vp[3:]-vp[:3]])
        for label,mesh,sm,p,b in self.groups:
            if label=='set':
                if ((planes[:,:3]@p+planes[:,3]+np.abs(planes[:,:3])@b)<0.).any():continue
            if sun:
                if label!='far':sm.render()
            else:mesh.render()
    def frame(self,i,N,shutter=.48,cam=None):
        t=i/24
        self.sum.use();self.sum.clear()
        ctx=self.ctx
        for j,(dt,jitter,lens,light) in enumerate(samples(N,i)):
            sec=t+dt*shutter/24
            if cam:
                eye,p,fov,roll,ap,focus=cam(sec)
            else:eye,p,fov,roll,ap,focus=testcam(sec)
            vp,rays,eye=view(eye,p,fov,jitter*2/[self.w,self.h],lens*ap,roll,focus)
            mats=pose(sec);hero=track(sec)
            if self.env:
                from port import animate
                animate(mats,sec)
            self.rig.write(np.array([mats[name].T for name in self.names],dtype='f4').tobytes())
            sun=unit(v([-.873,.582,.601])+v([light[0],light[1],0])*.047)
            ctr=hero+Z*1.38
            r,u,d=look(ctr+sun,ctr)
            shadowVP=S(.16,.16,-.028)@basis(r,u,-d).T@T(-ctr)
            self.smb.use();self.smb.clear(depth=1)
            ctx.enable_only(gl.DEPTH_TEST)
            setmat(self.sun,'VP',shadowVP)
            self.draw(shadowVP,True)
            self.fb.use();self.fb.clear()
            self.shadow.use(1)
            uni(self.scene,eye=tuple(eye),sun=tuple(sun),hero=tuple(hero),time=sec)
            setmat(self.scene,'VP',vp);setmat(self.scene,'lightVP',shadowVP)
            self.draw(vp)
            if j==0:
                self.mirror.use();self.mirror.clear()
                refl=T(0,0,-2.86)@S(1,1,-1)
                mirror_cam=cam(t) if cam else testcam(t)
                smoothVP,_,_=view(*mirror_cam[:3],[0,0],[0,0],mirror_cam[3],mirror_cam[5])
                reflVP=S(.837,.837,1)@smoothVP@refl
                uni(self.scene,eye=tuple(point(refl,eye)))
                setmat(self.scene,'VP',reflVP)
                self.draw(reflVP)
                self.refl.build_mipmaps(0,3);self.refl.use(5)
                self.fb.use()
                setmat(self.sky,'reflVP',reflVP)
            setmat(self.sky,'VP',vp)
            uni(self.sky,eye=tuple(eye),sun=tuple(sun),time=sec)
            setmat(self.sky,'rays',rays)
            self.quad[self.sky].render(vertices=3)
            self.sum.use()
            ctx.enable_only(gl.BLEND);ctx.blend_func=(gl.ONE,gl.ONE)
            self.colors.use(3);self.geom.use(4)
            uni(self.resolve,weight=1./N,phase=j*.75488)
            setmat(self.resolve,'rays',rays)
            self.quad[self.resolve].render(vertices=3)
            if j%16==15:ctx.finish()
        ctx.enable_only(0)
        self.out.use()
        self.result.build_mipmaps(0,7);self.result.use(3)
        self.quad[self.grade].render(vertices=3)
        return Image.frombytes('RGB',(self.w,self.h),self.out.read(components=3)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('-w',type=int,default=960)
    ap.add_argument('-n',type=int,default=8)
    ap.add_argument('-f',nargs='+',type=int,default=[88])
    ap.add_argument('--span',nargs=2,type=int)
    ap.add_argument('--step',type=int,default=1)
    ap.add_argument('-o',default='work/review')
    ap.add_argument('--master',action='store_true')
    ap.add_argument('--studio',action='store_true')
    ap.add_argument('--test',action='store_true')
    ap.add_argument('--keep',action='store_true')
    ap.add_argument('--shadow',type=int,default=2048)
    ap.add_argument('--shutter',type=float,default=.48)
    opt=ap.parse_args()
    out=Path(opt.o);out.mkdir(parents=True,exist_ok=True)
    fn=None
    if not opt.test:
        from camera import camera
        fn=camera
    r=Render(opt.w,not opt.studio,opt.shadow)
    t0=time.perf_counter()
    count=0
    for i in (range(*opt.span,opt.step) if opt.span else opt.f):
        dst=out/f'{i:04}.png'
        if opt.keep and dst.exists():continue
        tic=time.perf_counter()
        n=opt.n
        if opt.master:
            n=512 if (170<=i<246 or 618<=i<702) else (384 if i<54 or i>=702 else 256)
        im=r.frame(i,n,opt.shutter,fn)
        im.save(dst.with_suffix('.part'),'PNG',compress_level=2)
        dst.with_suffix('.part').replace(dst)
        count+=1
        print('%04d | %.3fs | avg %.3fs'%(i,time.perf_counter()-tic,(time.perf_counter()-t0)/count),flush=True)

