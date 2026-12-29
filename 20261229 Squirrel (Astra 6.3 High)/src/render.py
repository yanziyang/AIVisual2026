from mesh import *
from stage import *
import sys,time,argparse
sys.path.insert(0,'work/lib')
import moderngl as gl
from PIL import Image
QUAD="""#version 430
out vec2 uv;
void main(){uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(uv*2.-1.,.999999,1.);}
"""
SKY="""#version 430
in vec2 uv;
out vec4 frag;
uniform mat4 invVP;
uniform vec3 sun,eye;
void main(){
 vec4 w=invVP*vec4(uv*2.-1.,0,1);
 vec3 d=normalize(w.xyz/w.w-eye);
 float c=max(dot(sun,d),0.);
 vec3 h=mix(vec3(1.51,1.37,1.18),vec3(.163,.51,1.16),smoothstep(-.06,.63,d.y));
 frag=vec4(h+vec3(1.,.61,.22)*(pow(c,8.)*.65+pow(c,100.)*1.7+pow(c,1100.)*4.+pow(c,3020.)*21.),1.);
}"""
SUM="""#version 430
in vec2 uv;out vec4 frag;uniform sampler2D img;uniform float weight;
void main(){frag=vec4(texture(img,uv).rgb*weight,1.);}
"""
def setu(prog,**kw):
    for key,a in kw.items():
        if key not in prog:continue
        if isinstance(a,np.ndarray) and a.ndim>=2:prog[key].write(a.swapaxes(-2,-1).astype('f').tobytes())
        else:prog[key].value=tuple(a) if isinstance(a,np.ndarray) else a
def axes(eye,target,roll=0):
    z=unit(eye-target);x=unit(np.cross(Y,z));y=np.cross(z,x)
    return rz(-roll)@np.array([x,y,z])
def view(pos,axis):
    m=np.eye(4);m[:3,:3]=axis;m[:3,3]=-axis@pos;return m
def ortho(center,dir,width):
    return np.diag([1/width,1/width,-1/144,1])@view(center,axes(dir,O))
def camera(pos,axis,lens,shift):
    M=np.eye(4);M[0,0]=1/lens;M[1,1]=16/9/lens
    M[:2,2]=-shift*v(1,16/9);M[2]=[0,0,-1.0001,-.040002];M[3]=[0,0,-1,0]
    return M@view(pos,axis)
def load(name):return np.load('work/'+name+'.npy')
class Renderer:
    def __init__(self,w):
        self.ctx=c=gl.create_standalone_context(require=430)
        print(c.info['GL_RENDERER'],w,flush=True)
        self.w=w;size=(w,w*9//16)
        def prog(vert,frag):return c.program(vertex_shader=vert,fragment_shader=frag)
        vs=(home/'world.vert').read_text()
        self.p=prog(vs,(home/'world.frag').read_text())
        self.shadow=prog(vs,'#version 430\nvoid main(){}')
        self.mesh={}
        def screen(source):
            p=prog(QUAD,source);return p,c.vertex_array(p,[])
        self.sky=screen(SKY);self.sum=screen((home/'light.frag').read_text())
        self.grade=screen((home/'grade.frag').read_text())
        self.base=c.texture(size,4,dtype='f2')
        self.depth=c.depth_texture(size);self.depth.compare_func=''
        self.depth.filter=(gl.NEAREST,gl.NEAREST);self.depth.repeat_x=self.depth.repeat_y=False
        self.main=c.framebuffer([self.base],self.depth)
        self.acc=c.texture(size,4,dtype='f4');self.acc.repeat_x=self.acc.repeat_y=False
        self.total=c.framebuffer([self.acc])
        self.result=c.simple_framebuffer(size)
        self.maps=[]
        for n in (2048,3072):
            a=c.depth_texture((n,n));a.repeat_x=a.repeat_y=False;a.compare_func='<='
            self.maps.append(c.framebuffer(depth_attachment=a))
        rng=np.random.default_rng(567)
        self.grain=c.texture((512,512),1,rng.integers(0,256,(512,512),dtype='u1').tobytes())
        self.grain.build_mipmaps()
        setu(self.p,grain=3,closeMap=1,farMap=2)
        c.blend_func=gl.ONE,gl.ONE
    def sync(self,names):
        c=self.ctx
        for name in list(self.mesh):
            if name not in names:
                for a in self.mesh.pop(name):a.release()
        for name in names:
            if name in self.mesh:continue
            buf=c.buffer(load(name+'-v'));idx=c.buffer(load(name+'-i'))
            def vao(p):return c.vertex_array(p,[(buf,'3f 3f 3f 3f 1f 1f','vertex','normal','color','coord','kind','joint')],idx,skip_errors=True)
            self.mesh[name]=[vao(self.p),vao(self.shadow),buf,idx]
    def frame(self,t,scene,samples,steps=1):
        c=self.ctx;w=self.w
        eye,target,lens,focus,aperture,roll,sun,b,center,radius,names=scene(t)
        self.sync(names)
        self.total.use();self.total.clear()
        rng=np.random.default_rng(145)
        seq=rng.permutation(samples)
        offsets=(rng.random((samples,2))-.5)*2/w
        if samples==1:offsets*=0
        for j in range(samples):
            if j%12==11:c.finish()
            if j%sak(samples,steps)==0:
                tt=t+((j+sak(samples,steps)*.5)/samples-.5)*.016
                eye,target,lens,focus,aperture,roll,sun,b,center,radius,_=scene(tt)
                basis=axes(eye,target,roll)
                near=ortho(center,sun,radius);far=ortho(center,sun,36.)
                c.enable_only(gl.DEPTH_TEST)
                for k,M in enumerate([near,far]):
                    if k==1 and j:continue
                    sm=self.maps[k];sm.use();sm.clear()
                    setu(self.shadow,VP=M,bones=b,time=tt)
                    for name in names:
                        if name in ('water','air','hills') or (not k and name in ('woods','grove','arch')):continue
                        self.mesh[name][1].render()
                    if k:far0=M
                setu(self.p,bones=b,time=tt,sun=sun,nearVP=near,farVP=far0)
            i=seq[j];ang=i*2.39996323
            delta=v(cos(ang),sin(ang))*sqrt((i+.5)/samples)*aperture if samples>1 else v(0,0)
            pos=eye+delta@basis[:2]
            VP=camera(pos,basis,lens,offsets[j]+delta/(lens*focus))
            self.main.use();self.main.clear()
            c.enable_only(gl.DEPTH_TEST)
            for loc,sm in enumerate(self.maps):sm.depth_attachment.use(loc+1)
            self.grain.use(3)
            setu(self.p,VP=VP,eye=pos)
            for name in names:self.mesh[name][0].render()
            setu(self.sky[0],invVP=np.linalg.inv(VP),sun=sun,eye=pos)
            self.sky[1].render(vertices=3)
            self.total.use();c.enable_only(gl.BLEND)
            self.base.use(0);self.depth.use(4);setu(self.sum[0],weight=1/samples,depthTex=4,farMap=2,lens=lens,iteration=float(j),invVP=np.linalg.inv(VP),farVP=far0,eye=pos,sun=sun);self.sum[1].render(vertices=3)
        c.enable_only(0);self.result.use();self.acc.build_mipmaps();self.acc.use(0)
        setu(self.grade[0],time=t)
        self.grade[1].render(vertices=3)
        return Image.frombytes('RGB',self.result.size,self.result.read(components=3)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
def sak(n,m):return max(1,n//m)
if __name__=='__main__':
    import cut as shots
    p=argparse.ArgumentParser()
    p.add_argument('-w',type=int,default=768);p.add_argument('-n',type=int,default=4);p.add_argument('-s',type=int,default=1)
    p.add_argument('times',nargs='+',type=float);p.add_argument('-o',default='view')
    args=p.parse_args()
    r=Renderer(args.w)
    for t in args.times:
        start=time.monotonic();im=r.frame(t,shots.shot(t),args.n,args.s)
        im.save('work/'+args.o+str(t)+'.png',compress_level=1)
        print(t,round(time.monotonic()-start,3),flush=True)
