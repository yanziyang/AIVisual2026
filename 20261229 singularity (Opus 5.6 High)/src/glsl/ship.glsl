// The ship: a long needle with a turning ring. z is forward, about 12 units long.
#define OSZ 4.
#define STEPK .85
uniform float uSpin, uThrust, uBreak, uHot; int gM;
float rb(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float cyl(vec3 p,float r,float h,float b){ vec2 d=vec2(length(p.xy)-r,abs(p.z)-h)+b; return min(max(d.x,d.y),0.)+length(max(d,0.))-b; }
void put(inout float d,float e,int m){ if(e<d){ d=e; gM=m; } }
vec2 fold(vec2 p,float n,out float id){ float a=atan(p.y,p.x),s=TAU/n; id=floor(a/s+.5); a-=id*s; return length(p)*vec2(cos(a),sin(a)); }
float ship(vec3 p){ float d=1e3,id; gM=0; float r=length(p.xy);
  { vec3 q=p-vec3(0,0,4.7); float k=mix(.62,.30,smoothstep(.3,1.5,q.z)); float c=max(length(vec2(r,max(q.z-.9,0.)*.9))-k,-q.z-.9)*.85; put(d,c,0); put(d,cyl(q-vec3(0,0,-.75),.70,.13,.03),2); put(d,cyl(q-vec3(0,0,.1),.655,.035,.01),2); }
  { vec2 q=abs(p.xy)-.20; float z=p.z-.6; put(d,max(length(vec2(max(q.x,q.y)>0.?length(q):length(q),0.))-.035,abs(z)-3.4),2); float c=.8,zz=mod(z,c)-c*.5; if(abs(z)<3.4){ vec2 a=abs(p.xy); float s=min(max(abs(a.x-.2),abs(zz-(p.y)*1.9)*.46),max(abs(a.y-.2),abs(zz+(p.x)*1.9)*.46)); s=max(s-.022,max(a.x,a.y)-.23); put(d,s*.8,2); } }
  { for(int i=0;i<3;i++){ vec3 q=p-vec3(0,0,3.1-float(i)*1.15); float rr=.46+.02*step(.5,fract(q.z*5.)); if(i==1) continue; put(d,cyl(q,rr,.42,.05),i==0?0:4); } }
  { vec3 q=p-vec3(0,0,1.95); float c=cos(uSpin),s=sin(uSpin); q.xy=mat2(c,-s,s,c)*q.xy; if(abs(q.z)<.8){ vec2 f=fold(q.xy,16.,id); vec3 b=vec3(f.x-2.15,f.y,q.z); bool big=mod(id,4.)==0.; put(d,rb(b,vec3(big?.27:.17,.40,big?.36:.24),.05),big?1:0); vec2 g=fold(q.xy,4.,id); put(d,max(length(vec2(g.y,q.z))-.065,max(g.x-2.1,-g.x)),2); put(d,max(length(vec2(abs(g.y)-.16,q.z))-.02,max(g.x-2.1,-g.x)),2); } else put(d,length(vec2(max(r-2.4,0.),abs(q.z)-.5)),0); put(d,cyl(q,.58,.22,.04),2); }
  { vec2 f=fold(p.xy,6.,id); vec3 q=vec3(f.x-.62,f.y,p.z+1.75); put(d,length(vec3(q.xy,max(abs(q.z)-.35,0.)))-.33,4); put(d,cyl(p+vec3(0,0,1.75),.93,.045,.01),2); put(d,cyl(p+vec3(0,0,2.3),.80,.05,.01),2); }
  { float c=.70710678; vec2 e=mat2(c,-c,c,c)*p.xy; vec2 f=fold(e,4.,id); vec3 q=vec3(f.x-1.95,f.y,p.z+.30); put(d,rb(q,vec3(1.15,.018,.78),.012),3); put(d,max(length(q.yz)-.045,abs(f.x-1.4)-1.4),2); }
  { put(d,cyl(p+vec3(0,0,3.15),.72,.42,.08),0); put(d,cyl(p+vec3(0,0,3.15),.76,.08,.02),2); vec2 f=fold(p.xy,3.,id); vec3 q=vec3(f.x-.40,f.y,p.z+4.05); float k=.16+.22*smoothstep(.55,-.5,q.z); float b=abs(length(q.xy)-k)-.018; put(d,max(b,abs(q.z)-.52)*.8,5); put(d,length(q-vec3(0,0,.35))-.17,2); }
  return d; }
float map(vec3 p){ if(uBreak<=0.) return ship(p); float w=.62,g=uBreak,cw=w*(1.+g*1.6),i=floor(p.z/cw),z=p.z-(i+.5)*cw,k=clamp(z,-w*.5,w*.5); vec3 h=hash3(vec2(i,7.))-.5; vec3 q=vec3(p.xy-h.xy*g*2.6,z); q.xy=rot2(h.z*g*2.2)*q.xy; q.yz=rot2(h.x*g*1.6)*q.yz; float ed=abs(q.z)-w*.5; vec3 s=vec3(q.xy,clamp(q.z,-w*.5,w*.5)+(i+.5)*w); float n=texture(tN,q*.22+i*.37).r-.5; float d=ship(s); return max(d,ed+n*g*.8)*.62; }
vec3 glow(vec3 o,vec3 d,float t){ vec3 s=vec3(0); if(uThrust>0.){ for(int i=0;i<3;i++){ float a=float(i)*TAU/3.; vec3 e=vec3(.40*cos(a),.40*sin(a),-4.55); vec3 ax=vec3(0,0,-1); vec3 w=o-e; float b=dot(d,ax),dw=dot(d,w),aw=dot(ax,w),den=1.-b*b+1e-4; float u=clamp((aw-b*dw)/den,0.,7.),v=b*u-dw; if(v<0.) continue; if(v>t) continue; float q=length(w+d*v-ax*u); float R=.13+.05*u; s+=mix(vec3(.75,.88,1.),vec3(.16,.34,1.),smoothstep(0.,2.2,u))*exp(-q*q/(R*R))*exp(-u*.75)*uThrust*9.; float q2=length(cross(d,e-o)); if(dot(e-o,d)>0.&&dot(e-o,d)<t+.8) s+=vec3(.25,.5,1.)*uThrust*.035/(q2*q2+.02); } } return s; }
void surf(vec3 p,inout vec3 n,out vec3 alb,out float ro,out float me,out vec3 em){ map(p); int m=gM; em=vec3(0); me=.35; ro=.45; float r=length(p.xy),a=atan(p.y,p.x); vec2 u=r>1.7?vec2(a*8.,p.z*3.):vec2(a*2.2,p.z*2.6); vec2 c=floor(u*2.),f=abs(fract(u*2.)-.5); float ln=smoothstep(.46,.485,max(f.x,f.y)),h=hash(c); vec2 c2=floor(u*vec2(9.,7.)),f2=fract(u*vec2(9.,7.)); float dirt=texture(tN,p*.31).r;
  alb=vec3(.60,.61,.63)*(.55+.45*h)*(.55+.8*dirt)*(1.-.75*ln); ro=mix(.35,.7,hash(c+9.));
  if(m==0||m==1){ float wn=step(.86,hash(c2+3.))*step(abs(f2.x-.5),.30)*step(abs(f2.y-.5),.22)*step(.35,h); em=vec3(1.,.74,.42)*wn*2.6; if(m==0&&p.z>5.15&&p.z<5.55&&p.y>.12){ alb=vec3(.02); ro=.05; float s=step(.08,abs(fract(a*3.8)-.5)); em=vec3(1.,.78,.48)*1.5*s; } }
  if(m==2){ alb=vec3(.20,.20,.215)*(.6+.8*dirt); me=.8; ro=.42; }
  if(m==3){ vec2 g=abs(fract(p.zz*3.+vec2(0,.5))-.5); float s=smoothstep(.40,.48,g.x); alb=vec3(.10,.11,.13)*(1.-.5*s); me=.5; ro=.38; em=vec3(1.,.20,.03)*uHot*(1.-s)*(.4+dirt); }
  if(m==4){ alb=vec3(.80,.56,.26)*(.7+.5*dirt); me=1.; ro=.30; n=normalize(n+(texture(tN,p*.9).rga-.5)*.9); }
  if(m==5){ alb=vec3(.3,.27,.25); me=1.; ro=.35; em=vec3(.35,.6,1.)*uThrust*4.*smoothstep(-3.7,-4.5,p.z)*step(length(p.xy),.8)*.4; }
  if(uBreak>0.){ float w=.62,cw=w*(1.+uBreak*1.6),z=p.z-(floor(p.z/cw)+.5)*cw; float e=smoothstep(.10,.36,abs(z))*smoothstep(.45,.75,texture(tN,p*.5).r+.15*uBreak); em+=vec3(1.,.30,.05)*e*7.; } }
