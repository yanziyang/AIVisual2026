import time,sys,subprocess
from pathlib import Path
import moderngl as gl
from anatomy import *
from edit import scene,cuts
from scipy.ndimage import gaussian_filter
from PIL import ImageDraw,ImageFont
W=int(sys.argv[1]);H=W*9//16
start=time.monotonic()
ctx=gl.create_standalone_context()
print(ctx.info['GL_RENDERER'],flush=True)
rng=np.random.default_rng(322)
def values(p,**kw):
    for k,v in kw.items():
        if k in p:p[k].value=v
def program(v,f):
    return ctx.program(vertex_shader=v,fragment_shader=Path(f+'.frag').read_text())
def full(f):
    p=program("""#version 330
    out vec2 uv;
    void main(){uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
    gl_Position=vec4(2.*uv-1.,.99999,1.);}""",f)
    vao=ctx.vertex_array(p,[])
    def render(**kw):
        values(p,**kw)
        vao.render(vertices=3)
    return render
bg,post=map(full,['sea','finish'])
def texture(size,c,b,wrap=False):
    tx=ctx.texture(size,c,b)
    tx.repeat_x=tx.repeat_y=wrap
    tx.build_mipmaps()
    return tx
def load(n):
    im=Image.open(n+'.png').convert('RGB')
    return texture(im.size,3,im.tobytes())
plates=list(map(load,['reef','deep','gorge','eye','bite']))
def noise(s=10):
    a=gaussian_filter(rng.normal(size=(512,512)),s,mode='wrap')
    return a/a.std()
noiseT=texture((512,512),2,np.clip(125+55*np.stack([noise(6),noise(9)],-1),0,255).astype('u1').tobytes(),True)
# Trace refracted parallel rays through a continuous periodic height field
y,x=np.indices((1536,1536))/3
from scipy.ndimage import map_coordinates
field=noise(15)+.121*noise(6)
gy,gx=np.gradient(field)
coords=np.stack([y,x])
iy=np.rint(y+map_coordinates(gy,coords,mode='grid-wrap')*190).astype(int)%512
ix=np.rint(x+map_coordinates(gx,coords,mode='grid-wrap')*190).astype(int)%512
light=gaussian_filter(np.bincount((iy*512+ix).ravel(),minlength=512**2).reshape(512,512).astype(float),1.43,mode='wrap')
caustics=texture((512,512),1,np.clip((light-4)*10,0,255).astype('u1').tobytes(),True)
del x,y,coords,iy,ix
title=Image.new('L',(3840,2160));draw=ImageDraw.Draw(title)
font=ImageFont.truetype('C:/Windows/Fonts/BASKVILL.TTF',300)
letters='JURASSIC SEAS'
widths=[font.getlength(c)+44 for c in letters]
x=(3840-sum(widths)+44)/2
for char,dx in zip(letters,widths):
    draw.text((x,1171),char,255,font=font,anchor='ls')
    x+=dx
typeT=texture(title.size,1,title.tobytes())
animal=program(Path('swim.vert').read_text(),'skin')
bodies=[]
for k in range(3):
    v,i=mesh(k);size,b=skin(k)
    bodies.append((ctx.vertex_array(animal,[(ctx.buffer(v),'3f 2f 2f','pos','tex','joint')],ctx.buffer(i)),texture(size,3,b),size[0]/size[1]))
spray=program(Path('spray.vert').read_text(),'spray')
dust=ctx.vertex_array(spray,[(ctx.buffer(rng.random((3800,4),dtype='f')),'4f','seed')])
bait=program(Path('shoal.vert').read_text(),'shoal')
def baitfish():
    sections=[(-.5,.001),(-.39,.066),(-.2,.098),(.06,.077),(.21,.043),(.30,.016)]
    points=[];tris=[]
    for j,(a,b) in enumerate(sections):
        for i in range(8):
            points.append([a,b*np.cos(i*np.pi/4),b*.52*np.sin(i*np.pi/4)])
            p=j*8+i;q=j*8+(i+1)%8
            if j:tris.extend([p,q,p-8,p-8,q,q-8])
    points.extend([(.25,0,0),(.50,.129,0),(.426,0,0),(.50,-.129,0),(-.13,.077,0),(.04,.153,0),(.07,.063,0)])
    tris.extend([48,49,50,50,51,48,52,53,54])
    return ctx.buffer(np.array(points,'f')),ctx.buffer(np.array(tris,'i'))
vb,ib=baitfish()
seeds=rng.standard_normal((1000,4)).astype('f');seeds[:,3]=rng.random(1000)
school=ctx.vertex_array(bait,[(vb,'3f','pos'),(ctx.buffer(seeds),'4f/i','seed')],ib)
samples=4
layers=[ctx.texture((W,H),4) for n in range(samples)]
depthbuf=ctx.depth_renderbuffer((W,H))
targets=[ctx.framebuffer(layer,depthbuf) for layer in layers]
for layer in layers:layer.repeat_x=layer.repeat_y=False
final=ctx.framebuffer(ctx.renderbuffer((W,H),components=4))
ctx.blend_func=gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA
def expose(t,main):
    opts=scene(t)
    main.use();main.clear(depth=1.)
    env=opts['env']
    plates[env].use(0);noiseT.use(1)
    ctx.enable_only(0)
    bg(plate=0,noiseMap=1,camera=opts['cam'],time=t,env=env,gain=opts['gain'])
    ctx.enable_only(gl.DEPTH_TEST)
    caustics.use(1)
    water=[(.011,.52,.68),(.01,.28,.45),(.009,.34,.43)][min(env,2)]
    for k,x,y,length,depth,yaw,pitch,roll,haze,phase,key in opts['cast']:
        geo,tx,ratio=bodies[k]
        tx.use(0)
        values(animal,skin=0,lightmap=1,ratio=ratio,kind=k,phase=phase,angles=(yaw,pitch,roll),center=((x-.5)*depth/0.72,(.5-y)*depth/1.28,-depth),body=length*depth/.72,haze=haze,time=t,key=key,water=water)
        geo.render()
    for n,g,spread,panic in opts['shoals']:
        values(bait,group=g,spread=spread,panic=panic,time=t)
        school.render(instances=n)
    ctx.enable_only(gl.BLEND|gl.PROGRAM_POINT_SIZE|gl.DEPTH_TEST)
    main.depth_mask=False
    values(spray,time=t,scale=W/1920,run=opts['run'],drift=opts['drift'],bubbles=opts['foam'])
    dust.render(gl.POINTS)
    main.depth_mask=True
    ctx.enable_only(0)
def render(t):
    opts=scene(t)
    for i in range(samples):
        expose(t+i*(.275/24)/samples,targets[i])
    final.use()
    layers[0].build_mipmaps()
    for i,img in enumerate(layers):img.use(i)
    typeT.use(4)
    post(frame=0,b=1,c1=2,d1=3,titleTex=4,time=t,fade=opts['fade'],flash=opts['flash'],card=opts['card'])
    return final.read(components=3,alignment=1)
Path('review').mkdir(exist_ok=True)
if sys.argv[2]=='test':
    for t in map(float,sys.argv[3:]):
        im=Image.frombytes('RGB',(W,H),render(t)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        im.save('review/%.3f.jpg'%t,quality=95)
elif sys.argv[2]=='board':
    board=Image.new('RGB',(4*W,15*H))
    for i,a in enumerate(cuts[:-1]):
        for j,u in enumerate([.06,.34,.60,.91]):
            im=Image.frombytes('RGB',(W,H),render(a+(cuts[i+1]-a)*u)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
            board.paste(im,(j*W,i*H))
    board.save('review/board.jpg',quality=93)
else:
    fps=24
    pipe=subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(fps),'-i','-','-i','mix.wav','-vf','vflip,scale=out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-crf','16','-preset','fast','-c:a','aac','-b:a','256k','-movflags','+faststart',sys.argv[2]],stdin=subprocess.PIPE)
    for j in range(fps*36):
        pipe.stdin.write(render(j/fps))
        if j%48==0:print(j,round(time.monotonic()-start,1),flush=True)
    pipe.stdin.close()
    assert pipe.wait()==0
print('Elapsed',time.monotonic()-start)
