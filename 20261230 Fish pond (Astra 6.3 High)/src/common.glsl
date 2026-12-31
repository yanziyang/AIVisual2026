#version 330
uniform float time,story,age,dusk,focus,aperture;
uniform vec3 eye,sun,drip;
uniform mat4 vp,sunVP;
uniform vec2 size;
uniform sampler3D field;
float sat(float x){return clamp(x,0.,1.);}
float sq(float a){return a*a;}
float bell(float a){return exp(-a*a);}
float noiseVal(vec3 p){return textureLod(field,p/96.,0.).r;}
float fb(vec3 p){return dot(textureLod(field,p/96.,0.),vec4(.49,.27,.16,.08));}
vec3 lightcol(){return mix(vec3(2.34,2.15,1.72),vec3(3.12,1.57,.57),dusk);}
float ripple(float r,float t){
    float s=max(t,.0001);
    float l=r-.437*s;
    float m=r-.298*s;
    return smoothstep(0.,.055,t)*(.00284*sin(l*93.)*bell(l/(.047+.137*s))+.00142*sin(m*152.)*bell(m/(.041+.067*s)))*exp(-2.29*s)*smoothstep(.013,.043,r);
}
float water(vec2 p){
    vec2 d=p-drip.xy;
    float r=length(d)*(1.+.012*sin(26.*p.x+3.*time)*cos(19.*p.y)),t=age;
    float a=atan(d.y,d.x+.00001);
    float h=.00063*sin(22.*p.x+11.*p.y+time*2.6)+.00049*cos(26.*p.y-14.*p.x-time*3.8)+.00031*cos(37.*p.y+29.*p.x-time*3.2);
    h+=ripple(r,t)+ripple(r,t+2.14)+.74*ripple(length(p-vec2(.18,.092)),story-27.1);
    if(t>0.&&t<.42){
        float w=.011+.017*sin(min(1.,t/.067)*1.571);
        float ring=bell((r-w)/(.004+.048*t));
        float lip=.88+.13*sin(a*11.+.5)+.08*sin(a*7.);
        h+=smoothstep(0.,.016,t)*(.029*lip*ring*bell((t-.041-.005*cos(a*9.))/.031)
          -.027*bell(r/(w*.78))*bell((t-.037)/.033)+.047*bell(r/(.008+.019*t))*bell((t-.105)/.034)
          +.008*bell(r/.017)*bell((t-.206)/.036));
    }
    return h;
}
vec3 sky(vec3 d){
    vec2 p=d.xy/max(.14,d.z+.04);
    float b=fb(vec3(p*2.5,1.61));
    float g=fb(vec3(15.*p,4.+time*.027));
    float open=smoothstep(.43,.61,b+.47*(g-.5));
    vec3 green=mix(vec3(.012,.028,.021),vec3(.22,.33,.071),g*g);
    vec3 blue=mix(vec3(.69,1.06,1.68),vec3(1.9,1.42,.83),dusk);
    return mix(green,blue,open)+lightcol()*pow(sat(dot(sun,d)),7450.)*2.13;
}
