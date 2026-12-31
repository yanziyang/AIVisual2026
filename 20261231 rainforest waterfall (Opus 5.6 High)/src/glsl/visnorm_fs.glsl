in vec2 uv;out vec4 o;uniform sampler3D tV;uniform float uZ,uK;void main(){vec4 v=texture(tV,vec3(uv,uZ))*uK;o=vec4(v.x,v.yzw*.5+.5);}
