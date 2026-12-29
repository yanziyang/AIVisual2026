// Fills one slice of the tiling 3D noise. r: soft cloud noise, g: billows (cells), b: thin ridges, a: fine grain
uniform float uZ, uN; out vec4 o;
vec3 h3(ivec3 p){ uvec3 q=uvec3(p)*uvec3(1597334673u,3812015801u,2798796415u); uint n=(q.x^q.y^q.z); uvec3 k=n*uvec3(1597334673u,3812015801u,2798796415u); k^=k>>15u; k*=2246822519u; k^=k>>13u; return vec3(k)/4294967295.; }
ivec3 wr(ivec3 p,int f){ return ivec3((p.x%f+f)%f,(p.y%f+f)%f,(p.z%f+f)%f); }
float perlin(vec3 x,int f,int sd){ x*=float(f); ivec3 i=ivec3(floor(x)); vec3 u=fract(x),w=u*u*u*(u*(u*6.-15.)+10.); float s[8];
  for(int k=0;k<8;k++){ ivec3 c=ivec3(k&1,(k>>1)&1,k>>2); vec3 g=normalize(h3(wr(i+c,f)+sd*91)*2.-1.+1e-4); s[k]=dot(g,u-vec3(c)); }
  return mix(mix(mix(s[0],s[1],w.x),mix(s[2],s[3],w.x),w.y),mix(mix(s[4],s[5],w.x),mix(s[6],s[7],w.x),w.y),w.z)*1.5; }
float cell(vec3 x,int f,int sd){ x*=float(f); ivec3 i=ivec3(floor(x)); vec3 u=fract(x); float d=9.; for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int c=-1;c<2;c++){ ivec3 q=ivec3(a,b,c); vec3 v=vec3(q)+h3(wr(i+q,f)+sd*37)-u; d=min(d,dot(v,v)); } return 1.-min(sqrt(d),1.); }
void main(){ vec3 p=vec3(gl_FragCoord.xy/uN,uZ);
  float s=0.,a=.5; for(int k=0,f=4;k<5;k++,f*=2){ s+=a*perlin(p,f,k); a*=.52; }
  float w=cell(p,5,1)*.55+cell(p,10,2)*.28+cell(p,20,3)*.17;
  float r=0.,b=.55; for(int k=0,f=4;k<4;k++,f*=2){ float q=1.-abs(perlin(p,f,k+9))*1.9; r+=b*q*q*q; b*=.5; }
  float g=perlin(p,24,20)*.6+perlin(p,48,21)*.4;
  o=vec4(s*.62+.5,w*1.15-.1,r,g*.8+.5); }
