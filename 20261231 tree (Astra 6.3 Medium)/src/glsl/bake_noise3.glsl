// 128^3 tiling noise: r smooth fbm, g cells (billows), b finer fbm, a value noise
in vec2 uv;out vec4 o;uniform float uZ;
float hp(vec3 p,float n){return h3(mod(p,n)+.5+n*3.);}
float vp(vec3 p,float n){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(mix(hp(i,n),hp(i+vec3(1,0,0),n),f.x),mix(hp(i+vec3(0,1,0),n),hp(i+vec3(1,1,0),n),f.x),f.y),mix(mix(hp(i+vec3(0,0,1),n),hp(i+vec3(1,0,1),n),f.x),mix(hp(i+vec3(0,1,1),n),hp(i+vec3(1,1,1),n),f.x),f.y),f.z);}
float wp(vec3 p,float n){vec3 i=floor(p),f=fract(p);float d=9.;for(int z=-1;z<2;z++)for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec3 g=vec3(x,y,z),q=mod(i+g,n);vec3 r=g+h33(q+.5+n)-f;d=min(d,dot(r,r));}return 1.-sqrt(d);}
void main(){vec3 p=vec3(uv,uZ);float a=0.,b=0.,c=0.,w=.5;for(int i=0;i<4;i++){float n=8.*exp2(float(i));a+=w*vp(p*n,n);c+=w*vp(p*n*2.+.37,n*2.);w*=.5;}
 b=wp(p*6.,6.)*.6+wp(p*12.,12.)*.27+wp(p*24.,24.)*.13;o=vec4(sat((a/.9375-.5)*1.9+.5),sat(b),sat((c/.9375-.5)*2.+.5),vp(p*32.,32.));}
