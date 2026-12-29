"""Depth-guided aperture reconstruction. Does not interpolate between frames."""
from model import *
from camera import camera,curve
from bake import gl,shadowV,setmat
from PIL import Image
import re,time
def counts():
    result=np.full(960,352,dtype=int)
    for name in ('batch','resume'):
        p=Path('work/'+name+'.log')
        if p.exists():
            for frame,count in re.findall(r'Saved (\d+)\s+(\d+) samples',p.read_text()):
                result[int(frame)]=int(count)
    saved=Path('src/samples.txt')
    if saved.exists():result=np.loadtxt(saved,dtype=int)
    return result
class Finish:
    def __init__(self):
        c=self.c=gl.create_standalone_context(require=430)
        base=np.load('work/base.npz')
        z=c.program(vertex_shader=shadowV,fragment_shader="""#version 430
        uniform float aperture,focus;
        out float coc;
        void main(){coc=aperture*abs(gl_FragCoord.w-1./focus);}
        """)
        self.geom=c.vertex_array(z,[(c.buffer(base['v'][:,:3].copy()),'3f','pos')],c.buffer(base['i']))
        self.depth=c.texture((960,540),1,dtype='f2')
        self.depth.repeat_x=self.depth.repeat_y=False
        self.df=c.framebuffer([self.depth],c.depth_renderbuffer(self.depth.size))
        self.src=c.texture((1920,1080),3,dtype='f1')
        self.src.repeat_x=self.src.repeat_y=False
        self.dst=c.simple_framebuffer(self.src.size,components=4)
        prog=c.program(vertex_shader="""#version 430
        void main(){gl_Position=vec4(-1.+vec2(gl_VertexID==1?4.:0.,gl_VertexID==2?4.:0.),0.,1.);}
        """,fragment_shader="""#version 430
        out vec4 color;
        uniform sampler2D src,depth;
        uniform float scale;
        uniform int frame;
        float hash(vec2 p){
            vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);
            return fract((q.x+q.y)*q.z);
        }
        void main(){
            if(gl_FragCoord.x<1. && gl_FragCoord.y<1.){
                color=vec4(float(frame%256),float(frame/256),197.,255.)/255.;return;
            }
            vec2 px=1./vec2(1920.,1080.);
            vec2 uv=gl_FragCoord.xy*px;
            float d=textureLod(depth,uv,2.1).x;
            d=mix(d,textureLod(depth,uv,3.5).x,.34);
            float sigma=clamp((d-1.15)*scale,0.,7.8);
            vec3 raw=textureLod(src,uv,0.).rgb;
            vec3 value=raw;
            if(sigma>.18){
                float l=max(0.,log2(max(.5,sigma))+.36);
                vec2 r=px*sigma*1.21;
                vec3 v=textureLod(src,uv,l).rgb*.188;
                for(int i=0;i<8;i++){
                    float a=float(i)*.78539816;
                    v+=textureLod(src,uv+r*vec2(cos(a),sin(a)),l).rgb*.1015;
                }
                float k=smoothstep(.18,1.03,sigma);
                float noise=hash(gl_FragCoord.xy+float(frame)*vec2(7.,17.))+hash(gl_FragCoord.yx+float(frame)*vec2(9.,3.))-1.;
                value=mix(raw,v+.012*noise,k);
            }
            color=vec4(value,1);
        }
        """)
        self.pass2=c.vertex_array(prog,[])
        prog['src']=0;prog['depth']=1
    def clean(self,i,n):
        c=self.c;t=i/60
        eye,vp,d,focus,width=camera(t)
        src=Path(f'work/frames/{i:04d}.png')
        pic=Image.open(src)
        self.src.write(pic.transpose(Image.Transpose.FLIP_TOP_BOTTOM).tobytes())
        self.src.build_mipmaps(max_level=5)
        c.enable_only(gl.DEPTH_TEST)
        self.df.use();self.df.clear(60.,0.,0.,1.,depth=1.)
        z=self.geom.program
        setmat(z,'light',vp)
        z['focus']=float(focus)
        z['aperture']=float(2.13*1920*curve(t)[-2]*2.2)
        self.geom.render()
        self.depth.build_mipmaps(max_level=5)
        c.enable_only(0)
        self.dst.use()
        self.src.use(0);self.depth.use(1)
        self.pass2.program['scale']=float(.76/np.sqrt(n))
        self.pass2.program['frame']=i
        self.pass2.render(vertices=3)
        raw=self.dst.read(components=3)
        if raw[:3]!=bytes([i%256,i//256,197]) or c.error!='GL_NO_ERROR':raise RuntimeError('GPU read error')
        dst=Image.frombytes('RGB',(1920,1080),raw)
        dst.putpixel((0,0),dst.getpixel((1,0)))
        return dst.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
def develop(items=None):
    target=Path('work/developed');target.mkdir(exist_ok=True)
    lens=Finish()
    samples=counts()
    start=time.time()
    for i in (range(960) if items is None else items):
        dst=target/f'{i:04d}.png'
        if dst.exists():continue
        tmp=dst.with_suffix('.tmp')
        lens.clean(i,samples[i]).save(tmp,'PNG',compress_level=1)
        tmp.replace(dst)
        if i%20==0 or items is not None:print('Developed',i,samples[i],round(time.time()-start,1),flush=True)
if __name__=='__main__':develop([int(v) for v in sys.argv[1:]] or None)
