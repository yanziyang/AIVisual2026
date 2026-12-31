in vec3 P,N;
uniform sampler2D mirrorTex,under;
uniform int drop;
uniform samplerCube probe;
vec3 envMap(vec3 dir){
    vec4 e=textureLod(probe,dir,1.18);
    return mix(e.rgb,sky(dir)*.68,smoothstep(12.,18.,e.a));
}
out vec4 frag;
vec3 tr(vec3 d,vec3 p){
    vec4 q=vp*vec4(p+d,1.);
    return q.xyz/q.w;
}
void main(){
    vec2 uv=gl_FragCoord.xy/size;
    vec3 E=normalize(eye-P),n=normalize(N);
    if(dot(E,n)<0.)n=-n;
    float f=.02035+.97965*pow(1.-clamp(dot(n,E),0.,1.),5.);
    vec3 ray=reflect(-E,n);
    vec3 bg=sky(ray);
    vec3 tint=vec3(1.);
    vec3 refracted;
    float depth=1./gl_FragCoord.w;
    float d=depth;
    if(drop==0){
        vec3 delta=refract(-E,n,.75)-refract(-E,vec3(0.,0.,1.),.75);
        float path=clamp(texture(under,uv).a-depth,.0,.25);
        vec4 r=vp*vec4(P-E*path+delta*.33,1.);
        vec2 lookup=r.xy/r.w*.5+.5;
        vec4 base=texture(under,lookup);
        if(base.a<depth-.008)base=texture(under,uv);
        refracted=base.rgb;
        d=mix(base.a,depth,clamp(.32+length(n.xy)*3.,.0,1.));
        vec4 s=vp*vec4(P+vec3(ray.xy,-ray.z)*.42,1.);
        vec2 suv=s.xy/s.w*.5+.5;
        vec4 mirror=texture(mirrorTex,suv);
        float edge=min(min(suv.x,suv.y),min(1.-suv.x,1.-suv.y));
        bg=mix(bg,mirror.rgb,(1.-step(17.,mirror.a))*smoothstep(0.,.045,edge));
        f=clamp(.023+f*.85,0.,1.);
        float bank=min(.75-abs(P.x),.68-abs(P.y));
        f+=.21*bell(bank*238.);
    }else{
        vec3 inside=refract(-E,n,.75);
        vec3 exitNormal=normalize(n-2.*dot(n,inside)*inside);
        vec3 outRay=refract(inside,-exitNormal,1.33333);
        vec3 q=tr(outRay,P);
        vec2 lookup=q.xy*.5+.5;
        float edge=min(min(lookup.x,lookup.y),min(1.-lookup.x,1.-lookup.y));
        vec3 horizon=envMap(outRay);
        refracted=horizon;
        refracted*=.68+1.32*pow(sat(1.-dot(n,E)),.75);
        f=.061+.935*f;
        bg=envMap(ray)*1.13;d=mix(depth,focus,.86);
    }
    vec3 col=mix(refracted,bg,f);
    float sunspot=sat(dot(ray,sun));
    col+=lightcol()*(pow(sunspot,6900.)*.62+pow(sunspot,267.)*.028);
    if(drop!=0)col+=vec3(2.,1.92,1.61)*pow(sat(dot(ray,normalize(vec3(.5,-.5,1.)))),184.);
    frag=vec4(col,d);
}
