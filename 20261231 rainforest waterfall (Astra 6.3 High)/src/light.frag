#version 430
#common
in vec2 uv;
out vec4 frag;
uniform sampler2D frame;
uniform mat3 view;
uniform vec2 span,offset;
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
    vec4 a=textureLod(frame,uv,0.);
    vec3 d=normalize(view*vec3((uv*2.-1.+offset)*span,-1.));
    float L=min(a.a,44.);
    bool wet=eye.y<0.;
    float dist=min(wet?13.:39.,L);
    float g=sat(dot(d,sun));
    float jitter=hash(gl_FragCoord.xy+offset*19000.);
    vec3 q=solarCoord(eye),dq=solarCoord(eye+d*dist)-q;
    int N=40;
    float s=0.;
    for(int i=0;i<N;i++){
        float f=(float(i)+jitter)/float(N);
        float v=textureLod(solar,q+dq*f,0.);
        if(wet){
            vec3 pos=eye+d*dist*f;
            vec2 flux=pos.xz-sun.xz/sun.y*pos.y;
            float rays=textureLod(field,.132*flux+.007*time,0.).g;
            v+=smoothstep(.36,.84,rays)*.54*exp(-.69*abs(flux.x+.75));
        }
        s+=v*(wet?exp(-.33*dist*f):1.-.25*f);
    }
    s*=dist/float(N);
    vec3 result;
    if(wet){
        vec3 T=exp(-vec3(.42,.20,.186)*L);
        vec3 fog=vec3(.004,.072,.095)+vec3(.021,.14,.145)*pow(g,5.);
        result=a.rgb*T+fog*(1.-T)+vec3(.019,.072,.064)*s*(.77+2.69*pow(g,6.));
    }else{
        float T=exp(-.0083*L);
        vec3 haze=vec3(.158,.225,.258)*(.79+.67*pow(g,4.));
        result=mix(haze,a.rgb,T)+s*vec3(.006,.0068,.0059)*(.77+2.8*pow(g,3.));
    }
    frag=vec4(result,L);
}
