const float PI=3.14159265;
uniform mat4 sunVP,VP;
uniform vec3 sun,eye;
uniform float time,clipSide;
uniform sampler2D mineral,slope,bark,field,waves,rnd;
uniform sampler3D volume;
uniform sampler2DShadow solar;
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
float noise(vec2 p){
    vec2 i=floor(p),u=fract(p);
    return textureLod(rnd,(i+.5+u*u*(3.-2.*u))/512.,0.).x;
}
float fb(vec2 p){
    mat2 m=mat2(1.72,1.12,-1.12,1.72);
    return .5*noise(p)+.25*noise(m*p)+.125*noise(m*m*p)+.0625*noise(m*m*m*p);
}
vec3 solarCoord(vec3 p){return (sunVP*vec4(p,1.)).xyz*.5+.5;}
float shadow(vec3 p){
    vec3 q=solarCoord(p);
    if(max(abs(q.x-.5),abs(q.y-.5))>.499)return 1.;
    q.z-=.00025;
    vec2 du=vec2(1.57,.67)/7168.;
    return .2*(texture(solar,q)+texture(solar,q+vec3(du,0))+texture(solar,q-vec3(du,0))
              +texture(solar,q+vec3(-du.y,du.x,0))+texture(solar,q+vec3(du.y,-du.x,0)));
}
vec4 openness(vec3 p){return textureLod(volume,(p+vec3(14,5,7))/vec3(28,26,46),0.);}
vec3 sky(vec3 d){
    float a=max(dot(sun,d),0.);
    vec3 c=mix(vec3(1.55,2.16,2.31),vec3(.35,.97,1.75),sat(d.y));
    return c+vec3(1.,.90,.65)*(1.62*pow(a,8.)+6.*pow(a,140.)+42.*pow(a,4400.));
}
vec3 sunlight=vec3(4.67,3.81,2.31);
vec2 waveSlope(vec2 x){
    vec2 w=textureLod(waves,x*.096+time*vec2(-.022,-.047),0.).rg-.5;
    w+=.64*(textureLod(waves,x*.148+time*vec2(.038,-.041),0.).ba-.5);
    w+=.31*(textureLod(waves,x*.44+time*vec2(.021,-.13),0.).rg-.5);
    return w;
}
float caustic(vec3 p){
    vec2 uv=(p.xz-p.y*sun.xz/sun.y)*.216;
    vec2 a=texture(waves,uv+vec2(.02,.05)*time).rg-.5;
    vec2 b=texture(waves,uv.yx-vec2(.021,.027)*time).ba-.5;
    vec2 t=texture(field,uv*.6+.055*a+.03*b).rg;
    float l=1.-smoothstep(.0,.061,abs(t.x-.46));
    float r=1.-smoothstep(.0,.067,abs(t.y-.54));
    return .48+1.3*l+1.1*r+3.6*r*l;
}
