// tiling 3D noise for clouds and mist: billowy shape in r, finer detail in g
in vec2 uv;out vec4 o;uniform float uZ;
float hh(vec3 p){return h33(p).x;}
float vn(vec3 p,float per){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
#define Q(a) hh(mod(i+a,per)+.5)
return mix(mix(mix(Q(vec3(0)),Q(vec3(1,0,0)),f.x),mix(Q(vec3(0,1,0)),Q(vec3(1,1,0)),f.x),f.y),mix(mix(Q(vec3(0,0,1)),Q(vec3(1,0,1)),f.x),mix(Q(vec3(0,1,1)),Q(vec3(1)),f.x),f.y),f.z);}
float wo(vec3 p,float per){vec3 i=floor(p),f=fract(p);float d=9.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 g=vec3(x,y,z),q=g+h33(mod(i+g,per)+11.)-f;d=min(d,dot(q,q));}return 1.-sat(sqrt(d));}
void main(){vec3 p=vec3(uv,uZ);float n=0.,a=.5,k=4.;for(int i=0;i<4;i++){n+=a*vn(p*k,k);k*=2.;a*=.5;}n/=.94;
float w=wo(p*4.,4.)*.625+wo(p*8.,8.)*.25+wo(p*16.,16.)*.125,w2=wo(p*8.,8.)*.625+wo(p*16.,16.)*.25+wo(p*32.,32.)*.125;
o=vec4(sat((n-(1.-w)*.55)/(1.-.3)*1.25+.15),w2,n,1.);}
