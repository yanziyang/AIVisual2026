in vec3 P,N;
uniform sampler2D mirrorTex;
uniform samplerCube probe;
out vec4 frag;
void main(){
    vec3 E=normalize(eye-P),n=-normalize(N);
    if(dot(E,n)<0.)n=-n;
    vec3 r=reflect(-E,n);
    vec3 outRay=refract(-E,n,1.33333);
    float cosT=length(outRay);
    vec2 uv=gl_FragCoord.xy/size;
    vec4 q=vp*vec4(P+.32*vec3(r.xy,-r.z),1.);
    vec2 samplePoint=clamp(q.xy/q.w*.5+.5,.002,.998);
    vec4 mirror=texture(mirrorTex,samplePoint);
    vec3 up=vec3(.15,.41,.34);
    if(cosT>.00001){
        vec4 g=textureLod(probe,outRay,2.0);
        up=mix(g.rgb,sky(outRay),smoothstep(12.,17.,g.a));
        up+=1.8*pow(sat(dot(outRay,sun)),66.);
    }
    float ci=sat(dot(n,E));
    float f=1.-smoothstep(.6615,.795,ci)*.94;
    vec3 col=mix(up,mix(mirror.rgb,vec3(.114,.217,.162),.12),f);
    col=mix(col,vec3(.123,.41,.334),.081);
    frag=vec4(col,1./gl_FragCoord.w);
}
