// one direction of sky for one slice of the grid: is the way there free?
in vec2 uv;out vec4 o;uniform sampler2D tZ;uniform mat4 uM;uniform vec3 uRLo,uRSz,uD;uniform float uZ,uW;
void main(){vec3 p=uRLo+uRSz*vec3(uv,uZ);vec3 q=(uM*vec4(p,1.)).xyz*.5+.5;float v=0.;for(int i=0;i<4;i++){vec2 e=(vec2(i&1,i>>1)-.5)*.004;v+=all(lessThan(abs(q.xy+e-.5),vec2(.499)))?step(q.z,texture(tZ,q.xy+e).r+.0015):1.;}v*=.25*uW;o=vec4(v,v*uD);}
