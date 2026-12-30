// tiling 2D noise: soft fbm, fine fbm, blotches, white
in vec2 uv;out vec4 o;
float vn(vec2 p,float per,float s){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
#define H(a) h12(mod(i+a,per)+s)
return mix(mix(H(vec2(0)),H(vec2(1,0)),f.x),mix(H(vec2(0,1)),H(vec2(1)),f.x),f.y);}
float fb(vec2 u,float per,float s){float a=.5,r=0.;for(int i=0;i<6;i++){r+=a*vn(u*per,per,s);per*=2.;a*=.5;s+=7.3;}return r/.98;}
float wo(vec2 u,float per){vec2 p=u*per,i=floor(p),f=fract(p);float d=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),q=g+h22(mod(i+g,per)+3.)-f;d=min(d,dot(q,q));}return sqrt(d);}
void main(){o=vec4(fb(uv,4.,1.),fb(uv,24.,40.),sat(1.-wo(uv,9.)*.9)*.7+.3*fb(uv,8.,9.),h12(gl_FragCoord.xy));}
