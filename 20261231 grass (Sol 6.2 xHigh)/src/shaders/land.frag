in vec3 point, surfaceNormal;
in vec4 color;
out vec4 frag;
void main(){
    if(reflecting!=0 && point.y<WATER)discard;
    vec2 p=point.xz;
    vec3 n=normalize(surfaceNormal);
    float wash=fbm(p*.24+.4*noise(p*.43));
    float soil=fbm(p*4.2);
    float gravel=noise(p*25.);
    vec3 c=mix(vec3(.046,.060,.018),vec3(.145,.166,.047),smoothstep(.21,.83,wash));
    float shoreBand=(1.-smoothstep(.04,.49,abs(point.y-WATER)));
    c=mix(c,mix(vec3(.054,.037,.020),vec3(.165,.133,.073),soil),shoreBand*.88);
    c*=.73+.24*soil+.18*gravel;
    c*=vec3(.48,.64,.67)+vec3(1.40,1.11,.64)*sat(dot(n,sun))*sunPatch(p)*visibility(point);
    frag=vec4(aerial(c,point),1.);
}
