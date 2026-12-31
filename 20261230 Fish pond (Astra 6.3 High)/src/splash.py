"""Insert based on the high-speed crown and rebound."""
import render
from render import *
def source(name):
    s=(ROOT/name).read_text()
    if name=='common.glsl':
        s=s[:s.index('    float h=.00063')]+(ROOT/'crest.glsl').read_text()+'\n'+s[s.index('vec3 sky('):]
    if name=='water.frag':
        s=s.replace('refracted=base.rgb;','''vec3 transmitted=refract(-E,n,.75);
        vec3 interior=envMap(transmitted);
        float steep=smoothstep(.15,.74,length(n.xy));
        vec3 farShore=mix(interior,envMap(reflect(-E,n)),.31);
        refracted=mix(base.rgb,farShore,steep*.71);
        refracted*=.83+.17*sat(n.z);''').replace('f=clamp(.023+f*.85,0.,1.);','''f=clamp(.023+f*.85+steep*.088,0.,1.);
        bg=mix(bg,envMap(ray),steep*.83);
        bg+=vec3(1.7,1.57,1.32)*pow(sat(dot(ray,normalize(vec3(-.7,.2,.38)))),89.0);''')
    if name=='water.vert':
        s=s.replace('    gl_Position=','''    if(drop==0){
        float lean=.182*smoothstep(.011,.02,length(P.xy-drip.xy))*bell((age-.048)/.033);
        vec2 l=lean*normalize(P.xy-drip.xy+vec2(.000001));
        P.xy+=l*P.z;
        N.z-=dot(l,N.xy);
    }
    gl_Position=''')
    return s
def spray(t):
    dt=phase(t)
    m=Mesh()
    if 0<=dt<.009:
        m.blob(DRIP*[1,1,0]-Z*(dt*2.72),[.0127,.0127,.0127],[1,1,1],20,64,88)
    if .025<dt<.29:
        for i in range(66):
            a=i*2.39996
            d=dt-.029-.015*sin(a*2.3)-.011*sin(i*5.2)
            v=.24+.23*sin(i*8.38)+.27*cos(a*1.73)
            z=.009+d*v-4.905*d*d
            if z>.001 and d>0:
                x=.027+d*(.241+.134*sin(i*7.7))
                radius=(.0007+.00031*sin(i*5.8))*(1.92 if i%5==0 else .77)
                m.blob(DRIP*[1,1,0]+vec(a)*x+Z*z,A([radius,radius,radius*(1.+.33*exp(-d*42.))]),[1,1,1],20,12,20)
        d=dt-.109
        z=.035+.539*d-4.905*d*d
        if z>-.007 and d>0:
            m.blob(DRIP*[1,1,0]+Z*z+vec(.7)*d*.031,[.0059,.0059,.0073+.0011*cos(78*d)],[1,1,1],20,38,56)
    m.blob(DRIP,.0027,[1,1,1],20)
    return m.data()
def angled(t,*args,**kwargs):
    vp,eye,r,b=camera(t,*args,**kwargs)
    return vp,eye,r,b*.66
if __name__=='__main__':
    render.source=source
    render.drops=spray
    render.camera=angled
    if '--final' in sys.argv:
        r=Render(2560,1440,4096)
        folder=Path('work/splash')
        folder.mkdir(exist_ok=True)
        tic=time.perf_counter();count=0
        for i in range(312,420):
            f=folder/f'{i:04d}.png'
            if f.exists():continue
            im=r.frame((i+.5)/24,64).resize((1920,1080),Image.Resampling.LANCZOS)
            part=f.with_suffix('.part')
            im.save(part,format='PNG',compress_level=2)
            os.replace(part,f);count+=1
            print(time.strftime('%H:%M:%S'),i,round((time.perf_counter()-tic)/count,2),flush=True)
    else:
        r=Render(960,540)
        for i in [312,314,317,321,327,334,338,345,352,363,371,399]:
            r.frame((i+.5)/24,4).save('work/impact%d.jpg'%i,quality=95)
