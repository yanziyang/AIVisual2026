layout(std140,binding=0) uniform Frame {
    mat4 VP;
    vec4 origin; // time
    vec4 centre; // clock
    vec4 dir; // focal length
    vec4 sx;
    vec4 sy;
    vec4 jets; // headings, spark flare, landing
};
layout(binding=0) uniform sampler2D alloy;
layout(binding=1) uniform sampler2D marks;
layout(binding=2) uniform sampler2D city;
layout(binding=3) uniform sampler2D radiance;
layout(binding=4) uniform sampler2D mirrorTex;
layout(binding=5) uniform sampler2D pic;
layout(binding=6) uniform sampler2D g1;
layout(binding=7) uniform sampler2D g2;
layout(binding=8) uniform sampler2D g3;
layout(binding=9) uniform sampler2D g4;
layout(binding=10) uniform sampler2D g5;
layout(binding=11) uniform sampler2D g6;
layout(binding=12) uniform sampler2D g7;
#define time origin.w
#define PI 3.141592654
#define sat(x) clamp(x,0.,1.)
float sq(float x){return x*x;}
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
vec3 skyColor(vec3 d) {
    vec3 s=normalize(vec3(-.86,.43,.155));
    float a=max(0.,dot(d,s));
    vec3 sky=mix(vec3(.8,.45,.285),vec3(.126,.292,.58),smoothstep(-.05,.31,d.z));
    sky=mix(sky,vec3(.021,.073,.173),smoothstep(.12,.82,d.z));
    vec2 st=d.xy/(max(.021,d.z+.112))*vec2(.062,.2);
    float n=textureLod(alloy,st,1.5).x*.73+textureLod(alloy,st*2.1,1.).z*.27;
    sky*=mix(1.,.49,smoothstep(.5,.78,n)*smoothstep(.01,.2,d.z));
    sky+=vec3(1.,.39,.094)*(1.77*pow(a,8.)+6.*pow(a,154.)+33.*smoothstep(.9995,.99978,a));
    return mix(vec3(.031,.064,.11),sky,smoothstep(-.19,.015,d.z));
}
vec3 haze(vec3 rgb,float dist,vec3 v) {
    vec3 air=vec3(.075,.153,.25)+vec3(.54,.264,.108)*pow(max(0.,dot(normalize(vec3(.86,-.43,-.15)),v)),5.);
    return mix(rgb,air,1.-exp(-dist*.012));
}
vec3 probe(vec3 d,float rough){
    vec3 a=abs(d);vec2 p;vec2 tile;
    if(a.x>max(a.y,a.z)){
        p=vec2(-d.y*sign(d.x),d.z)/a.x;tile=vec2(d.x>0.?0.:1.,0.);
    }else if(a.y>a.z){
        p=vec2(d.x*sign(d.y),d.z)/a.y;tile=vec2(d.y>0.?2.:0.,d.y>0.?0.:1.);
    }else{
        p=vec2(d.x*sign(d.z),d.y)/a.z;tile=vec2(d.z>0.?1.:2.,1.);
    }
    float lod=min(5.1,rough*rough*15.);
    float edge=1.-exp2(lod+1.)/float(textureSize(radiance,0).y);
    return textureLod(radiance,(.5+.5*clamp(p,-edge,edge)+tile)/vec2(3,2),lod).rgb;
}
