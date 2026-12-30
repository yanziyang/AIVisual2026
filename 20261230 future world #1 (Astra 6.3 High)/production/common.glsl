uniform vec3 eye,car;
uniform mat3 cam;
uniform mat4 model;
uniform vec2 res,jit;
uniform float fov,tm,day,wet,ground,boost,focus,apert,flash;
uniform int passID,zone;
uniform sampler2D panels,lights,signs,noiseTex,envMap,mirrorTex,src,other;
uniform sampler3D clouds;
const vec3 sun=vec3(-.26,.168,-.9508);
const vec3 amber=vec3(1.,.54,.24);
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
vec3 ray(vec2 uv){return normalize(cam*vec3(((uv-jit)*2.-1.)*vec2(res.x/res.y,1.)*fov,1));}
float hash(vec2 x){vec3 p=fract(x.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
vec3 sky(vec3 v){
    float d=max(0.,dot(v,sun));
    vec3 c=mix(vec3(.16,.27,.41),vec3(.94,.83,.73),exp(-3.1*max(v.y,0.)));
    vec2 p=v.xz/(max(v.y,0.)+.09)*.105+tm*.0008;
    float a=textureLod(noiseTex,p,0.).r*.68+textureLod(noiseTex,p*3.5,0.).r*.32;
    c=mix(c,vec3(.37,.408,.48)*(.53+a)+amber*pow(d,9.)*.55,smoothstep(.42,.7,a)*smoothstep(.0,.25,v.y));
    c+=vec3(1,.61,.295)*(.17*pow(d,4.)+1.1*pow(d,23.)+2.5*pow(d,288.)+34.*smoothstep(.99962,.99984,d));
    return mix(vec3(.048,.105,.163)*(.5+a)+vec3(.077,.079,.081)*pow(d,8.),c*1.19,day);
}
float density(){return zone==0?.024:(zone==1?.013:zone==2?.008:zone==3?.0055:zone==4?.006:.00088);}
vec3 mist(vec3 v){
    float l=dot(sun,v);
    vec3 night=mix(vec3(.036,.082,.128),vec3(.117,.184,.232),smoothstep(-.42,.41,v.y));
    if(zone==0)night=vec3(.07,.116,.151);
    if(zone==4)night=vec3(.082,.044,.032);
    return mix(night,vec3(.35,.462,.636)+amber*pow(max(0.,l),5.)*.76,day);
}
vec3 haze(vec3 col,vec3 v,float d,vec3 pos){
    float t=exp(-density()*d*(1.+.15*exp(-abs(pos.y)*.1)));
    return mix(mist(v),col,t);
}
