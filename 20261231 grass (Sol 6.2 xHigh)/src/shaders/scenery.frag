in vec3 point, surfaceNormal;
in vec4 color;
out vec4 frag;
void main(){
    if(reflecting!=0 && point.y<WATER)discard;
    vec3 n=normalize(surfaceNormal);
    float lit=sat(dot(n,sun));
    float detail=.47+.61*fbm(point.xz*1.12+point.y*.68)+.22*noise(point.xz*4.7+point.y*2.8);
    vec3 c=color.rgb*detail*(vec3(.47,.59,.66)+vec3(1.30,.98,.52)*lit*sunPatch(point.xz)*visibility(point));
    if(color.a>0.)c+=vec3(.10,.096,.025)*color.a*pow(sat(dot(normalize(point-eye),sun)),7.)*(.24+.76*lit);
    else{
        vec2 stratum=point.xz*vec2(.18,.12)+vec2(point.y*1.22,point.y*.18);
        if(time>=24.){
            stratum=vec2(point.x*.22+point.y*.29+point.z*.055,point.z*.17-point.y*.17+point.x*.039);
            stratum+=vec2(noise(stratum*.73),noise(stratum*.53+17.))*1.12;
        }
        float veins=fbm(stratum);
        float rock=smoothstep(.55,.78,veins+.17*(1.-abs(n.y)));
        c=mix(c,c*vec3(1.18,1.17,1.26)+vec3(.035,.042,.051),rock*.68);
    }
    frag=vec4(aerial(c,point),1.);
}
