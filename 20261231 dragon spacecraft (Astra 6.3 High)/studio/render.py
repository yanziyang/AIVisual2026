import os,sys,time,subprocess,argparse,glob
os.chdir(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0,'lib')
from shots import *
import moderngl as gl
from PIL import Image
from pathlib import Path
start=time.perf_counter()
def log(*args):print('%7.2f'%(time.perf_counter()-start),*args,flush=True)
opt=argparse.ArgumentParser()
opt.add_argument('--width',type=int,default=960)
opt.add_argument('--samples',type=int,default=1)
opt.add_argument('--test',type=float,nargs='+')
opt.add_argument('--out',default='screen')
opt.add_argument('--begin',type=int,default=0)
opt.add_argument('--end',type=int,default=1152)
opt.add_argument('--shutter',type=float,default=.42)
opt.add_argument('--physical',action='store_true')
opt.add_argument('--short',action='store_true')
args=opt.parse_args()
if args.short:
 from brief import camera,cuts
W=args.width;H=W*9//16;size=(W,H)
c=gl.create_standalone_context()
log(c.info['GL_RENDERER'],size)
def shader(name):return Path(name+'.glsl').read_text()
def put(p,**values):
 for key,v in values.items():
  if key not in p:continue
  u=p[key]
  if isinstance(v,np.ndarray) and v.ndim==2:u.write(v.T.astype('f').tobytes())
  elif isinstance(v,(list,tuple,np.ndarray)):u.value=tuple(float(a) for a in v)
  else:u.value=v
def tex(im,mode='RGB',mip=True):
 im=im.convert(mode)
 t=c.texture(im.size,len(mode),im.tobytes())
 if mip:t.build_mipmaps();t.anisotropy=4.
 return t
def unit(x):return x/np.linalg.norm(x)
fullscreen="""#version 330
out vec2 coord;
void main(){
 coord=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(coord*2.-1.,0.,1.);
}"""
def effect(f,define=''):
 p=c.program(vertex_shader=fullscreen,fragment_shader=shader(f).replace('#version 330','#version 330\n'+define+'\n'))
 put(p,res=size,ground=0,clouds=1,noiseMap=2,frame=0,depthMap=1)
 return p,c.vertex_array(p,[])
sky=effect('sky');ao=effect('finish','#define AMBIENT');dof=effect('finish','#define LENS')
final=effect('finish');acc=effect('finish','#define ACCUM')
disc=effect('finish','#define DISC');glare=c.simple_framebuffer((1,1),components=1,dtype='f2')
glare=c.framebuffer([c.texture((1,1),1,dtype='f2')])
put(final[0],glare=1)
vert="""#version 330
in vec3 position;
uniform mat4 vp;
uniform vec3 shift;
#ifndef SHADOW
in vec3 norm;
in vec2 tc;
in vec3 diffuse,material;
out vec3 P,N,base,props,localP;
out vec2 uv;
#endif
void main(){
 vec3 w=position+shift;
 gl_Position=vp*vec4(w,1.);
#ifndef SHADOW
 P=w;N=norm;uv=tc;localP=position;
 base=diffuse;props=material;
#endif
}"""
main=c.program(vertex_shader=vert,fragment_shader=shader('light'))
shadow=c.program(vertex_shader=vert.replace('#version 330','#version 330\n#define SHADOW'),fragment_shader='#version 330\nvoid main(){}')
put(main,albedo=0,noiseMap=2,wideShadow=3,portShadow=4,shipShadow=5,ambientMap=6,cloudMap=7)
def fb(depth=False,output=False):
 t=c.texture(size,3 if output else 4,dtype='f1' if output else 'f2')
 t.repeat_x=t.repeat_y=False
 d=c.depth_texture(size) if depth else None
 if d:d.compare_func='';d.repeat_x=d.repeat_y=False;d.filter=(gl.NEAREST,gl.NEAREST)
 return c.framebuffer([t],d)
def passfx(fx,target,*textures,**uniforms):
 target.use()
 for i,t in enumerate(textures):t.use(i)
 put(fx[0],**uniforms);fx[1].render(vertices=3)
def rgb(f):return f.color_attachments[0]
scene=fb(True);shade=fb();lens=fb();total=c.framebuffer([c.texture(size,4,dtype='f4')]);screen=fb(output=True)
rgb(total).repeat_x=rgb(total).repeat_y=False
earth=tex(Image.open('earth.jpg'));cloud=tex(Image.open('cloudmap.jpg'),'L')
noise=tex(Image.fromarray(np.random.default_rng(17).integers(0,256,(512,512,3),dtype='u1')))
hull=tex(Image.open('hull.png'))
blank=tex(Image.new('RGB',(8,8),'#b1b1b2'))
maps=[]
for i in range(3):
 d=c.depth_texture((4096,4096));d.compare_func='<=';d.repeat_x=d.repeat_y=False
 maps.append(c.framebuffer(depth_attachment=d))
ambientDepth=c.depth_texture((2048,2048));ambientDepth.compare_func='<=';ambientDepth.repeat_x=ambientDepth.repeat_y=False
maps.append(c.framebuffer(depth_attachment=ambientDepth))
log('buffers and planet')
class Part:
 def __init__(self,idx):
  path='batch%d'%idx if type(idx)==int else idx
  with np.load(path+'.npz') as a:
   v=a['v'];f=a['f']
   if type(idx)==int:
    path='map%d.tga'%idx;self.texture=tex(Image.open(path),'RGBA') if os.path.exists(path) else blank
    self.idx=idx;fmt='3f 3f 2f';attribs=['position','norm','tc']
    ranges=a['ranges']
   else:
    self.texture=hull;self.idx=-1;fmt='3f 3f 2f 3f 3f';attribs=['position','norm','tc','diffuse','material']
    if idx=='dragon' and args.short:
     # Roll the vehicle about its longitudinal axis for the reference framing.
     phi=2.77
     rot=V([[cos(phi),-sin(phi)],[sin(phi),cos(phi)]])
     v[:,1:3]=v[:,1:3]@rot.T;v[:,4:6]=v[:,4:6]@rot.T
    ranges=V([[0,f.size,*v[:,:3].min(0),*v[:,:3].max(0)]])
   vbo=c.buffer(v);ibo=c.buffer(f)
   self.va=c.vertex_array(main,[(vbo,fmt,*attribs)],ibo)
   self.sh=c.vertex_array(shadow,[(vbo,'3f %dx'%(v.strides[0]-12),'position')],ibo)
   self.ranges=ranges[:,:2].astype(int)
   self.center=(ranges[:,2:5]+ranges[:,5:8])*.5
   self.extent=(ranges[:,5:8]-ranges[:,2:5])*.5
 def render(self,planes,depth):
  outside=np.any(self.center@planes[:,:3].T+planes[:,3]+self.extent@np.abs(planes[:,:3]).T<0,axis=1)
  if outside.all():return
  vao=self.sh if depth else self.va
  if not depth:put(main,part=float(self.idx));self.texture.use(0)
  if not outside.any():vao.render()
  else:
   for first,count in self.ranges[~outside]:vao.render(vertices=int(count),first=int(first))
iss=[Part('adapter')]+[Part(i) for i in range(45)]
dragon=[Part('dragon')];ring=[Part('capture')]
log('meshes ready')
def draw(group,vp,dx=0.,depth=False):
 put(shadow if depth else main,vp=vp,shift=(dx,0,0))
 mat=vp.copy();mat[:,3]+=mat[:,0]*dx
 planes=np.vstack([mat[3]+mat[:3],mat[3]-mat[:3]])
 for obj in group:obj.render(planes,depth)
def sunview(L,p,w,d):
 A=unit(np.cross([0,1,0],L));B=np.cross(L,A)
 M=np.eye(4);M[:3,:3]=V([A/w,B/w,-L/d]);M[:3,3]=-M[:3,:3]@V(p)
 return M
cache={}
def renderDepth(idx,M,groups):
 maps[idx].use();maps[idx].clear(depth=1)
 for obj,dx in groups:draw(obj,M,dx,True)
def sample(t,jitter,seed,weight,index):
 i,eye,target,fov,roll,x,light,exposure,aperture,focus=camera(t)
 L=unit(V(light));forward=unit(target-eye);side=unit(np.cross(forward,[0,1,0]))
 if args.physical:
  # Integrate over the solar disc and a Fibonacci lattice of incident directions.
  k=(index*17)%args.samples;theta=2.39996322973*k
  U=unit(np.cross(L,[0,1,0]));B=np.cross(U,L)
  L=unit(L+.00465*sqrt((k+.5)/args.samples)*(U*cos(theta)+B*sin(theta)))
  theta=2.39996322973*index
  y=(index+.5)*2/args.samples-1.;r=sqrt(1.-y*y)
  ray=V([r*cos(theta),y,r*sin(theta)])
  radius=max(3.1,min(80.,np.linalg.norm(eye-target)*tan(radians(fov)*.5)*2.42+2.2))
  occ=sunview(ray,target,radius,80.)
  c.enable_only(gl.DEPTH_TEST)
  renderDepth(3,occ,[(dragon,x),(ring,max(0.,x)),(iss,0.)])
  put(main,skyWeight=1.,skyDir=ray,occMatrix=occ,occSize=radius)
 up=np.cross(side,forward);a=radians(roll);side=cos(a)*side+sin(a)*up;up=np.cross(side,forward)
 basis=np.array([side,up,forward])
 view=np.eye(4);view[:3,:3]=basis;view[:3,3]=-basis@eye
 zoom=tan(radians(fov)*.5)
 near=.08;far=500
 projection=V([[H/W/zoom,0,-jitter[0],0],[0,1/zoom,-jitter[1],0],[0,0,(far+near)/(far-near),-2*far*near/(far-near)],[0,0,1,0]])
 vp=projection@view
 c.enable_only(gl.DEPTH_TEST)
 wide=sunview(L,[-16.,2.,0.],74,90);local=sunview(L,[0.,0.,0.],7.5,54)
 xs=max(0.,x);ship=sunview(L,[x+3.42,0.,0.],5.25,7.)
 if tuple(L)!=cache.get('sun'):
  renderDepth(0,wide,[(iss,0.)]);renderDepth(1,local,[(iss,0.)]);cache['sun']=tuple(L);cache.pop('move',None)
 if (tuple(L),xs-x)!=cache.get('move'):
  renderDepth(2,ship,[(dragon,x),(ring,xs)]);cache['move']=(tuple(L),xs-x)
 scene.use();scene.clear()
 c.disable(gl.DEPTH_TEST)
 passfx(sky,scene,earth,cloud,noise,camera=basis.T,zoom=zoom,sun=L,jitter=jitter,time=t)
 c.enable(gl.DEPTH_TEST)
 for j,m in enumerate(maps):m.depth_attachment.use(3+j)
 cloud.use(7)
 put(main,sun=L,eye=eye,wideMatrix=wide,portMatrix=local,shipMatrix=ship,time=t)
 draw(dragon,vp,x);draw(ring,vp,xs);draw(iss,vp)
 c.disable(gl.DEPTH_TEST)
 s=basis@L
 cache['sunUV']=(.5+s[0]*H/(2*W*s[2]*zoom),.5+s[1]/(2*s[2]*zoom)) if s[2]>.2 else (-2.,-2.)
 passfx(disc,glare,rgb(scene),scene.depth_attachment,sunUV=cache['sunUV'],zoom=zoom)
 passfx(ao,shade,rgb(scene),scene.depth_attachment,seed=seed,zoom=zoom)
 layer=shade
 if aperture:
  passfx(dof,lens,rgb(shade),seed=seed,focus=focus,aperture=aperture*W/1920)
  layer=lens
 c.enable(gl.BLEND);c.blend_func=gl.ONE,gl.ONE
 passfx(acc,total,rgb(layer),weight=weight);c.disable(gl.BLEND)
 return exposure
def frame(t):
 total.use();total.clear()
 n=args.samples
 for j in range(n):
  f=(j+.5)/n-.5
  tt=t+f*args.shutter/24
  if any(min(t,tt)<k<=max(t,tt) for k in cuts):tt=t
  # Low-discrepancy subpixel sequence uncorrelated with shutter time.
  jitter=(2*((.5+j*.754877666)%1-.5)/W,2*((.5+j*.569840296)%1-.5)/H)
  exposure=sample(tt,jitter,float((j*73+1)%217),1./n,j)
  # Bound queued GPU work on integrated graphics during long exposures.
  if j%6==5:c.finish()
 rgb(total).build_mipmaps(0,6)
 fade=smooth((t+.02)/.86)*smooth((48.-t)/1.36) if not args.short else smooth((14.-t)/.5)
 passfx(final,screen,rgb(total),rgb(glare),sunUV=cache['sunUV'],fade=fade,seed=float((t*24)%129),exposure=exposure)
 return screen.read(components=3,alignment=1)
if args.test:
 for t in args.test:
  a=frame(t);im=Image.frombytes('RGB',size,a).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
  im.save('%s-%05.2f.jpg'%(args.out,t),quality=96,subsampling=0)
  log(t)
else:
 cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','%dx%d'%size,'-r','24','-i','-','-vf','vflip,scale=1920:1080:flags=lanczos:out_color_matrix=bt709,format=yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:v','libx264','-preset','medium','-crf','14','-threads','4',args.out+'.mp4']
 proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
 for number in range(args.begin,args.end):
  pixels=frame(number/24)
  check=pixels[::7879]
  if (number>args.begin and check==prior) or (max(check)<10 and .3<number/24<cuts[-1]-.35):
   proc.stdin.close()
   proc.wait()
   raise RuntimeError('GPU readback failed at frame %d'%number)
  prior=check
  proc.stdin.write(pixels)
  if (number-args.begin)%6==0:log('frame',number)
 proc.stdin.close();assert proc.wait()==0
 log('complete')
