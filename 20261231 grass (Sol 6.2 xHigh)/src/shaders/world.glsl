precision highp float;
const float PI=3.14159265359;
const float WATER=-.29;
uniform vec3 eye, sun;
uniform float time, gust, warmth;
uniform int reflecting;
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
float fbm(vec2 p){
    float a=.53*noise(p);
    p=mat2(1.61,1.19,-1.19,1.61)*p;
    a+=.26*noise(p);
    p=mat2(1.61,1.19,-1.19,1.61)*p;
    a+=.132*noise(p);
    p=mat2(1.61,1.19,-1.19,1.61)*p;
    return a+.066*noise(p);
}
float shore(float z){return 7.5+2.6*sin(z*.055)+1.4*sin(z*.119-1.)+.027*z;}
float land(vec2 p){
    float x=p.x, z=p.y;
    float nearBank=1.-smoothstep(-1.8,3.2,x-shore(z));
    float farBank=smoothstep(26.,47.,x-.105*z+4.*sin(z*.045));
    float endBank=smoothstep(94.,144.,z);
    float hill=exp(-pow((x+18.)*.062,2.)-pow((z-22.)*.04,2.));
    float ridge=exp(-pow((x+35.)*.038,2.)-pow((z-58.)*.022,2.));
    float bumps=.30*sin(.113*x+.071*z)+.26*sin(.20*z-.124*x)+.12*sin(.53*x+.29*z)+.058*sin(.91*z+.67*x);
    return -.96+nearBank*(1.02+bumps+2.7*hill+3.9*ridge)+farBank*(1.55+bumps+2.3*sin(z*.035)*sin(z*.035))+endBank*(5.+4.*sin(x*.038)*sin(x*.038));
}
vec2 breeze(vec2 p, float t, float strength){
    vec2 axis=vec2(.912,.410);
    float travel=dot(p,axis);
    float across=dot(p,vec2(-axis.y,axis.x));
    float broad=.5+.5*sin(.49*travel-2.22*t+.68*sin(.22*across-.48*t));
    float crest=broad*broad*broad;
    float slow=.5+.5*sin(.19*travel-.78*t+.42*sin(.31*across));
    float shear=sin(.47*across+.21*travel-1.25*t);
    return axis*(.054+(.100*slow+.56*crest)*strength)
        +vec2(-axis.y,axis.x)*(.061*shear*(.5+.5*strength));
}
vec3 airTint(){return mix(vec3(.35,.49,.54),vec3(.76,.53,.30),warmth);}
vec3 aerial(vec3 color, vec3 p){
    float distanceXZ=length(p.xz-eye.xz);
    float height=max(0.,(.45*p.y+.55*eye.y)-WATER);
    float w=1.-exp(-distanceXZ*(.0021+.0095*exp(-.44*height)));
    float glow=pow(sat(dot(normalize(p-eye),sun)),11.);
    return mix(color,airTint()*(.43+.34*glow)+vec3(.23,.115,.042)*glow,w);
}
float sunPatch(vec2 p){
    return mix(.67,1.16,smoothstep(.18,.76,noise(p*.061+vec2(.075*time,1.))));
}
