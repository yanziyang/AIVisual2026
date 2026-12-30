in vec2 st;out vec4 color;
vec3 film(vec3 x){
    return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}
void main(){
 vec2 uv=st-.5;float r=dot(uv,uv);
 vec2 aberr=uv*r*.0025;
 vec3 c=vec3(texture(pic,st+aberr).r,texture(pic,st).g,texture(pic,st-aberr).b);
 vec3 bloom=texture(g1,st).rgb*.137+texture(g2,st).rgb*.13+texture(g3,st).rgb*.094+texture(g4,st).rgb*.086+texture(g5,st).rgb*.082+texture(g6,st).rgb*.078;
 c+=bloom+texture(g7,st).rgb*vec3(.037,.073,.119);
 c*=vec3(1.035,1.,.96)*.77*(1.-.93*r);
 float y=dot(c,vec3(.2126,.7152,.0722));
 c=mix(vec3(y),c,1.09);
 c=max(vec3(0.),c-.008);
 c=mix(film(c),film(vec3(y)),.055);
 c=pow(c,vec3(.477,.467,.455));
 c+=vec3(.013,.024,.034)*exp(-max(y,0.)*7.);
 c+=(hash(gl_FragCoord.xy+time)+hash(gl_FragCoord.yx-time*312.)-1.)*.019;
 color=vec4(c,1.);
}
