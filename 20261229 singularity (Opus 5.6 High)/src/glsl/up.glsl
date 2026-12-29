// Bloom, step up: widen and add the finer level.
uniform sampler2D tC, tB; uniform vec2 uE, uS; uniform float uMix; out vec4 o;
void main(){ vec2 p=gl_FragCoord.xy*uS; vec3 c=vec3(0); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ float w=(2.-abs(float(x)))*(2.-abs(float(y)))/16.; c+=texture(tC,p+vec2(x,y)*uE).rgb*w; } o=vec4(mix(texture(tB,p).rgb,c,uMix),1); }
