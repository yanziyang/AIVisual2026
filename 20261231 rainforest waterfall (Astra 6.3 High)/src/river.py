"""Sanara • a small offline GL renderer. Run from the project directory."""
from pathlib import Path
from time import perf_counter as clock
import numpy as np, moderngl as gl
import argparse, subprocess, sys
from scipy.interpolate import CubicSpline
from PIL import Image
src=Path(__file__).resolve().parent
work=Path('work')
def read(name):return (src/name).read_text('utf8')
def unit(v):return v/np.linalg.norm(v)
def values(p,**ws):
    for k,v in ws.items():
        if k not in p:continue
        if isinstance(v,np.ndarray) and v.ndim==2:p[k].write(v.T.astype('f').tobytes())
        elif isinstance(v,(np.ndarray,tuple,list)):p[k].value=tuple(v)
        else:p[k].value=v
def basis(d,roll=0):
    z=-unit(np.array(d))
    x=unit(np.cross([0,1,0],z));y=np.cross(z,x)
    a,b=np.cos(roll),np.sin(roll)
    return np.stack([a*x+b*y,a*y-b*x,z])
def ortho(d):
    V=np.eye(4)
    V[:3,:3]=basis(-np.array(d))/np.array([29.,29.,35.])[:,None]
    V[:3,3]=V[:3,:3]@np.array([0,-6,-16.])
    V[2]*=-1
    return V
def projection(eye,B,fov,ratio,offset=(0,0)):
    near=.025;far=130
    P=np.diag([1/(fov*ratio),1/fov,(near+far)/(near-far),0.])
    P[3,2]=-1; P[2,3]=2*near*far/(near-far);P[:2,2]=-np.array(offset)
    V=np.eye(4);V[:3,:3]=B;V[:3,3]=-B@eye
    return P@V
sun=unit(np.array([.235,1.,-.41]))
sunVP=ortho(sun)
def texture(name):return (work/(name+'.tex')).read_bytes()

class Set:
    def __init__(self):
        self.c=c=gl.create_standalone_context(require=430)
        print(c.info['GL_RENDERER'],flush=True)
        self.parts=[]
        for f in sorted(work.glob('*.v')):
            self.parts.append((c.buffer(f.read_bytes()),c.buffer(f.with_suffix('.i').read_bytes())))
        assert self.parts,'First run src/grove.py'
    def vaos(self,prog):
        return [self.c.vertex_array(prog,[(v,'3f 3f 4f 1f','pos','normal','attr','species')],i,skip_errors=True) for v,i in self.parts]
    def bake(self):
        c=self.c
        c.enable_only(gl.DEPTH_TEST)
        program=c.program(vertex_shader=read("set.vert"),fragment_shader=read("depth.frag").replace("#cut",read("cut.glsl")))
        vaos=self.vaos(program)
        def raster(VP,F):
            F.use();F.clear(depth=1.)
            values(program,VP=VP,time=0.,baking=True)
            for v in vaos:v.render()
        sunDepth=c.depth_texture((7168,7168))
        sunF=c.framebuffer(depth_attachment=sunDepth)
        raster(sunVP,sunF)
        (work/'sun.map').write_bytes((np.frombuffer(sunDepth.read(),'f')*65535+.5).astype('u2').tobytes())
        # Multi-directional visibility and local contact in a shared irradiance volume.
        dims=(224,208,368)
        vol=c.texture3d(dims,4,dtype='f2')
        vol.bind_to_image(0,read=True,write=True)
        depth=c.depth_texture((2304,2304));depth.compare_func=''
        target=c.framebuffer(depth_attachment=depth)
        p=c.compute_shader(read('irradiance.comp'))
        N=72
        t0=clock()
        for i in range(N):
            z=1-2*(i+.5)/N;phi=i*2.399963
            d=np.array([np.sin(phi)*np.sqrt(1-z*z),z,np.cos(phi)*np.sqrt(1-z*z)])
            V=ortho(d)
            raster(V,target)
            depth.use(0)
            values(p,depthMap=0,sampleID=i,direction=d,lightVP=V,total=N)
            p.run(*[k//8 for k in dims]);c.memory_barrier()
            if i%8==7:
                c.finish();print('Visibility',i+1,'/',N,round(clock()-t0,2),flush=True)
        # Three views stamp wood, stone and porous foliage into the local grid.
        solid=c.texture3d(dims,1,np.zeros(dims,'u4').tobytes(),dtype='u4')
        solid.bind_to_image(1,read=True,write=True)
        pr=c.program(vertex_shader=read('set.vert'),fragment_shader=read('voxel.frag').replace('#cut',read('cut.glsl')))
        objects=self.vaos(pr)
        c.enable_only(0)
        for d in ([1,0,0],[0,.999,.001],[0,0,1]):
            values(pr,VP=ortho(d),baking=True)
            for obj in objects:obj.render()
        c.memory_barrier()
        cs=c.compute_shader(read('ambient.comp'))
        for z in range(0,368,16):
            values(cs,z0=z)
            cs.run(28,26,4)
            c.finish()
        c.memory_barrier()
        print('Ambient',round(clock()-t0,2),flush=True)
        (work/'volume.map').write_bytes(np.clip(np.frombuffer(vol.read(),np.float16).astype('f')*255+.5,0,255).astype('u1').tobytes())

# t, x y z, yaw, pitch, roll, vertical FOV
track=np.array([
 [0,  .72,3.7,36.7, -2,2,1,56],
 [2., .86,2.23,32., -3,1,0,55],
 [4., 1.15,.65,27.55, -4,3,-2,54],
 [5.5,.99,.0,24.6, -6,7,-3,55],
 [6.6,.51,-.92,22.8, -7,4,-4,61],
 [7.8,-.21,-1.32,21.13, -3,6,-2,65],
 [9.7,-.72,-1.15,18.6, 16,62,6,72],
 [10.7,-.7,-.96,17.5, 17,59,7,70],
 [11.9,-.41,-.69,16.13, 6,20,3,63],
 [13.,-.10,0,14.69, -2,10,0,56],
 [14.4,.28,.89,12.89, -7,13,-2,55],
 [17,1.06,1.6,9.99, -13,14,-1,62],
 [19.8,1.28,2.09,7.64, -18,15,2,72],
 [22,-.14,2.85,6.42, -7,23,2,73],
 [24,-2.14,3.89,5.6, 15,29,-1,73]])
curve=CubicSpline(track[:,0],track[:,1:],bc_type="natural")
def camera(t):
    # Settle the upward crane at the final frame.
    if t>22.6:
        u=min(1.,(t-22.6)/1.4)
        t=22.6+1.4*(u+u*u-u**3)
    a=curve(t)
    yaw,pitch,roll,fov=np.radians(a[3:])
    from math import cos,sin
    return a[:3],basis([sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)],roll),np.tan(fov*.5)

if __name__=='__main__' and 'bake' in sys.argv:
    Set().bake()
    sys.exit()

quad="""#version 430
out vec2 uv;
void main(){
    uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
    gl_Position=vec4(uv*2.-1.,0.,1.);
}"""
class Render(Set):
    def shader(self,name,vert=None):
        fs=read(name+'.frag').replace('#common',read('common.glsl')).replace('#cut',read('cut.glsl'))
        p=self.c.program(vertex_shader=read(vert+'.vert') if vert else quad,fragment_shader=fs)
        values(p,sunVP=sunVP,sun=sun,**self.units)
        return p
    def screen(self,name):
        p=self.shader(name)
        return p,self.c.vertex_array(p,[])
    def surface(self,size,depth=False,dtype='f2'):
        c=self.c
        t=c.texture(size,4,dtype=dtype)
        t.repeat_x=t.repeat_y=False
        d=c.depth_renderbuffer(size) if depth else None
        return c.framebuffer([t],d)
    def __init__(self,w,h):
        super().__init__()
        c=self.c
        self.w,self.h=w,h
        self.ratio=w/h
        self.units={}; self.textures=[]
        for name in ['mineral','slope','bark','field','water','random']:
            s=512 if name=='random' else 1536
            t=c.texture((s,s),4,texture('karst' if name=='mineral' else name))
            t.build_mipmaps()
            self.units[dict(water='waves',random='rnd').get(name,name)]=len(self.textures)
            self.textures.append(t)
        vol=c.texture3d((224,208,368),4,(work/'volume.map').read_bytes())
        vol.repeat_x=vol.repeat_y=vol.repeat_z=False
        self.units['volume']=len(self.textures);self.textures.append(vol)
        dep=np.fromfile(work/'sun.map','u2').astype('f')/65535.
        sm=c.depth_texture((7168,7168),data=dep.tobytes())
        sm.compare_func='<=';sm.repeat_x=sm.repeat_y=False
        self.units['solar']=len(self.textures);self.textures.append(sm)
        self.world=self.shader('set','set'); self.static=self.vaos(self.world)
        self.setup_falls()
        self.setup_shoal()
        self.overscan=1.125
        self.scene=self.surface((round(w*self.overscan),round(h*self.overscan)),True)
        self.mirror=self.surface((w,h),True)
        self.window=self.surface((w,h),True)
        self.finish=self.surface((w,h),dtype='f1')
        self.linear=self.surface((w,h),True)
        self.p,self.q=self.screen('resolve')
        self.aerial,self.rays=self.screen('light')
        self.upper=self.surface((w,h))
        self.lower=self.surface((w,h))
        self.exposure=self.surface((w,h),dtype='f4')
        self.join,self.combine=self.screen('lens')
        self.color,self.print=self.screen('print')
    def setup_shoal(self):
        c=self.c
        self.fish=p=self.shader('shoal','shoal')
        vertices=[]; indices=[]
        for part,(w,h) in enumerate([(36,20),(10,12),(8,3),(8,3),(4,3),(4,3)]):
            g=np.meshgrid(np.linspace(0,1,w+1),np.linspace(0,1,h+1))
            i=np.arange((h+1)*(w+1),dtype='i').reshape(h+1,w+1)[:-1,:-1].reshape(-1,1)
            indices.append(sum(len(v) for v in vertices)+i+np.int32([0,1,w+1,w+1,1,w+2]))
            vertices.append(np.stack([*g,g[0]*0+part],-1).reshape(-1,3))
        rng=np.random.default_rng(16)
        seeds=rng.random((24,4),dtype='f')
        self.school=c.vertex_array(p,[(c.buffer(np.concatenate(vertices).astype('f')),'3f','st'),
            (c.buffer(seeds),'4f /i','seed')],c.buffer(np.concatenate(indices).astype('i')))
    def setup_falls(self):
        c=self.c
        self.cascade=p=self.shader('cascade','cascade')
        rng=np.random.default_rng(934)
        R=rng.uniform
        ribbons=[]
        def strip(x,y,z,w,speed,drift,alpha):
            ribbons.append((x,y,z,w,speed,drift,R(),alpha))
        for i in range(4):strip(-.96,8.55,-.41+i*.107,1.78-i*.113,1.37+.09*i,R(-.12,.12),1.72)
        for i in range(28):
            x=R(-1.89,.008)
            strip(x,8.57+R(-.04,.04),R(-.34,-.04),R(.061,.42),R(1.46,2.09),R(-.25,.24),R(.43,1.32))
        for x,z,w in [(-2.14,.14,.14),(-2.34,.23,.065),(.32,.17,.21),(.57,.13,.098)]:
            for j in range(4):strip(x+R(-w,w)*.34,8.47,z,R(.46,1.08)*w,R(.87,1.43),R(-.16,.16),R(.44,1.26))
        for i in range(38):
            strip(R(-2.37,.61),8.52,R(-.15,.31),R(.014,.06),R(1.29,1.92),R(-.24,.24),R(.11,.6))
        ny,nx=109,42
        g=np.meshgrid(np.linspace(-.5,.5,nx),np.linspace(-1.35,1.38,ny))
        g[1][:]=np.linspace(-.21,1.38,ny)[:,None]
        g[1][0,:]=-.48
        i=np.arange(nx*ny,dtype='i').reshape(ny,nx)[:-1,:-1].reshape(-1,1)+np.int32([0,1,nx,nx,1,nx+1])
        self.sheets=c.vertex_array(p,[(c.buffer(np.stack(g,-1).astype('f')),'2f','st'),
              (c.buffer(np.array(ribbons,'f')),'4f 4f /i','startWidth','jet')],c.buffer(i))
        self.nstrips=len(ribbons)
        self.motes=p=self.shader('spray','spray')
        self.drops=c.vertex_array(p,[(c.buffer(np.array([[-1,-1],[1,-1],[-1,1],[1,1]],'f')),'2f','corner'),
          (c.buffer(rng.random((84200,4),dtype='f')),'4f /i','seed')])
    def draw(self,target,eye,B,F,t,side=0.,delta=(0.,0.)):
        c=self.c
        target.use();target.clear(.93,1.48,1.77,80.)
        c.enable_only(gl.DEPTH_TEST)
        VP=projection(eye,B,F,self.ratio,delta)
        values(self.world,VP=VP,time=t,eye=eye,clipSide=side,baking=False)
        for vao in self.static:vao.render()
        if 1.<t<13.5 and side<=0:
            values(self.fish,VP=VP,eye=eye,time=t,clipSide=side)
            self.school.render(instances=24)
        if side:self.transparent(target,VP,eye,B,t,side)
        return VP
    def transparent(self,target,VP,eye,B,t,side):
        c=self.c
        if side>=0.:
            c.enable(gl.BLEND)
            c.blend_func=gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE
            target.depth_mask=False
            values(self.cascade,VP=VP,eye=eye,time=t,clipSide=side)
            self.sheets.render(instances=self.nstrips)
            target.depth_mask=True
            c.disable(gl.BLEND)
        c.enable(gl.BLEND)
        c.blend_func=gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE
        target.depth_mask=False
        values(self.motes,VP=VP,eye=eye,time=t,clipSide=side,right=B[0],up=B[1])
        self.drops.render(gl.TRIANGLE_STRIP,vertices=4,instances=84200 if t<9 else 73000)
        target.depth_mask=True
        c.disable(gl.BLEND)
        return VP
    def side(self,t,jitter,e,B,f,output):
        c=self.c
        V=self.draw(self.scene,e,B,f*self.overscan,t,delta=-jitter/self.overscan)
        r=np.array([1.,-1.,1.])
        M=self.draw(self.mirror,r*e,B*r[None,:],f*1.44,t,1. if e[1]>0 else -1.)
        U=V
        if e[1]<0.:
            U=self.draw(self.window,e,basis([0.,.96,-.51]),1.28,t,1.)
        c.enable_only(gl.DEPTH_TEST)
        self.linear.use()
        self.linear.clear()
        full=projection(e,B,f,self.ratio,-jitter)
        for i,fb in enumerate([self.scene,self.mirror,self.window]):fb.color_attachments[0].use(8+i)
        values(self.p,scene=8,mirror=9,windowTex=10,view=B.T,time=t,eye=e,VP=V,mirrorVP=M,windowVP=U,
            span=(self.ratio*f,f),overscan=self.overscan,offset=jitter)
        values(self.p,fullVP=full)
        self.q.render(vertices=3)
        self.transparent(self.linear,full,e,B,t,1. if e[1]>0. else -1.)
        c.enable_only(0)
        output.use()
        self.linear.color_attachments[0].use(11)
        values(self.aerial,frame=11,time=t,eye=e,view=B.T,span=(self.ratio*f,f),offset=jitter)
        self.rays.render(vertices=3)
    def sample(self,t,n=1,fps=48):
        e,B,f=camera(t)
        c=self.c
        self.exposure.use()
        self.exposure.clear()
        for i,tex in enumerate(self.textures):tex.use(i)
        for i in range(n):
            phase=(i+.5)/n-.5
            dt=t+phase*.48/fps
            pos,view,F=camera(dt)
            if n>1:
                j=np.array([((.5+(i-(n-1)*.5)*p)%1.-.5) for p in [.754877666,.569840296]])
                theta=i*2.399963
                focus=np.interp(t,[0,2,5,6.8,8.4,9.8,13.,18.,24.],[6.,9.,16.,3.,1.68,6.,10.,7.5,5.])
                aperture=.0049*np.sqrt((i*.7297+.28)%1.)
                off=aperture*np.array([np.cos(theta),np.sin(theta)])
                pos+=view[0]*off[0]+view[1]*off[1]
                j-=off*self.h/(2*F*focus)
                jitter=j*np.array([2./self.w,2./self.h])
            else:jitter=np.zeros(2)
            height=pos[1]
            if height>=-.25:
                a=pos.copy()
                a[1]=max(.074,height)
                self.side(dt,jitter,a,view,F,self.upper)
            if height<=.25:
                a=pos.copy()
                a[1]=min(-.074,height)
                self.side(dt,jitter,a,view,F,self.lower)
            self.exposure.use()
            c.enable_only(gl.BLEND)
            c.blend_func=gl.ONE,gl.ONE
            self.upper.color_attachments[0].use(12)
            self.lower.color_attachments[0].use(13)
            values(self.join,positive=12,negative=13,height=height,view=view.T,span=(self.ratio*F,F),time=dt,gain=1./n)
            self.combine.render(vertices=3)
            c.disable(gl.BLEND)
        self.finish.use()
        img=self.exposure.color_attachments[0]
        img.build_mipmaps(max_level=7)
        img.use(12)
        values(self.color,frame=12,time=t,eye=e)
        self.print.render(vertices=3)
    def still(self,t,n=1,fps=48):
        self.sample(t,n,fps)
        img=Image.frombytes("RGB",(self.w,self.h),self.finish.read(components=3,alignment=1))
        return img.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('times',type=float,nargs='*')
    ap.add_argument('-w',type=int,default=960)
    ap.add_argument('-n',type=int,default=1)
    a=ap.parse_args()
    r=Render(a.w,round(a.w*9/16))
    for t in a.times:
        start=clock()
        image=r.still(t,a.n)
        print('Time',t,'took',round(clock()-start,3),flush=True)
        image.save(work/f'f{t:g}.jpg',quality=96,subsampling=0)
