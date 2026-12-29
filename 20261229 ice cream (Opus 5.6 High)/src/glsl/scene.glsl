// The set, as signed distances in millimetres.
uniform int uN;
#define ZERO min(uN,0)        // always 0, but the compiler cannot know it: keeps Direct3D from unrolling loops for minutes
const vec3 TET[4]=vec3[4](vec3(1,-1,-1),vec3(-1,-1,1),vec3(-1,1,-1),vec3(1,1,1));
uniform vec4 uS[NS],uL,uO;uniform vec3 uSa,uSb;uniform float uOn,uT,uTop;
const int CREAM=1,CHOC=2,STEEL=3,PLASTIC=4,STREAM=5,TUB=6;
float gR;                                   // radius of the stream where it was last measured
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float rr(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 d=b-a,v=p-a;return length(v-d*clamp(dot(v,d)/dot(d,d),0.,1.))-r;}
float pan(vec3 p){if(p.y>9.)return p.y-2.;
  float di=rr(p.xz,vec2(168.,70.5)+min(p.y,0.)*.035,28.),dq=rr(p.xz,vec2(180.,82.5),15.);
  if(dq>12.)return dq-6.;
  float wall=max(abs(di)-.6,max(p.y+.4,-119.-p.y)),fl=max(max(dq+1.,-di),abs(p.y+.7)-.55);
  float d=smin(wall,fl,5.);d=smin(d,length(vec2(dq+1.6,p.y+2.6))-2.3,1.5);d=smin(d,length(vec2(dq+7.,p.y+.3))-.9,1.6);
  return min(d,max(di,abs(p.y+118.)-.8));}
float drip(vec3 p){if(p.x>-150.||p.y>12.)return 60.;float w=sin(p.y*.21)*.4;p.z+=w;float d=cap(p,vec3(-175.5,.9,-46.5),vec3(-168.5,.6,-45.),1.7);d=smin(d,cap(p,vec3(-168.,.2,-45.),vec3(-166.5,-32.,-46.),1.25+.25*sin(p.y*.33)),1.5);return min(d,cap(p,vec3(-166.5,-32.,-46.),vec3(-164.4,-92.,-47.5),1.05+.2*sin(p.y*.27)));}
float tub(vec3 p){p-=vec3(-268.,-30.,-62.);float r=length(p.xz),d=max(abs(r-74.+p.y*.02)-.8,max(p.y,-88.-p.y));d=min(d,length(vec2(r-76.,p.y))-2.6);return min(d,max(r-74.,abs(p.y+60.)-1.));}
const vec3 SU=normalize(vec3(-.03,.97,.25)),SW=normalize(vec3(.343,.0,.939));
float spat(vec3 p){p-=vec3(-155.,-16.,32.);if(dot(p,p)>32000.)return sqrt(dot(p,p))-170.;vec3 w=normalize(SW-SU*dot(SW,SU));vec3 q=vec3(dot(p,w),dot(p,SU),dot(p,cross(w,SU)));
  float d=box(q-vec3(0,-38.,0),vec3(27.5,38.,2.2+q.y*.004),2.);d=min(d,box(q-vec3(0,18.,0),vec3(10.5,21.,4.5),2.));d=min(d,box(q-vec3(0,40.,0),vec3(13.,2.6,5.6),2.2));d=min(d,length(q-vec3(13.5,40.,0))-3.4);return min(d,cap(q,vec3(0,38.,0),vec3(-3.,190.,0.),6.2));}
float ladle(vec3 p){float d=1e3;gR=1.;if(uOn<.5)return d;
  vec3 c=(uSa+uSb)*.5,h=(uSb-uSa)*.5,q=abs(p-c)-h;float o=length(max(q,0.));if(o>14.)return o-4.;
  float b=1e3;for(int i=ZERO;i<NS-1;i++){vec4 a=uS[i],e=uS[i+1];vec3 D=e.xyz-a.xyz,v=p-a.xyz;float L=max(length(D),.01),k=clamp((e.w-a.w)/L,-.9,.9),y=dot(v,D)/L,t=clamp((y+length(v-D*y/L)*k/sqrt(1.-k*k))/L,0.,1.),r=mix(a.w,e.w,t),s=length(v-D*t)-r;if(s<b){b=s;gR=r;}}
  float w=0.;if(uL.y<600.){vec3 v=(p-uL.xyz)*vec3(1.,.88,1.);float s=length(v)-uL.w*.93;if(s<20.){float a=atan(v.x,v.z);s-=(sin(a*5.+p.y*.03)*.5+sin(a*11.+p.y*.05+1.)*.25)*min(uL.w*.03,1.)*smoothstep(.1,-.6,v.y/uL.w);}
    b=smin(b,s,uL.w*.35+1.);if(s<gR)gR=max(gR,uL.w*.8);}
  if(uO.y<600.&&uO.w>.6){vec3 v=(p-uO.xyz)*vec3(1.,.72,1.);float s=length(v)-uO.w*.85;b=smin(b,s,uO.w*.3+.5);gR=max(gR,s<1.?uO.w*.7:0.);}
  return b*.92;}
float scene(vec3 p){vec2 f=food(p);return min(min(min(f.x,f.y),ladle(p)),min(min(pan(p),drip(p)),min(spat(p),tub(p))));}
int which(vec3 p){vec2 f=food(p);float d=f.x;int m=CREAM;float e=f.y;if(e<d){d=e;m=CHOC;}e=ladle(p);if(e<d){d=e;m=STREAM;}e=pan(p);if(e<d){d=e;m=STEEL;}e=drip(p);if(e<d){d=e;m=CHOC;}e=spat(p);if(e<d){d=e;m=PLASTIC;}e=tub(p);if(e<d){d=e;m=TUB;}return m;}
vec3 grad(vec3 p,float e){vec3 g=vec3(0);for(int i=ZERO;i<4;i++)g+=TET[i]*scene(p+TET[i]*e);return normalize(g);}
vec3 foodN(vec3 p,float e,int c){vec3 g=vec3(0,1e-6,0);for(int i=ZERO;i<4;i++){vec2 f=food(p+TET[i]*e);g+=TET[i]*(c==0?f.x:f.y);}return normalize(g);}
// everything solid lives in this box; the backdrop is outside it
bool span(vec3 o,vec3 d,out float n,out float f){vec3 a=(vec3(-345.,-121.,-140.)-o)/d,b=(vec3(186.,uTop,90.)-o)/d,l=min(a,b),h=max(a,b);n=max(max(l.x,l.y),max(l.z,0.));f=min(h.x,min(h.y,h.z));return f>n;}
float march(vec3 o,vec3 d,float t,float far,int N,float px){float n,f;if(!span(o,d,n,f))return -1.;t=max(t,n);f=min(f,far);for(int i=0;i<N&&t<f;i++){float s=scene(o+d*t);if(s<.02+t*px)return t;t+=max(s*.93,.03);}return -1.;}
// --- light and backdrop ---
const vec3 KEY=vec3(330.,1010.,-330.),KN=normalize(vec3(-270.,-1010.,330.));const vec2 KH=vec2(95.,80.);const vec3 KE=vec3(82.,79.,74.5);
const vec3 KU=normalize(cross(KN,vec3(0,0,1))),KV=cross(KN,KU);
float g1(float x,float c,float w){x=(x-c)/w;return exp(-x*x);}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
float poly(vec2 p,vec2 a,vec2 b){vec2 e=b-a,w=p-a;return (e.x*w.y-e.y*w.x)/length(e);}
// blurred kitchen behind the pan: a steel table, a crumpled sheet of paper, a shelf, somebody in a dark apron
vec3 backdrop(vec3 o,vec3 d){
  vec3 c=vec3(0);float t=(-118.-o.y)/d.y;vec2 h=o.xz+d.xz*t;float edge=dot(h-vec2(-518.,-725.),normalize(vec2(358.,-402.)));
  if(d.y<0.&&(edge<0.||h.y>-150.)&&t<4000.){
    const vec2 BK[5]=vec2[5](vec2(.012,3.),vec2(.02,1.),vec2(.02,2.),vec2(.013,8.),vec2(.035,4.));float bn[5];for(int i=ZERO;i<5;i++)bn[i]=vnoise(vec3(h*BK[i].x,BK[i].y));
    float z=h.y;c=mix(vec3(.052,.060,.060),vec3(.20,.212,.205),ss(80.,-260.,z+.15*h.x));c*=.92+.12*bn[0];
    c+=vec3(.75,.75,.70)*exp(-dot((h-vec2(-285.,-425.))*vec2(.013,.0085),(h-vec2(-285.,-425.))*vec2(.013,.0085)));c+=vec3(.10)*exp(-pow(length((h-vec2(-60.,-300.))*vec2(.004,.006)),2.));
    float s=max(rr(h,vec2(168.,70.),20.),0.);c*=.35+.65*(1.-exp(-s/38.));c*=1.-.96*ss(-20.,110.,h.x)*ss(-190.,-60.,z);
    vec2 q=h+vec2(bn[1],bn[2])*16.;                                       // the paper
    float in1=min(min(poly(q,vec2(-489,-438),vec2(-623,-255)),poly(q,vec2(-623,-255),vec2(-1000,-520))),min(poly(q,vec2(-1000,-520),vec2(-900,-700)),max(poly(q,vec2(-900,-700),vec2(-646,-501)),-1e3)));
    float in2=min(min(poly(q,vec2(-455,-590),vec2(-489,-425)),poly(q,vec2(-489,-425),vec2(-700,-470))),poly(q,vec2(-700,-470),vec2(-455,-590)));
    float pm=ss(-4.,8.,max(in1,in2));c=mix(c,vec3(.70,.685,.63)*(.86+.2*bn[3]+.12*bn[4]),pm);
    return c;}
  float a=dot(vec3(-450.,0,-620.)-o,vec3(.574,0,.819))/dot(d,vec3(.574,0,.819));
  if(a>0.){vec3 p=o+d*a;float u=dot(p-vec3(-450.,0,-620.),vec3(.819,0,-.574)),v=p.y;
    c=vec3(.016,.019,.021);c+=vec3(.05,.054,.054)*ss(-160.,-60.,v)*ss(240.,120.,u);                                    // back wall and shelf
    float b=v+78.-u*.02;c=mix(c,vec3(.34,.35,.34),g1(b,0.,11.)*ss(240.,200.,u));c=mix(c,vec3(.018,.022,.024),ss(12.,30.,b)*ss(-120.,-140.,u-60.)*.0+ss(14.,40.,b)*ss(120.,40.,u));
    c=mix(c,vec3(.24,.24,.23),ss(20.,32.,u)*ss(150.,135.,u)*ss(-96.,-110.,v)*ss(-300.,-200.,v)*.55);
    c=mix(c,vec3(.62,.61,.56),ss(152.,160.,u)*ss(214.,206.,u)*ss(-98.,-106.,v)*ss(-330.,-250.,v));
    float ap=uT<2.2?sin(uT*1.9+.4)*10.:0.,st=ss(228.,238.,u+ap*4.)*ss(300.,288.,u+ap*4.);                              // apron, swaying a little
    c=mix(c,mix(vec3(.02,.013,.015),mix(vec3(.30,.20,.215),vec3(.10,.07,.075),ss(.6,1.8,uT)),.5+.5*sin((u+v*.12)*.42+sin(u*.13)))*.8,st*(uT<3.?.85:.5));c=mix(c,vec3(.004,.005,.006),ss(286.,298.,u+ap*4.));
    c+=vec3(.002,.008,.012)*g1(u,440.,90.)*g1(v+.4*u,-120.,45.);return c;}
  return vec3(.03);}
const vec3 SPOT[3]=vec3[3](normalize(vec3(.62,.75,.25)),normalize(vec3(.35,.86,.38)),normalize(vec3(.75,.55,-.2)));       // three small spots, seen only as glints
// light arriving from any direction that leaves the set
vec3 sky(vec3 o,vec3 d,bool lamp,float rough,bool seen){
  if(!seen&&(d.y>.02||dot(d,vec3(-.574,0,-.819))<.05)){
    float az=atan(d.x,d.z);vec3 c=mix(vec3(.040,.044,.046),vec3(.085,.088,.086),ss(-.1,.9,d.y));
    c+=vec3(.62,.61,.56)*(g1(az,.45,.16)+.8*g1(az,-1.15,.10)+.7*g1(az,1.75,.13)+.5*g1(az,2.75,.1))*ss(-.35,.05,d.y)*ss(.85,.3,d.y);                       // doorways, bright cupboards
    c+=vec3(.75,.77,.75)*ss(.05,.0,abs(d.x/max(d.y,.01)-.75))*ss(.35,.5,d.y);if(d.y<0.)c=mix(c,vec3(.15,.155,.155),.8)*ss(-1.1,-.0,d.y)+vec3(.13,.135,.14)*ss(.1,.5,d.z)*ss(-1.3,-.2,d.y);if(lamp)c+=vec3(.20,.195,.205)*ss(.25,.8,d.y)*ss(.6,-.5,d.x)*(rough<.1?1.:.6);
    if(lamp){float t=dot(KEY-o,KN)/dot(d,KN);vec3 p=o+d*t-KEY;if(rough>.1){float g=dot(p,p)/(KH.x*KH.x*12.);if(t>0.)c+=KE*.09*exp(-g);return c;}if(t>0.&&abs(dot(p,KU))<KH.x&&abs(dot(p,KV))<KH.y)c+=KE*.6;                                                      }   // the key lamp
    return c;}
  return backdrop(o,d);}
