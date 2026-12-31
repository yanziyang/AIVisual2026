// sunlight caught by the first surface it meets, stored in the grid
in vec2 uv;out vec4 o;uniform sampler2D tZ,tC;uniform mat4 uM;uniform vec3 uRLo,uRSz,uSunC;uniform float uZ,uDepth;
void main(){vec3 p=uRLo+uRSz*vec3(uv,uZ);vec3 q=(uM*vec4(p,1.)).xyz*.5+.5;vec3 s=vec3(0.);if(all(lessThan(abs(q.xy-.5),vec2(.499))))for(int i=0;i<4;i++){vec2 e=(vec2(i&1,i>>1)-.5)*.005;float d=(q.z-texture(tZ,q.xy+e).r)*uDepth;vec3 a=texture(tC,q.xy+e).rgb;s+=a*a*smoothstep(1.9,.4,abs(d));}o=vec4(s*.25*uSunC,1.);}
