in vec2 uv;out vec4 o;uniform sampler2D uC;uniform float uK;void main(){o=vec4(min(textureLod(uC,uv,0.).rgb,vec3(400.))*uK,uK);}
