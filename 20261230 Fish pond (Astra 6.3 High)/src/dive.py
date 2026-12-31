from render import *
def submarine(t,shift=(0,0),jitter=(0,0)):
    u=t/8
    simulation=17.5+3.86*u
    center=track(simulation,0)
    target=center+Z*.004
    eye=A([.15-.297*u,.053-.062*u,-.098-.027*sin(pi*u)])
    front=unit(target-eye);right=unit(np.cross(front,Z));up=np.cross(right,front)
    r=np.linalg.norm(target-eye)
    w=1/np.tan(np.radians(35.))
    aspect=16/9
    x,y=jitter
    eye=eye+(right*x+up*y)*r*.0051
    mat=np.eye(4)
    mat[:3,:3]=A([right,up,-front])
    mat[:3,3]=-mat[:3,:3]@eye
    near=.009;far=11
    proj=A([[w,0,shift[0]-x*.0051*w,0],[0,w*aspect,shift[1]-y*.0051*w*aspect,0],[0,0,-(far+near)/(far-near),-2*far*near/(far-near)],[0,0,-1,0.]])
    focus=np.linalg.norm(track(simulation,2)-eye)
    a=np.clip((t-.86)/1.46,0,1)
    a=a*a*(3.-2.*a)
    return proj@mat,eye,focus*(1-a)+r*a,simulation
def bubbles(q):
    m=Mesh()
    rng=np.random.default_rng(617)
    b=rng.uniform([-1,-.72,0],[1,.65,.25],(1480,3))
    b[:,0]+=.014*sin(q*2+b[:,0]*20)
    rad=rng.uniform(.00024,.00121,(len(b),1,1))
    b[:,2]=np.mod(b[:,2]+q*(.006+.025*rad.ravel()/.0012),.213)-.214
    u,v=uvgrid(4,7)
    a=(u-.5)*3.14
    n=xyz(cos(a)*cos(tau*v),cos(a)*sin(tau*v),sin(a))
    p=b[:,None,None,:]+n[None,:,:,:]*rad[:,:,:,None]
    m.put(p,n,[.4,.717,.674],19,u,v)
    for i in range(35):
        a=i*2.39996
        z=-.21+((q*(.064+.009*cos(a*.28))+i*.133)% .203)
        x=.209+.061*sin(a)+.022*sin(23*z+a)
        y=-.266+.041*cos(a)
        radius=.0008+.0026*(.5+.5*sin(4*a))**3
        m.blob([x,y,z],[radius,radius,.94*radius],[.57,.69,.632],19,9,14)
    return m.data()
def flora():
    m=Mesh()
    rng=np.random.default_rng(431)
    u,v=uvgrid(15,3)
    for j in range(119):
        x=rng.uniform(-.73,.73)
        y=rng.uniform(-.68,-.58)
        if j%5==0:
            y=rng.uniform(-.54,.01)
            x=rng.choice([-1,1])*rng.uniform(.66,.76)
        scale=rng.uniform(.063,.234)
        for k in range(8):
            a=rng.uniform(0,tau)
            h=scale*rng.uniform(.68,1.21)
            origin=A([x,y,-.234])
            curve=origin+h*(Z*u[...,None]+vec(a)*(.32*u**2+.051*sin(9*u+a))[...,None])
            side=vec(a+1.2+1.52*u)
            p=curve+.007*side*((v*2-1)*sin(pi*u)**.39)[...,None]
            m.surface(p,A([.214,.461,.112])*rng.uniform(.51,1.14),6,u,2*v-1)
    return m.data()
class Waterline(Render):
    def __init__(self,w,h,smap=3072):
        super().__init__(w,h,smap)
        c=self.c
        self.model=c.program(vertex_shader=source('common.glsl')+source('model.vert'),fragment_shader=source('common.glsl')+source('model.frag').replace('if(mode==1&&P.z<-.0001)discard;',"""if(P.z>.0004)discard;
    if(int(V.x+.5)==19){
        float rim=pow(1.-abs(dot(normalize(N),normalize(eye-P))),1.9);
        float g=pow(sat(dot(normalize(N),normalize(normalize(eye-P)+sun))),18.);
        frag=vec4(vec3(.21,.332,.26)*(.24+rim*2.64+g*13.),1./gl_FragCoord.w);
        return;
    }""").replace('float depth=max(0.,-P.z);','float depth=max(0.,-P.z)*.41;').replace('float depth=max','''if(m>=10&&m<=15){
         float stripes=fb(P*34.+vec3(.82*time,0.,.27*time));
         col+=albedo*vec3(.41,.234,.094)*(.41+.71*stripes)*(.43+.58*sat(n.z+.69));
         col+=lightcol()*pow(1.-sat(dot(n,E)),3.)*.096*sat(n.z+.37);
         col*=.86+smoothstep(.49,.731,stripes)*.36;
         if(m==15&&c.r<.1)col*=.19;
         if(m==14)col=mix(col,vec3(.043,.216,.195),.125+.38*u);
         if(m<14){
            float op=bell((u-.19+.059*sq(cos(6.283185*v)))*230.)*(1.-abs(cos(6.283185*v)));
            col*=1.-.61*op;
            col+=vec3(.19,.112,.045)*op*.5;
            col+=vec3(.043,.05,.05)*smoothstep(.62,.73,noiseVal(P*490.))*sat(n.z+.15);
         }
    }
    float depth=max''').replace('.206*rim+.088*z.x','.132*rim+.061*z.x').replace('float rim=bell((length(z*vec2(.83,1.))-.45)*11.);','float rim=bell((length(z*vec2(.77,1.))-.457)*14.);'))
        self.model['shade']=1
        def rebind(batch):
            batch[0]=c.vertex_array(self.model,[(batch[-2],"3f 3f 3f 3f","pos","normal","color","params")],batch[-1])
        rebind(self.static)
        self.water=c.program(vertex_shader=source('common.glsl')+source('water.vert'),fragment_shader=source('common.glsl')+source('underwater.frag'))
        self.water['mirrorTex']=2
        self.water['probe']=6
        p,i=surface()
        self.plane=c.vertex_array(self.water,[(c.buffer(p.tobytes()),'3f','pos')],c.buffer(i.tobytes()))
        self.volume=c.program(vertex_shader=source('common.glsl')+source('full.vert'),fragment_shader=source('common.glsl')+source('rays.frag'))
        self.volume['scene']=4
        self.march=c.vertex_array(self.volume,[])
        self.progs.extend([self.water,self.volume,self.model])
        self.reeds=self.batch(*flora())
    def sample(self,t,shift,jitter):
        c=self.c
        vp,eye,r,sim=submarine(t,shift,jitter)
        q=clock(sim)
        animals=Mesh()
        for k in range(4):fish(animals,sim,k,True)
        ob=self.batch(*animals.data())
        dust=self.batch(*bubbles(q))
        sun=unit(A([.31,-.06,1.]))
        sp=sunmatrix(sun)
        for p in self.progs:self.set(p,vp=vp,eye=eye,sunVP=sp,sun=sun,time=q,story=sim,age=phase(sim),drip=DRIP,dusk=0.,size=(self.w,self.h),focus=r,aperture=.86,back=np.linalg.inv(vp))
        c.enable_only(gl.DEPTH_TEST)
        self.smap.use();self.smap.clear()
        self.set(self.shadow,vp=sp,mode=2)
        self.static[1].render();ob[1].render();self.reeds[1].render()
        self.sd.use(1)
        self.reflect.use();self.reflect.clear(.054,.126,.121,19)
        self.set(self.model,vp=vp@np.diag([1,1,-1,1]),eye=eye*[1,1,-1],mode=4)
        self.static[0].render();self.reeds[0].render();ob[0].render()
        self.main.use();self.main.clear(.052,.121,.114,19)
        self.set(self.model,vp=vp,eye=eye,mode=4)
        self.static[0].render();self.reeds[0].render();ob[0].render();dust[0].render()
        self.rt.use(2);self.set(self.water,drop=0)
        self.plane.render()
        c.disable(gl.DEPTH_TEST)
        self.sc.use(4)
        self.lab.use();self.march.render(vertices=3)
        self.base.build_mipmaps(max_level=6);self.base.use(4)
        self.buf.use();self.post.render(vertices=3)
        for x in ob+dust:x.release()
if __name__=='__main__':
    if '--final' in sys.argv:
        r=Waterline(2560,1440,4096)
        folder=Path("work/dive")
        folder.mkdir(exist_ok=True)
        tic=time.perf_counter();count=0
        for i in range(192):
            dest=folder/f'{i:04d}.png'
            if dest.exists():continue
            im=r.frame((i+.5)/24,48).resize((1920,1080),Image.Resampling.LANCZOS)
            temp=dest.with_suffix('.part')
            im.save(temp,format='PNG',compress_level=2)
            os.replace(temp,dest);count+=1
            print(time.strftime('%H:%M:%S'),i,round((time.perf_counter()-tic)/count,2),flush=True)
    else:
        r=Waterline(960,540)
        for t in [0,1,2,3,4,5,6,7,8]:
            r.frame(t,3).save('work/dive%d.jpg'%t,quality=96)
