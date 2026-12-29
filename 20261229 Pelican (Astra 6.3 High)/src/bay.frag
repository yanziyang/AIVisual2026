#version 330
in vec2 uv;
uniform mat3 rays;
uniform sampler2D noiseTex,reflections;
uniform mat4 VP,reflVP;
uniform vec3 eye,sun;
uniform float time;
layout(location=0) out vec4 color;
layout(location=1) out vec4 aux;
float f(vec2 p){return texture(noiseTex,p/512.).r;}
float fb(vec2 p){
 float a=f(p);p=mat2(.8,.6,-.6,.8)*p*2.1;
 return a+.52*f(p)+.245*f(p*2.17)+.116*f(p*4.6)+.05*f(p*9.6);
}
vec3 sky(vec3 d){
 float z=max(.0,d.z);
 vec3 a=mix(vec3(1.37,1.607,1.749),vec3(.045,.414,.941),1.-exp(-7.5*z));
 a=mix(a,vec3(.033,.217,.58),smoothstep(.16,.89,z));
 vec2 p=d.xy*2.8/(z+.055)+time*.011;
 float cloud=fb(p*vec2(.81,1.07))*.82+.43*f(p*.331);
 a=mix(a,mix(vec3(1.12,1.24,1.45),vec3(2.56,2.43,2.14),smoothstep(1.,1.42,cloud+.1*f(p+vec2(.41,-.21)))),smoothstep(1.088,1.3,cloud)*.92);
 float t=max(0.,dot(d,sun));
 return a+vec3(1.5,1.11,.61)*(pow(t,6.)*.38+pow(t,48.)*.58+5.*pow(t,1500.));
}
void main(){
 vec3 d=normalize(rays*vec3(uv*2.-1.,1.));
 vec3 c;gl_FragDepth=.999999;
 if(d.z>=-.0001)c=sky(d);
 else{
   float k=(-1.43-eye.z)/d.z;
   vec3 point=eye+k*d;
   vec4 clip=VP*vec4(point,1.);
   gl_FragDepth=min(.999999,.5+.5*clip.z/clip.w);
   vec2 x=point.xy;
   vec2 q=x*vec2(1.13,2.28);
   vec2 a=q+vec2(-time*.66,time*.61);
   vec2 b=q*2.61+vec2(.533,-.61)*time;
   vec2 s=q*.325-.24*time;
   vec2 ch=texture(noiseTex,s/512.).rg-.5;
   float h=f(a)+f(b)*.39+.172*f(a*6.41+time)+.076*f(q*18.+time);
   float h1=f(a+.22)+f(b+.53)*.39+.172*f(a*6.41+time+1.18)+.076*f(q*18.+time+1.);
   vec3 n=normalize(vec3(ch*.23+(texture(noiseTex,a*.003).rg-.5)*.13+vec2(.141,.45)*(h-h1),1.));
   vec3 r=reflect(d,n);
   float fr=.047+.83*pow(1.-clamp(dot(n,-d),.0,1.),4.);
   vec3 base=mix(vec3(.011,.652,.53),vec3(.001,.172,.253),.48+.43*f(s*.167)-ch.r*.41);
   vec4 rp=reflVP*vec4(point,1.);
   vec2 co=rp.xy/rp.w*.5+.5;
   vec3 env=mix(vec3(1.14,1.62,2.),vec3(.052,.42,.79),smoothstep(.06,.59,r.z));
   vec4 boat=textureLod(reflections,co+n.xy*vec2(.08,.32)/(1.+.052*k),.56);
   c=mix(base*(.87+.31*h),env*(1.-boat.a)+boat.rgb,clamp(fr*.88+.175*boat.a,.0,1.));
   c*=1.-.378*exp(-.35*x.y*x.y)*(1.-smoothstep(90.,91.8,x.x)*(1.-smoothstep(116.,117.,x.x)));
   c+=vec3(1.,.89,.66)*pow(max(.0,dot(r,sun)),387.)*11.;
   c+=vec3(3.2,3.,2.6)*smoothstep(.28,.48,h-h1);
   c=mix(c,vec3(1.37,1.607,1.749),1.-exp(-k*.004));
 }
 color=vec4(c,1.);aux=vec4(0.);
}
