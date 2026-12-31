#version 330
in vec2 coord;
out vec4 color;
uniform sampler2D frame,depthMap;
uniform float zoom,focus,aperture,seed,fade,exposure;
uniform vec2 res;
float depth(vec2 q){
 float z=texture(depthMap,q).r;
 return .08*500./(500.-z*499.92);
}
vec3 fetch(vec2 q){
 float z=depth(q);
 return vec3((q*2.-1.)*vec2(1.77777778,1.)*zoom*z,z);
}
float rand(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
uniform vec2 sunUV;
uniform sampler2D glare;
#ifdef DISC
void main(){
 float f=0.;
 for(int i=0;i<64;i++){
  float a=float(i)*2.4;
  vec2 uv=sunUV+vec2(cos(a)*.5625,sin(a))*.0025/zoom*sqrt(float(i)/64.);
  f+=step(.99999,texture(depthMap,uv).r);
 }
 color=vec4(f/64.);
}
#elif defined(AMBIENT)
void main(){
 vec2 uv=coord;
 vec4 c=texture(frame,uv);
 vec3 p=fetch(uv);
 float stepM=p.z*2.*zoom/res.y;
 float occ=0.;
 float theta=6.283*rand(gl_FragCoord.xy+seed);
 vec3 n=normalize(cross(dFdx(p),dFdy(p)));
 if(n.z>0.)n=-n;
 if(c.a>.5){
  float radius=min(.56,stepM*90.);
  vec2 dir=vec2(cos(theta),sin(theta));
  for(int i=0;i<18;i++){
   float x=(float(i)+.75)/18.;
   vec3 q=fetch(uv+dir*(2.+radius/stepM*x*x)/res)-p;
   float dist=length(q);
   occ+=max(0.,(dot(n,q)-stepM*.43)/max(.0001,dist)-.063)*max(0.,1.-dist/radius);
   dir=mat2(-.737,.675,-.675,-.737)*dir;
  }
  c.rgb*=exp(-.224*occ);
 }
 color=vec4(c.rgb,p.z);
}
#elif defined(LENS)
void main(){
 vec4 v=texture(frame,coord);
 float size=abs(1.-focus/v.a)*aperture;
 float angle=rand(gl_FragCoord.xy+seed)*6.283;
 vec2 dir=vec2(cos(angle),sin(angle));
 vec3 sum=v.rgb;float w=1.;
 if(size>0.6){
  for(int i=1;i<=18;i++){
   float f=sqrt(float(i)/18.);
   vec4 l=texture(frame,coord+dir*f*min(14.,size)/res);
   float wt=l.a<v.a*.93 ? smoothstep(size*f-.7,size*f+.7,aperture*abs(1.-focus/l.a)) : 1.;
   sum+=l.rgb*wt;w+=wt;
   dir=mat2(-.737,.675,-.675,-.737)*dir;
  }
 }
 color=vec4(sum/w,1.);
}
#elif defined(ACCUM)
uniform float weight;
void main(){color=vec4(texture(frame,coord).rgb*weight,weight);}
#else
vec3 diffuse(float l){
 vec2 d=exp2(l)*.53/res;
 return .25*(textureLod(frame,coord+d,l).rgb+textureLod(frame,coord-d,l).rgb+textureLod(frame,coord+d*vec2(-1,1),l).rgb+textureLod(frame,coord+d*vec2(1,-1),l).rgb);
}
vec3 film(vec3 v){
 v=max(v-.0016,vec3(0.));
 vec3 a=v*(1.83*v+.16);
 vec3 b=v*(1.7*v+.86)+.19;
 return pow(clamp(a/b,0.,1.),vec3(.461));
}
void main(){
 vec2 q=coord*2.-1.;
 vec3 c=texture(frame,coord).rgb;
 vec3 glow=diffuse(3.)*.035+diffuse(4.)*.038+diffuse(5.)*.028+diffuse(6.)*.019;
 vec3 hot=vec3(0.);
 for(int i=-5;i<=5;i++){
  vec2 offset=vec2(float(i)*.013,0.);
  hot+=max(textureLod(frame,coord+offset,3.).rgb-1.3,vec3(0.))*.009;
 }
 c+=glow+hot*vec3(.3,.59,1.);
 vec2 sc=(sunUV-.5)*vec2(1.7778,1.);
 vec2 tc=(coord-.5)*vec2(1.7778,1.);
 float a=texture(glare,vec2(.5)).r*(1.-smoothstep(.46,.71,max(abs(sunUV.x-.5),abs(sunUV.y-.5))));
 if(a>.0001){
  vec2 diff=tc-sc;
  float d=length(diff);
  float rays=pow(.5+.5*cos(10.*atan(diff.y,diff.x)),26.);
  vec3 flare=vec3(1.,.61,.28)*(.18*exp(-d*5.)+rays*exp(-d*19.)*.73);
  flare+=vec3(.28,.48,1.)*(exp(-abs(diff.y)*285.)*.37+exp(-abs(diff.y)*92.)*.1)*exp(-abs(diff.x)*2.);
  flare+=vec3(.26,.1,.037)*exp(-abs(length(tc+.51*sc)-.204)*180.)*.25;
  flare+=vec3(.13,.27,.38)*exp(-length(tc+1.21*sc)*14.)*.24;
  flare+=vec3(.33,.21,.109)*(.018+.21*exp(-length(tc+sc*.87)*52.));
  c+=a*flare;
 }
 c*=exposure*(1.-dot(q,q)*.112);
 float l=dot(c,vec3(.22,.69,.09));
 c=mix(c,vec3(l),smoothstep(.84,3.,l)*.42);
 c=film(c);
 c+=(rand(gl_FragCoord.xy+seed)-.5)*.011;
 color=vec4(c*fade,1.);
}
#endif
