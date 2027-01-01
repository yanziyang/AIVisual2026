in vec3 point, surfaceNormal;
in vec4 color;
out vec4 frag;
void main(){
    if(reflecting!=0 && point.y<WATER)discard;
    vec3 v=normalize(eye-point);
    vec3 n=normalize(surfaceNormal);
    if(dot(n,v)<0.)n=-n;
    float direct=sat(dot(n,sun));
    float transmission=sat(dot(-n,sun));
    float line=pow(sat(dot(-v,sun)),5.);
    float shine=pow(sat(dot(n,normalize(sun+v))),24.);
    vec3 key=vec3(1.61,1.29,.82)*sunPatch(point.xz);
    vec3 lit=color.rgb*(vec3(.43,.55,.58)+key*(.13+direct*.75));
    lit+=color.rgb*key*color.a*transmission*(.27+.78*line);
    lit+=shine*vec3(.039,.031,.021);
    frag=vec4(aerial(lit,point),1.);
}
