#version 330
uniform vec3 eye,boat,sun;
uniform mat3 view;
uniform mat4 light;
uniform int kind,passId;
uniform float t,fov,heading;
uniform vec2 jitter,px;
uniform sampler2D surface,sky,rock,earth,timber,mirrorTex,randTex;
uniform sampler2DShadow shade;
const vec3 gold=vec3(1.0,.785,.49);
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
float noise(vec2 p){return textureLod(randTex,p/256.,0.).r;}
vec3 ray(vec2 uv){return normalize(transpose(view)*vec3((uv*2.-1.-jitter)*fov*vec2(1,.5625),1));}
vec3 shuv(vec3 p){return (light*vec4(p,1)).xyz*.5+.5;}
float shadow(vec3 p){
 vec3 a=shuv(p);if(max(abs(a.x-.5),abs(a.y-.5))>.499)return 1.;
 vec2 r=vec2(.00027,.000133); a.z-=.00028;
 return .25*(texture(shade,a+vec3(r,0))+texture(shade,a-vec3(r,0))+texture(shade,a+vec3(r.x,-r.y,0))+texture(shade,a+vec3(-r.x,r.y,0)));
}
vec3 background(vec3 d){
 vec2 uv=vec2(.5+atan(d.x,d.z)*.65,.225+asin(d.y)*1.55);
 vec3 c=texture(sky,vec2(1.-abs(mod(uv.x,2.)-1.),clamp(uv.y,.02,.999))).rgb;
 c=mix(c,vec3(.68,.83,.97),smoothstep(.99,1.24,uv.y));
 float day=smoothstep(47.,56.,eye.z);
 c=mix(vec3(.98,.91,.81)*1.2,c,day);
 float g=sat(dot(d,sun));
 return c*c*.85+gold*(.49*pow(g,19.)+3.*pow(g,290.)+29.*pow(g,8800.));
}
float cave(vec3 p){return smoothstep(42.,47.,p.z)*(1.-smoothstep(60.,65.,p.z));}
vec3 haze(vec3 c,vec3 p){
 vec3 v=p-eye;float d=length(v);float s=sat(dot(v/d,sun));
 float valley=smoothstep(54.,63.,eye.z);
 vec3 air=mix(vec3(.24,.39,.46),vec3(.44,.59,.72),valley)+gold*pow(s,7.)*.36;
 float k=mix(.013,.005,valley);
 float co=cave(p)*smoothstep(32.,43.,eye.z);
 float n=noise(p.xz*.35+vec2(t*.066,0));
 float fog=1.-exp(-d*k*(.66+.53*n+exp(-max(p.y,0.)*1.9)*.92));
 return mix(c,mix(air,vec3(.024,.051,.059),co),fog);
}
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
