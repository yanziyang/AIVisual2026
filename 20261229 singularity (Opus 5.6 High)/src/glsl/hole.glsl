// The black hole. Light is followed backwards through curved space, for observers outside and inside the horizon. Unit: the horizon has radius 1.
uniform float uBend, uShift, uDisk, uHeat, uBeam, uDT, uSwirl; uniform vec2 uRd; uniform vec3 uVel; uniform float uFall;
const float RI=2.6;
float thick(float r){ return .035+.020*r; }
// glowing gas: rgb light given off, a how much it hides. dir = direction of the light ray, g = frequency shift
vec4 gas(vec3 p,float r,float g){ float h=thick(r),y=p.y/h; float ed=smoothstep(RI,RI+.7,r)*smoothstep(uRd.y,uRd.x,r); if(ed<=0.||abs(y)>3.) return vec4(0);
  float om=.707*pow(r,-1.5)*uSwirl,P=9.,a=atan(p.z,p.x)+2.1*log(r); vec3 s=vec3(0); float W=0.;
  for(int j=0;j<2;j++){ float ph=fract(uDT/P+float(j)*.5),t=(ph-.5)*P,w=1.-abs(ph*2.-1.); float b=(a-om*(t+2.5))/TAU; vec3 q=vec3(b*2.,r*.19,y*.035+float(j)*.37+floor(uDT/P+float(j)*.5)*.17);
    vec3 wv=texture(tN,vec3(b*3.,r*.10,.5+float(j)*.2)).rga-.5; q.y+=wv.x*.10; q.z+=wv.y*.05; vec3 n1=texture(tN,q).rgb,n2=texture(tN,q*vec3(3.,2.7,2.)+.31).rgb; float n3=texture(tN,q*vec3(9.,7.3,4.)+.13).b,n4=texture(tN,vec3(q.x*1.,r*.83+wv.x*.25,q.z+.6)).r,n5=texture(tN,vec3(q.x*2.,r*2.1+wv.y*.5,q.z+.2)).r;
    s+=w*vec3(n1.r*.50+n2.r*.25+n4*.25,n1.b*.30+n2.b*.28+smoothstep(.35,.72,n4)*.26+smoothstep(.36,.7,n5)*.22,n3); W+=w; }
  s/=W; float den=smoothstep(.40,.66,s.x+.16*(s.y-.42)); float fil=smoothstep(.12,.95,s.y); fil=fil*fil*2.2+.55*smoothstep(.45,1.,s.z)*fil; float v=exp(-y*y*(1.2+2.6*(1.-den)));
  float hot=pow(r/3.,-.50),T=uHeat*hot*(.72+.40*min(fil*den,1.6)); float e=(.035+1.25*den*den)*(.22+1.9*fil)*pow(r/3.,-1.05); e+=1.5*exp(-sq((r-3.0)/.30))*(.35+fil);
  float gb=pow(g,uBeam); return vec4(bb(T*mix(1.,g,uShift))*e*gb*v*ed*uDisk*6.,(.10+2.3*den)*v*ed); }
// follows one ray. returns the light collected on the way; out: final direction, what is left of the light behind, whether it got away
vec3 follow(vec3 p,vec3 v,float E,float dith,int steps,out vec3 dir,out float left,out bool away){
  float s=1./length(v); v*=s; E*=s; float w0=s; vec3 L=cross(p,v); float h2=dot(L,L); vec3 col=vec3(0); left=1.; away=false; dir=v; bool in0=dot(p,p)<1.; float Rout=max(uRd.y*1.5,length(p)*1.02); bool fresh=true;
  for(int i=0;i<steps;i++){ float r2=dot(p,p),r=sqrt(r2),vr=dot(p,v); if(r<1.0&&vr<0.) return col; if(r>Rout&&vr>0.){ away=true; break; }
    float dt=r*mix(.045,.17,smoothstep(1.4,7.,r)); vec3 a=-1.5*uBend*h2*p/(r2*r2*r); dt=min(dt,.16*length(v)/(length(a)+1e-6));
    float rc=length(p.xz),H=thick(rc),ay=abs(p.y); bool zone=uDisk>0.&&rc>RI-.6&&rc<uRd.y+1.;
    if(zone){ if(ay<2.6*H) dt=min(dt,H*mix(.55,.95,smoothstep(3.,12.,rc))*(1.+2.*(1.-left))*(.45+.95*fract(dith*1.7+float(i)*.7548777))); else dt=min(dt,max((ay-2.4*H)/max(abs(v.y),.02),H*.6)); }
    if(fresh){ dt*=dith; fresh=false; }
    vec3 p1=p+v*dt+.5*a*dt*dt; float q2=dot(p1,p1); vec3 a1=-1.5*uBend*h2*p1/(q2*q2*sqrt(q2)); v+=.5*(a+a1)*dt; p=p1;
    if(zone){ rc=length(p.xz); if(abs(p.y)<3.*thick(rc)&&rc>RI&&rc<uRd.y){ float ut=1./sqrt(1.-1.5/rc),g=w0/(ut*max(E+.707*pow(rc,-1.5)*L.y,.02)); vec4 c=gas(p,rc,clamp(g,.05,4.)); float od=c.a*dt/thick(rc)*.62,tr=exp(-od); col+=left*c.rgb*(1.-tr)/max(c.a,.02)*.62*1.6; left*=tr; if(left<.012){ left=0.; return col; } } } }
  dir=normalize(v); return col; }
// starting direction in free-fall coordinates: n = where the eye looks. uFall 1: falling from rest far away, 0: hovering
void launch(vec3 p,vec3 n,out vec3 v,out float E,out float shift){ vec3 u=normalize(p); float b=sqrt(1./length(p)); vec3 bo=uVel+u*b*(1.-uFall)*step(1.,length(p)); float b2=dot(bo,bo); shift=1.;
  if(b2>1e-7){ b2=min(b2,.98); float ga=1./sqrt(1.-b2); float d=dot(n,bo); shift=1./(ga*(1.-d)); n=normalize(n/ga-bo*(1.-d*ga/(ga+1.))); }          // undo the crowding of directions that a moving eye sees
  v=n+u*b; E=1.+b*dot(n,u); }
