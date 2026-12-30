in vec2 uv;out vec4 o;uniform sampler2D uC;uniform vec2 uPx;uniform float uTh;
void main(){vec4 s=vec4(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 c=textureLod(uC,uv+vec2(x,y)*uPx,0.).rgb;float w=float((2-abs(x))*(2-abs(y)));if(uTh>0.){float l=max(c.r,max(c.g,c.b));c*=max(0.,l-uTh)/(l+1e-4);w/=1.+l*.04;}s+=vec4(c,1.)*w;}o=vec4(s.rgb/s.a,1.);}
