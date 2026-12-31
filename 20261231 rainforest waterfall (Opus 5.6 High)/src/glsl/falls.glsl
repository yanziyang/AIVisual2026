// The falling water, as a cloud of density that rides down with the water: every feature keeps the moment it left the lip.
uniform vec4 uFO[4],uFF[4];uniform int uFN;     // origin + height; forward x, z, half width, starting speed
const float VT=17.,GG=9.81;
float fallTime(float d){float e=exp(GG*max(d,0.)/(VT*VT));return VT/GG*log(e+sqrt(max(e*e-1.,0.)));}
float thick(int i,float d){return (i==0?.20+.052*d:.10+.022*d);}
// l = sideways, down, forward. returns density per metre
float water(int i,vec3 l,float t,float lod){float d=l.y,w=uFF[i].z,tau=fallTime(d),e=t-(fallTime(d+1.6)-fallTime(1.6)),s=uFO[i].x*.37;float u=l.x/(1.+.0045*d);
 float zc=uFF[i].w*tau,th=thick(i,d);vec4 a=textureLod(tN3,vec3(u*.045+s,e*.23,tau*.035+.2),lod);zc+=(a.r-.5)*(.5+.05*d);
 float x=(l.z-zc)/th;if(abs(x)>2.6)return 0.;
 vec4 b=textureLod(tN3,vec3(u*.17+s+.05*(a.b-.5),e*.62,tau*.09+l.z*.05),lod),c=textureLod(tN3,vec3(u*.62+.08*(b.r-.5),e*1.35+.04*b.g,l.z*.16+tau*.1),lod);
 float br=smoothstep(1.,24.,d),n=a.g*.34+b.g*.36+c.r*.30;n=n*.8+.2*b.r;
 float edge=smoothstep(w+.25,w-1.1-.03*d,abs(u)+(b.r-.5)*(1.2+.05*d)+(a.r-.5)*2.2);
 float gate=mix(.30,.43,br)-.05*smoothstep(26.,38.,d);if(i>0)gate+=.05;float body=smoothstep(gate,gate+mix(.12,.26,br),n+.20*edge-.12-.06*abs(x)*br);
 float veil=.05*br*smoothstep(.3,.7,a.r)*edge;
 float strand=mix(1.,.30+1.35*smoothstep(.35,.75,c.b),smoothstep(1.,9.,d)*(1.-.4*br));
 return (body*edge*strand+veil)*exp(-x*x*1.15)*(i==0?1.55:1.7)/th*smoothstep(0.,.15,d);}
vec3 toFall(int i,vec3 p){vec3 q=p-uFO[i].xyz;vec2 f=uFF[i].xy;return vec3(q.x*f.y-q.z*f.x,-q.y,q.x*f.x+q.z*f.y);}
vec3 toFallD(int i,vec3 q){vec2 f=uFF[i].xy;return vec3(q.x*f.y-q.z*f.x,-q.y,q.x*f.x+q.z*f.y);}
// marches one ray through all falls; returns light added and what still shines through, dist = where the water is
vec4 falls(vec3 ro,vec3 rd,float tmax,float j,int N,float lod,out float dist){
 vec3 L=vec3(0.);float T=1.;dist=tmax;float dw=0.,ww=0.;
 for(int i=0;i<uFN;i++){vec3 o=toFall(i,ro),d=toFallD(i,rd);float w=uFF[i].z,h=uFO[i].w,fz=uFF[i].w*fallTime(h)+thick(i,h)*2.6;
  vec3 lo=vec3(-w*1.2-1.,0.,-.7),hi=vec3(w*1.2+1.,h,fz),a=(lo-o)/d,b=(hi-o)/d,mn=min(a,b),mx=max(a,b);float t0=max(max(mn.x,mn.y),max(mn.z,0.)),t1=min(min(mx.x,mx.y),min(mx.z,tmax));if(t0>=t1)continue;
  float t=t0;bool first=true;vec3 am=vec3(0.),sc=vec3(0.);float sg=1.;float jj=j;
  for(int k=0;k<N;k++){if(t>t1||T<.015)break;vec3 l=o+d*t;float th=thick(i,l.y),zc=uFF[i].w*fallTime(l.y),gap=abs(l.z-zc)-2.*th-.25-.025*l.y;
   if(gap>0.){t+=max(gap*.85/max(length(d.yz),.15),.06);if(gap>.5)continue;}
   float ds=clamp(th*(N>20?.30:.75),.07,.9)*(.6+.8*fract(jj));jj+=.618;
   float dn=water(i,l,uT,lod);
   if(dn>.004){vec3 P=ro+rd*t;if(first){first=false;am=ambient0(P+rd*-.8);sg=0.;for(int q=0;q<4;q++){float a=6.2832*fract(j*3.7+float(q)*.382),r=.75*sqrt(fract(j*9.1+float(q)*.618));sg+=shade1(P-rd*.3+uSun*.6+vec3(cos(a),sin(a),sin(a*1.7+j*9.))*r);}sg*=.25;sc=uSunC*sg;}
    vec3 ls=toFallD(i,uSun);float s1=water(i,l+ls*.28*(1.+th),uT,lod+1.),s2=water(i,l+ls*.95*(1.+th),uT,lod+2.);float od=(s1*.55+s2*1.1)*(1.+th)*.9;
    float ph=.55+1.5*pow(max(dot(rd,uSun),0.),5.);float x=(l.z-zc)/th;float deep=exp(-od*.35);
    vec3 S=sc*(exp(-od*2.1)*ph*.37+.13*exp(-od*.32))+am*(.14+.60*deep*deep)*vec3(.90,1.,1.10);S*=mix(vec3(.50,.76,.70),vec3(.97,.985,1.),smoothstep(-.5,5.,l.y+3.*min(dn*th,1.)-1.));
    float al=1.-exp(-dn*ds);L+=T*al*S;dw+=T*al*t;ww+=T*al;T*=1.-al;}
   t+=ds;}}
 if(ww>.001)dist=dw/ww;return vec4(L,T);}
