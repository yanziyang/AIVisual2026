// Bloom, step down: 13 taps, no flicker.
uniform sampler2D tC; uniform vec2 uE; uniform float uFirst; out vec4 o;
vec3 g(vec2 p){ vec3 c=texture(tC,p).rgb; return uFirst>0.?min(c,vec3(60.)):c; }
void main(){ vec2 p=gl_FragCoord.xy*2.*uE,e=uE; vec3 c=g(p)*.125; for(int i=0;i<4;i++){ vec2 s=vec2(i&1,i>>1)*2.-1.; c+=g(p+s*e)*.125+g(p+s*2.*e)*.03125; } c+=(g(p+vec2(2,0)*e)+g(p-vec2(2,0)*e)+g(p+vec2(0,2)*e)+g(p-vec2(0,2)*e))*.0625; o=vec4(c,1); }
