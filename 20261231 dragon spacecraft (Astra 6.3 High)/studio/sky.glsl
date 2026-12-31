#version 330
in vec2 coord;
out vec4 color;
uniform sampler2D ground,clouds,noiseMap;
uniform mat3 camera;
uniform vec3 sun;
uniform float time,zoom;
uniform vec2 jitter;
const float PI=3.141592654;
float sat(float x){return clamp(x,0.,1.);}
float noise(vec2 p){return textureLod(noiseMap,p/512.,0.).x;}
float fractal(vec2 p){
 return noise(p)*.49+noise(p*2.11)*.26+noise(p*4.23)*.14+noise(p*8.55)*.075+noise(p*17.1)*.035;
}
vec2 mapUV(vec3 n){
 float co=cos(.765),si=sin(.765);
 n.xz=mat2(co,si,-si,co)*n.xz;
 return vec2(atan(n.x,n.y)/(2.*PI)+.393+time*.00018,asin(n.z)/PI+.407);
}
float star(vec2 p,float s){
 vec2 k=floor(p),q=fract(p);
 vec3 rnd=textureLod(noiseMap,(k+.5)/512.,0.).rgb;
 float d=length(q-.21-rnd.xy*.58);
 return smoothstep(.968,1.,rnd.z)*exp(-d*d*s);
}
void main(){
 vec3 ray=normalize(camera*vec3((coord*2.-1.+jitter)*vec2(1.7777778,1.)*zoom,1.));
 float ms=max(0.,dot(sun,ray));
 const float R=6371.,D=6781.;
 float b=-ray.y*D,impact=sqrt(max(0.,D*D-b*b)),h=impact-R;
 vec3 rgb=vec3(.00055,.0011,.0022);
 vec2 u=vec2(atan(ray.z,ray.x),asin(ray.y));
 rgb+=vec3(.7,.83,1.)*(star(u*92.,460.)*.145+star(u*171.,215.)*.079+star(u*47.,520.)*.093);
 if(b>0. && h<160.){
  float d=b-sqrt(max(0.,R*R-impact*impact));
  vec3 n=normalize(vec3(0,D,0)+ray*d);
  float light=smoothstep(-.13,.3,dot(n,sun));
  float mu=sat(-dot(ray,n));
  vec3 blue=mix(vec3(.014,.085,.24),vec3(.042,.32,.85),light);
  float haze=exp(-mu*4.5);
  float edge=exp(-max(0.,h)*.043);
  if(h<0.){
   vec2 uv=mapUV(n);
   vec3 land=textureLod(ground,uv,clamp(log2(d/1100.),0.,3.)).rgb;
   float sea=smoothstep(.04,.13,land.b-land.r);
   float spec=pow(max(dot(reflect(ray,n),sun),0.),80.);
   vec3 ocean=vec3(.004,.035,.105)+vec3(.012,.092,.14)*land.g+spec*vec3(.98,.89,.7);
   vec3 surface=mix(pow(land,vec3(2.1))*.68,ocean,sea);
   float dc=b-sqrt(max(0.,(R+7.)*(R+7.)-impact*impact));
   vec2 q=mapUV(normalize(vec3(0,D,0)+ray*dc));
   vec2 v=q*vec2(8192,4096);
   float a=fractal(v*.87),f=fractal(v*4.4+9.*a);
   vec2 warp=vec2(a-.5,f-.5)*.0011;
   float c=textureLod(clouds,q+warp,0.).r;
   float sh=textureLod(clouds,uv+vec2(.00042,.00031),0.).r;
   float ridge=textureLod(clouds,q+warp+vec2(.00015,.00017),0.).r;
   float micro=(a-.49)*.49+(f-.5)*.39;
   float density=smoothstep(.04,.89,c*1.35+micro*(.36+1.33*c));
   vec3 cloud=mix(vec3(.25,.36,.54),vec3(1.01,1.,.97),sat(.54+1.7*(c-ridge)+micro+.43*c));
   surface=mix(surface*(1.-.57*sh),cloud,density);
   rgb=surface*mix(vec3(.014,.026,.065),vec3(1.,.976,.935),light);
   rgb=mix(rgb,vec3(.043,.174,.416)*(.32+.68*light),.62*haze+.059);
   rgb+=vec3(.012,.044,.096)*(.83-mu)*light;
  }
  vec3 limb=mix(vec3(.044,.19,.56),vec3(.17,.56,1.14),light);
  float scatter=exp(-abs(h)*.032)*(1.-smoothstep(75.,157.,h));
  rgb=mix(rgb,limb*(.4+.64*edge),scatter);
  rgb+=edge*vec3(.33,.51,.71)*exp(-abs(h)*.08)*light;
  rgb+=vec3(.97,.49,.215)*pow(ms,32.)*scatter*1.28;
 }
 rgb+=vec3(1.,.818,.552)*(smoothstep(.999984,.999994,ms)*185.+.0003/(1.000065-ms)+.00008/(1.01-ms));
 color=vec4(rgb,0.);
}
