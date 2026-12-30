in vec2 uv;out vec4 o;uniform sampler2D uC,uB;uniform vec2 uPx;uniform float uK;
void main(){vec3 s=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=texture(uC,uv+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(texture(uB,uv).rgb+s/16.*uK,1.);}
