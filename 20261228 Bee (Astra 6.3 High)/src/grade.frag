#version 430
in vec2 uv;
out vec4 frag;
uniform sampler2D src,blur1,blur2;
uniform float ns,time,angle;
uniform vec3 solar;
float grain(vec2 q){return fract(52.982*fract(dot(q,vec2(.06711056,.00583715))));}
vec3 curve(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
    vec2 p=(uv-.5)*vec2(2,1.125);
    vec3 f=texture(src,uv).rgb/ns,b=texture(blur1,uv).rgb/ns,a=texture(blur2,uv).rgb/ns;
    vec3 hdr=f*1.06-b*.06+.095*max(b-.32,0.)+.14*max(a-.36,0.);
    if(solar.z<-.3){
        vec2 s=-solar.xy/(solar.z*angle);
        float energy=smoothstep(1.3,.2,length(s))*smoothstep(.65,3.,texture(blur2,clamp(vec2(.5)+s*vec2(.5,.8889),0.,1.)).r/ns);
        hdr+=energy*(vec3(1.,.48,.16)*(.35*exp(-length(p-s)*2.6)+.2*exp(-abs(p.y-s.y)*180.))+
        vec3(.06,.19,.18)*(.31*exp(-length(p+s*.62)*13.)+.08*smoothstep(.16,.14,length(p+s*.35))));
    }
    hdr*=1.-.32*dot(p,p);
    vec3 c=curve(max(hdr,0.)*vec3(.88,.837,.795));
    c=pow(c,vec3(.462));
    c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.084);
    c+=vec3(.012,.023,.044)*(1.-c)*(1.-c);
    c+=(grain(gl_FragCoord.xy+time*82.9)-.5)*.019;
    frag=vec4(c,1.);
}
