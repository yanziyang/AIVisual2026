in vec2 uv;out vec4 o;uniform sampler2DArray tA;uniform int uLayer;
void main(){float e=1./1024.,L=float(uLayer),k=uLayer==1?5.:uLayer==2?4.5:6.;float a=texture(tA,vec3(uv-vec2(e,0),L)).a,b=texture(tA,vec3(uv+vec2(e,0),L)).a,c=texture(tA,vec3(uv-vec2(0,e),L)).a,d=texture(tA,vec3(uv+vec2(0,e),L)).a,h=texture(tA,vec3(uv,L)).a;vec3 n=normalize(vec3((a-b)*k,(c-d)*k,.5));o=vec4(n.xy*.5+.5,h,1.);}
