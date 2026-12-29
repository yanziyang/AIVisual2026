// The astronaut. x right, y up, z front; pelvis at 0, helmet centre at (0,.70,.02); metres.
#define OSZ 1.
#define STEPK .82
uniform vec3 uJ[8]; uniform float uFace, uStr, uDis;      // elbows, hands, knees, feet: right then left
int gM; float gF, gD;
float rb(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float cone(vec3 p,vec3 a,vec3 b,float r0,float r1,out float h){ vec3 u=p-a,v=b-a; h=clamp(dot(u,v)/dot(v,v),0.,1.); return length(u-v*h)-mix(r0,r1,h); }
float tor(vec3 p,float R,float r){ return length(vec2(length(p.xz)-R,p.y))-r; }
void put(inout float d,float e,int m){ if(e<d){ d=e; gM=m; } }
const vec3 HC=vec3(0,.70,.02);
float visorE(vec3 q){ return length(vec2(q.x*1.02,(q.y-.02)*1.22)); }
float limb(vec3 p,vec3 a,vec3 b,vec3 c,float r0,float r1,float r2){ float h,g; float d=cone(p,a,b,r0,r1,h),e=cone(p,b,c,r1,r2,g); float f=.0055*sin(h*46.+sin(p.x*31.+p.z*23.)*1.3)*smoothstep(.55,1.,h)+.0055*sin(g*46.+sin(p.y*27.)*1.3)*smoothstep(.5,0.,g)+.004*sin(h*19.+p.z*40.); return smin(d+f,e+f,.035); }
float hand(vec3 p,vec3 e,vec3 w,float sd){ vec3 u=normalize(w-e),s=normalize(cross(u,vec3(0,0,1)+.01)),t=cross(s,u); vec3 q=p-w; if(dot(q,q)>.09) return length(q)-.2; q=vec3(dot(q,s),dot(q,u),dot(q,t)); float h,d=rb(q-vec3(0,.055,0),vec3(.045,.055,.024),.022); for(int i=0;i<4;i++){ float x=(float(i)-1.5)*.024,l=.075-.012*abs(float(i)-1.3); vec3 a=vec3(x,.10,0),b=vec3(x*1.5,.10+l*.8,.022),c=vec3(x*1.7,.10+l*1.3,.055); d=smin(d,min(cone(q,a,b,.0135,.0125,h),cone(q,b,c,.0125,.011,h)),.012); } d=smin(d,cone(q,vec3(-.04*sd,.03,.01),vec3(-.085*sd,.085,.035),.016,.013,h),.015); return d; }
float map(vec3 p){ float sc=1.; if(uStr>0.){ float k=1.+uStr*smoothstep(.9,-1.1,p.y); p.y=p.y<.9?.9+(p.y-.9)/k:p.y; p.xz*=1.+uStr*.12*smoothstep(.9,-1.1,p.y); sc=1./(1.+uStr*.12); } vec3 a=vec3(abs(p.x),p.yz); float d=1e3,h; gM=0;
  float t=rb(p-vec3(0,.27,0),vec3(.185,.21,.125),.10); t=smin(t,rb(p-vec3(0,-.03,0),vec3(.165,.12,.115),.09),.10); t+=.005*sin(p.y*44.+sin(p.x*17.)*1.6)*smoothstep(.16,.02,abs(p.y-.06)); 
  t=smin(t,limb(p,vec3(.20,.40,0),uJ[0],uJ[2],.088,.070,.056),.06); t=smin(t,limb(p,vec3(-.20,.40,0),uJ[1],uJ[3],.088,.070,.056),.06); t=smin(t,limb(p,vec3(.095,-.09,0),uJ[4],uJ[6],.112,.086,.072),.05); t=smin(t,limb(p,vec3(-.095,-.09,0),uJ[5],uJ[7],.112,.086,.072),.05); put(d,t,0);
  put(d,min(hand(p,uJ[0],uJ[2],1.),hand(p,uJ[1],uJ[3],-1.)),3);
  for(int i=0;i<2;i++){ vec3 e=uJ[i],w=uJ[i+2],u=normalize(w-e),q=p-w+u*.005; float y=dot(q,u); put(d,length(vec2(length(q-u*y)-.058,y))-.014,2); vec3 k=uJ[i+4],f=uJ[i+6],v=normalize(f-k); vec3 r=normalize(cross(v,vec3(1,0,0))); q=p-f; vec3 b=vec3(q.x,dot(q,v),dot(q,-r)); b.z*=sign(r.z)*-1.; put(d,smin(rb(b-vec3(0,.055,.045),vec3(.055,.05,.13),.04),cone(q,-v*.05,v*.05,.078,.072,h),.05),3); put(d,rb(b-vec3(0,.105,.045),vec3(.06,.012,.138),.012),2); }
  float bp=rb(p-vec3(0,.33,-.245),vec3(.205,.31,.115),.035); bp=max(bp,-rb(p-vec3(0,.33,-.37),vec3(.13,.22,.02),.01)); put(d,bp,0); put(d,rb(a-vec3(.215,.42,-.24),vec3(.014,.15,.07),.01),2); put(d,length(vec2(length(p.xz-vec2(0,-.24))-.05,p.y-.655))-.012,2);
  float cu=rb(p-vec3(0,.29,.155),vec3(.115,.075,.05),.014); put(d,cu,3); put(d,length(vec2(a.x-.05,p.y-.31))<.02?rb(a-vec3(.05,.31,.208),vec3(.016,.016,.012),.006):1e2,2);
  vec3 q=a-vec3(.12,.24,.10); float ho=length(vec2(length(q.yz-vec2(-.02,.0))-.115,q.x-.02*sin(q.y*14.)))-.017; put(d,max(ho,-q.z-.09),3);
  put(d,tor(p-vec3(0,.515,.01),.150,.022),2); put(d,tor(p-vec3(0,.545,.01),.142,.014),0);
  vec3 c=p-HC; float l=length(c); if(l<.4){ vec3 n=c/l; float e=n.z>0.?visorE(n):2.; float R=.182+.013*smoothstep(.93,.90,e)*smoothstep(.77,.80,e)-.004*smoothstep(.80,.77,e); put(d,l-R,e<.785?1:e<.92?2:0); float hx; put(d,cone(a,vec3(.185,.76,.0),vec3(.185,.76,.075),.026,.030,hx),2); put(d,length(a-vec3(.185,.76,.092))-.022,5); put(d,max(length(max(vec2(abs(c.x)-.018,abs(length(c.yz)-.184)-.006),0.))-.004,.13-c.y),2); } else put(d,l-.2,0);
  if(uDis>0.){ float n=texture(tN,p*1.3+.2).r*.6+texture(tN,p*4.1).r*.4; float w=(n-.5)*1.9+.5; gF=w-uDis*1.25+(p.y+.2)*.28; gD=d; d=max(d,-gF*.055); }
  return d*sc; }
vec3 glow(vec3 o,vec3 d,float t){ vec3 s=vec3(0); if(uFace>0.) for(int i=0;i<2;i++){ vec3 l=vec3(i==0?.185:-.185,.76,.10),v=l-o; float h=dot(v,d); if(h>0.&&h<t+.03){ float q=length(v-d*h)/h*40.; s+=vec3(.75,.88,1.)*uFace*.10/(q*q*q+.08)*max(-d.z,0.); } } return s; }
void surf(vec3 p,inout vec3 n,out vec3 alb,out float ro,out float me,out vec3 em){ map(p); int m=gM; em=vec3(0); me=0.; vec3 g=texture(tN,p*2.3).rga-.5; float dirt=texture(tN,p*1.1+.4).r;
  if(m==0){ alb=vec3(.74,.73,.70)*(.72+.5*dirt); ro=.85; vec3 q=p*260.; n=normalize(n+g*.30+.05*vec3(sin(q.x+q.y),sin(q.y-q.z),sin(q.z+q.x))); if(p.y>.88||(abs(p.x)>.33&&abs(p.x)<.375&&p.y>.0)) { alb=vec3(.62,.07,.03); } vec3 c=p-HC; if(length(c)<.21){ ro=.32; n=normalize(n-g*.27); alb*=1.05; } if(p.z<-.13) { vec2 u=abs(fract(p.xy*vec2(6.,5.))-.5); alb*=.8+.2*smoothstep(.02,.05,.5-max(u.x,u.y)); } }
  else if(m==1){ float s=smoothstep(.62,.78,texture(tN,p*6.).b)*.5; alb=vec3(1.,.78,.46)*.92; me=1.; ro=.015+.05*s*dirt; }
  else if(m==2){ alb=vec3(.50,.51,.54)*(.6+.6*dirt); me=.9; ro=.34+.2*dirt; }
  else if(m==3){ alb=vec3(.13,.135,.15); ro=.55; n=normalize(n+g*.2); if(p.z>.19&&abs(p.x)<.1&&p.y>.2&&p.y<.36){ vec2 u=fract(p.xy*vec2(38.,52.)),k=floor(p.xy*vec2(38.,52.)); if(max(abs(u.x-.5),abs(u.y-.5))<.22&&hash(k)>.72) em=(hash(k+3.)>.5?vec3(.1,1.,.5):vec3(1.,.35,.06))*2.2; } }
  else { alb=vec3(.2); ro=.2; em=vec3(.8,.92,1.)*(2.+20.*uFace); }
  if(uDis>0.){ float e=smoothstep(.055,.0,gF),k=exp(min(gD,0.)*70.); alb*=mix(1.,.08,step(gD,-.004)); me*=k; e*=k; em+=mix(vec3(1.,.42,.10),vec3(.55,.8,1.),smoothstep(.5,1.,e))*e*e*3.4+vec3(.5,.10,.02)*(1.-k)*.35; } }
