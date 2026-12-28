#version 330
in vec2 uv;
uniform sampler3D vapor;
uniform vec3 eye,sun;
uniform float time;
uniform mat3 basis;
uniform float zoom;
uniform sampler2D depth;
out vec4 clouds;
float noise(vec3 p){return textureLod(vapor,p,0.).r-.5;}
float field(vec3 p){
    float edge=min(-193.-p.y,p.y+233.);
    vec3 a=p*vec3(.00057,.00078,.00057);
    float n=noise(a)*49.+noise(a*2.52)*22.+noise(a*6.97)*10.+noise(a*17.3)*4.2+noise(a*45.)*2.;
    return smoothstep(-4.,12.,edge+n);
}
void main(){
    vec3 ray=basis*vec3((uv*2.-1.)*vec2(1.777778,1.)*zoom,1.);
    float z=.15/max(.00001,1.-texture(depth,uv).x);
    vec3 d=normalize(ray);
    float end=min(580.,z*length(ray));
    if(time<4.||min(eye.y,eye.y+end*d.y)>-153.||max(eye.y,eye.y+end*d.y)<-263.){clouds=vec4(0.);return;}
    float t=.12;
    if(eye.y>-153.)t=(-153.-eye.y)/d.y;
    if(eye.y< -263.)t=(-263.-eye.y)/d.y;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec3 sum=vec3(0.);
    float trans=1.;
    float glow=pow(max(0.,dot(d,sun)),6.);
    for(int i=0;i<91;i++){
        if(t>=end||trans<.008)break;
        float stepSize=min(end-t,.76+t*.051);
        vec3 p=eye+d*(t+stepSize*jitter);
        p.x+=time*1.35;
        float rho=field(p)*(1.-smoothstep(654.,735.,p.z));
        if(rho>.001){
            float a=1.-exp(-.174*rho*stepSize);
            float light=1.-field(p+sun*11.)*.60-field(p+sun*26.)*.34;
            vec3 c=mix(vec3(.33,.46,.62),vec3(1.,.893,.779),light*light);
            c+=vec3(.26,.185,.105)*glow;
            c+=.04*(1.-rho)+.133*noise(p*.0015)+.056*noise(p*.0048);
            sum+=c*trans*a;
            trans*=1.-a;
        }
        t+=stepSize;
    }
    clouds=vec4(sum,1.-trans);
}
