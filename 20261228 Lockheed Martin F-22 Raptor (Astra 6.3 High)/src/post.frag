#version 330
in vec2 uv;
uniform sampler2D img,vel;
uniform float time,flash,exposure;
uniform vec2 light;
out vec4 col;
float hash(vec2 a){return fract(52.982*fract(dot(a,vec2(.06711056,.00583715))));}
void main(){
    vec2 p=(uv-.5)*vec2(1.,.5625);
    float j=hash(gl_FragCoord.xy+floor(time*120.));
    vec2 d=texture(vel,uv).xy;
    vec3 c=vec3(0.);
    float amount=min(1.,.038/(length(d)+.0001));
    for(int i=0;i<8;i++)c+=textureLod(img,uv+d*amount*((float(i)+j-4.)/8.),0.).rgb;
    c/=8.;
    vec3 blur=textureLod(img,uv,5.).rgb;
    vec3 halo=textureLod(img,uv,7.).rgb;
    c+=max(vec3(0.),blur-.56)*.26+max(vec3(0.),halo-.44)*.21;
    c+=(c-textureLod(img,uv,1.2).rgb)*.14;
    vec2 ds=(uv-light)*vec2(1.,.5625);
    c+=vec3(1.,.62,.26)*flash*(1.8*exp(-3.*length(ds))+.95*exp(-abs(ds.y)*90.-abs(ds.x)*3.));
    c+=vec3(.08,.154,.26)*flash*exp(-abs(ds.y)*270.);
    c=max(c,vec3(0.));
    c=c*(1.13+.19*c)/(.99+.35*c);
    c=mix(vec3(dot(c,vec3(.24,.64,.12))),c,1.14);
    c=(c-.3)*1.066+.288;
    c*=1.-.93*dot(p,p);
    c+=.023*(j-.5);
    col=vec4(c*exposure,1.);
}
