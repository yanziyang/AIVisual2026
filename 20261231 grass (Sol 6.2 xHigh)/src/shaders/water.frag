in vec3 point;
uniform sampler2D reflection;
uniform vec2 resolution;
out vec4 frag;
void main(){
    vec2 p=point.xz;
    vec2 flow=breeze(p,time,.7*gust);
    float tiny=noise(p*vec2(5.2,12.8)+vec2(-.79,2.1)*time);
    float mid=noise(p*vec2(1.27,4.8)+vec2(-.26,1.03)*time);
    float broad=sin(dot(p,vec2(2.6,3.4))+time*1.55+1.8*noise(p*.47-time*.1));
    vec3 n=normalize(vec3((tiny-.5)*.087+(mid-.5)*.046+.019*broad,1.,
        (mid-.5)*.14+(tiny-.5)*.10+.028*broad)*(vec3(.65+length(flow),1.,.7+length(flow))));
    vec3 view=normalize(eye-point);
    float fresnel=.03+.97*pow(1.-sat(dot(view,n)),4.);
    vec3 r=reflect(-view,n);
    vec2 uv=gl_FragCoord.xy/resolution;
    vec2 offset=n.xz*vec2(.32,.24)*(.37+.63*sat(1.-view.y));
    vec3 mirrored=texture(reflection,clamp(vec2(uv.x,1.-uv.y)+offset,.001,.999)).rgb;
    float river=length(eye-point);
    float bedDepth=clamp(WATER-land(p),0.,1.);
    float shallows=(1.-smoothstep(.035,.38,bedDepth))*(.45+.55*mid);
    vec3 water=mix(vec3(.032,.072,.068),vec3(.129,.104,.056),shallows);
    vec3 c=mix(water,mirrored,(.24+.76*fresnel)*(1.-.46*shallows));
    float flash=pow(sat(dot(r,sun)),660.);
    float broadFlash=pow(sat(dot(r,sun)),74.)*.13;
    c+=vec3(3.3,1.75,.51)*(flash+broadFlash)*(.72+.28*mid);
    c+=vec3(.086,.061,.025)*shallows*pow(tiny,5.);
    float mist=fbm(p*vec2(.105,.19)+vec2(time*.056,-time*.029));
    c=mix(c,airTint()*.66,(1.-exp(-river*.0062))*(.76+.56*mist));
    frag=vec4(c,1.);
}
