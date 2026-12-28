#version 330
uniform sampler2D frame,clouds;
uniform float time;
uniform sampler2D depth;
uniform mat3 basis;
uniform vec3 eye;
uniform float zoom;
uniform sampler3D vapor;
in vec2 uv;
out vec4 col;
void main(){
    vec4 k=texture(clouds,uv);
    vec3 c=texture(frame,uv).rgb*(1.-k.a)+k.rgb;
    float mist=smoothstep(11.4,12.43,time)*(1.-smoothstep(14.42,15.22,time));
    if(mist>0.){
        vec3 d=basis*vec3((uv*2.-1.)*vec2(1.77778,1.)*zoom,1.);
        float dst=.15/(1.-texture(depth,uv).x);
        float n=0.;
        for(int i=0;i<10;i++){
            float t=.55+.55*float(i);
            vec3 p=eye+t*d;
            if(t<dst) n+=.1*(texture(vapor,p*.009).r+.4*texture(vapor,p*.019).r);
        }
        c+=vec3(.40,.38,.36)*mist*max(n-.565,0.);
    }
    col=vec4(c,1.);
}
