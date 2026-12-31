#version 430
#common
in vec2 uv;
out vec4 frag;
uniform sampler2D frame;
vec3 film(vec3 c){
    c=max(c,vec3(0.));
    vec3 a=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
    a=clamp(a,0.,1.);
    float y=dot(a,vec3(.26,.65,.09));
    a=mix(vec3(y),a,.97-.35*smoothstep(.48,.96,y));
    a=pow(a,vec3(.517,.51,.492));
    return a*vec3(1.,.993,.966)+vec3(.006,.018,.026)*(1.-y);
}
void main(){
    vec2 xy=uv*2.-1.;
    // A short draining film of water on the dome port after the ascent.
    float wet=smoothstep(12.93,13.1,time)*(1.-smoothstep(13.15,14.28,time));
    vec2 tx=uv;
    float blur=0.;
    if(wet>.001){
        vec2 q=uv*vec2(1.,.64)+vec2(0.,(time-13.)*.72);
        vec2 rain=textureLod(field,q*.38,0.).rg-.5;
        tx+=rain*wet*.047;
        blur=wet*(1.31+1.63*rain.x);
    }
    vec3 c=textureLod(frame,tx,blur).rgb;
    vec3 glow=vec3(0.);
    for(float i=2.;i<7.1;i+=1.){
        vec3 f=textureLod(frame,tx,i).rgb;
        glow+=f*smoothstep(.08,.77,f)*.053;
    }
    vec3 local=textureLod(frame,tx,1.65).rgb;
    c=c*.949+glow+.12*(c-local)*(1.-wet);
    c*=mix(vec3(1.17,1.11,1.07),vec3(1.03,1.13,1.16),smoothstep(.11,.72,-eye.y));
    c*=1.-.164*dot(xy,xy);
    frag=vec4(film(c),1.);
}
