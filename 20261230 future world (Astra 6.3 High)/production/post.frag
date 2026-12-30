in vec2 uv;out vec4 frag;
uniform sampler2D bl0,bl1,bl2,bl3,bl4,bl5;
uniform float weight;
vec3 tone(vec3 x){
    x=max(x-.004,0.);
    x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
    return pow(clamp(x,0.,1.),vec3(.473));
}
void main(){
    vec2 p=uv-.5;
    vec2 d=p*dot(p,p)*.0024;
    vec3 c=vec3(texture(src,uv+d).r,texture(src,uv).g,texture(src,uv-d).b);
    vec3 b=texture(bl0,uv).rgb*.12+texture(bl1,uv).rgb*.16+texture(bl2,uv).rgb*.22+texture(bl3,uv).rgb*.22+texture(bl4,uv).rgb*.19+texture(bl5,uv).rgb*.2;
    c=c*weight+b*.23;
    c*=1.-.86*dot(p,p);
    c*=mix(.64,.61,day);
    c=mix(vec3(dot(c,vec3(.22,.66,.12))),c,1.07);
    c=tone(c)+vec3(.008,.012,.02);
    c=mix(c,vec3(1.,.96,.88),flash);
    float grain=hash(gl_FragCoord.xy+fract(tm)*137.)-.5;
    frag=vec4(c+grain*.019,1.);
}
