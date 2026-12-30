in vec2 uv;out vec4 o;uniform sampler2D uC;uniform vec2 uPx;
void main(){vec3 s=vec3(0);float w=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){float k=exp(-float(x*x+y*y)*.25);s+=textureLod(uC,uv+vec2(x,y)*uPx,0.).rgb*k;w+=k;}o=vec4(s/w,1.);}
