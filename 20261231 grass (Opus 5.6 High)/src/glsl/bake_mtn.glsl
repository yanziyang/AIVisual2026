// Mountains as a picture of heights: folded ridges on ridges, thinner where the ground is already steep. Then height, slope and hollow.
in vec2 uv;out vec4 o;uniform int uK;uniform highp sampler2D tH;uniform float uE;
vec3 nd(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);float a=h2(i),b=h2(i+vec2(1,0)),c=h2(i+vec2(0,1)),d=h2(i+vec2(1,1));return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y,du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx));}
float hgt(vec2 p){float r=length(p);vec2 q=p*.00052+7.3;q+=.35*vec2(vn2(q*1.7+3.),vn2(q*1.7+9.));float a=.5,s=0.;vec2 d=vec2(0.);mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<10;i++){vec3 n=nd(q);float rd=1.-abs(n.x*2.-1.);d+=n.yz*(n.x>.5?-1.:1.);s+=a*rd*rd/(1.+.22*dot(d,d));a*=.47;q=m*q;}
 float k=smoothstep(750.,3900.,r);float az=atan(p.y,p.x)+1.74+.10*sin(r*.0016);k*=1.-.80*exp(-az*az/.040)*smoothstep(7000.,4500.,r);float big=.42+.85*vn2(p*.00045+2.);return k*s*1900.*big-14.*(1.-k);}
void main(){if(uK==0){o=vec4(hgt((uv-.5)*14000.),0.,0.,1.);return;}
 float e=14000.*uE,h=texture(tH,uv).r,a=texture(tH,uv+vec2(uE,0.)).r,b=texture(tH,uv-vec2(uE,0.)).r,c=texture(tH,uv+vec2(0.,uE)).r,d=texture(tH,uv-vec2(0.,uE)).r;float w=0.;for(int i=0;i<8;i++){float t=float(i)*.7854;w+=texture(tH,uv+vec2(cos(t),sin(t))*uE*7.).r;}o=vec4(h,(b-a)/(2.*e),(d-c)/(2.*e),clamp((h-w/8.)/e*.35+.5,0.,1.));}
