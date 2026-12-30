in vec2 uv;out vec4 o;uniform sampler2D uT;uniform float uK;void main(){vec4 c=texture(uT,uv);o=vec4(max(c.rgb,0.)*uK,uK==1.?c.a:uK);}
