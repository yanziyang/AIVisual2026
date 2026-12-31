in vec2 uv;out vec4 o;uniform mat3 uRay;uniform vec2 uFogZ;uniform float uSlice,uSlices;uniform vec3 uJit;
void main(){float k=(uSlice+uJit.z)/uSlices,z=uFogZ.x*pow(uFogZ.y/uFogZ.x,k);vec3 rd=uRay*vec3((uv+uJit.xy/vec2(240.,135.))*2.-1.,1.);vec3 p=uCam+rd*z,D=normalize(rd);float d=mist(p,uT),c=dot(D,uSun);
 float ph=mix(hg(c,.62),hg(c,-.15),.38)*4.*PI*.30;vec3 l=uSunC*shade1(p)*ph+ambient0(p)*1.0;o=vec4(l*d,d);}
