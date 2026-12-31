// Every leaf of the film: buds, summer, autumn, and flight. i0 place, size | i1 along, birth | i2 upper side, random | i3 death, flex, curl, phase
layout(location=0)in vec3 aL;layout(location=8)in vec4 i0;layout(location=9)in vec4 i1;layout(location=10)in vec4 i2;layout(location=11)in vec4 i3;
uniform mat4 uVP;uniform float uAge;uniform vec4 uSea,uWave,uAt,uShed;uniform highp sampler2D tLB;out vec3 vP,vN,vX,vD;out vec2 vU;out vec4 vL;out vec3 vO;
// uSea: leafing out, autumn, fallen, youth | uWave: a front that carries autumn through the crown | uShed: seconds since the gust, spread, floor
vec3 place(vec3 p){float c=cos(uAt.w),s=sin(uAt.w);return vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s)+uAt.xyz;}
mat3 rotA(vec3 a,float t){float c=cos(t),s=sin(t),k=1.-c;return mat3(c+a.x*a.x*k,a.y*a.x*k+a.z*s,a.z*a.x*k-a.y*s,a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.z*a.y*k+a.x*s,a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k);}
void main(){float rnd=i2.w,g=uAge-i1.w,gr=smoothstep(0.,.0018+.032*min(1.,max(i1.w,0.)*7.),g)*(1.-smoothstep(i3.x,i3.x+.02,uAge)),out1=smoothstep(rnd*.45,rnd*.45+.55,uSea.x);if(i1.w<-.5){gr=1.;out1=1.;}gr*=out1;gr*=step(uSea.z,rnd+1e-4);
 vec3 A=i1.xyz,N=i2.xyz,p0=i0.xyz;float sz=i0.w*gr*(i1.w>=0.&&i1.w<.02?.42+.4*smoothstep(0.,.02,i1.w):1.);
 float au=clamp(uSea.y*1.9-rnd*.55-.35*(dot(p0,uWave.xyz)-uWave.w),0.,1.);if(uWave.w>50.)au=clamp(uSea.y*1.6-rnd*.6,0.,1.);if(i1.w<-.5)au=1.;
 float fold=mix(1.35,.20+.18*fract(rnd*7.),gr)+au*.25,curl=i3.z*mix(.4,1.,gr)*(1.+au*.7*fract(rnd*13.)),fl=0.;bool ground=i1.w<-.5;
 float tau=uShed.x-rnd*uShed.y-.10*(p0.x*.8+4.-p0.y*.25);vec3 base;
 if(uShed.x>0.&&tau>0.&&!ground){float w=3.+4.*fract(rnd*31.);vec3 ax=normalize(vec3(sin(rnd*50.),cos(rnd*70.),sin(rnd*90.+1.)));mat3 M=rotA(ax,w*tau+1.2*sin(tau*2.+rnd*9.));A=M*A;N=M*N;float gu=1.-exp(-tau*1.6);vec2 wd=normalize(uWind.xy+1e-5);
  base=sway(p0,i3.y)+vec3(wd.x,0.,wd.y)*(5.5+3.*fract(rnd*17.))*(tau-gu/1.6)+vec3(0.,-1.25*(tau-gu/1.6)+1.3*sin(tau*.9+rnd*6.)*gu*(.4+fract(rnd*5.)),0.)+.55*gu*vec3(sin(tau*2.3+rnd*40.),.7*sin(tau*3.1+rnd*60.),cos(tau*2.7+rnd*80.))+vec3(-wd.y,0.,wd.x)*1.6*sin(tau*1.1+rnd*12.)*gu;
  float fy=landH(base.xz)+.02;if(base.y<fy){base.y=fy+.01*rnd;N=normalize(vec3(sin(rnd*9.)*.3,1.,cos(rnd*9.)*.3));A=normalize(cross(N,vec3(sin(rnd*77.),.1,cos(rnd*77.))));}}
 else{base=ground?p0:sway(p0,i3.y);if(!ground&&uHook.x!=0.){float ha=hookA(p0.y);A=hookV(A,ha);N=hookV(N,ha);}float w=length(uWind.xy);if(!ground){fl=w*(.26*sin(uWind.z*(6.+3.*rnd)+i3.w)+.16*sin(uWind.z*(10.7+4.*rnd)+i3.w*2.));A=normalize(A+vec3(uWind.x,-.1*w,uWind.y)*.30*min(w,2.2)*(.7+.3*sin(uWind.z*3.+i3.w)));N=normalize(N-A*dot(N,A));}}
 vec3 X=cross(A,N);mat3 R=rotA(A,fl);X=R*X;N=R*N;const float P=.30;float stalk=aL.z,q=stalk>.5?aL.y*P:P+aL.y;float k=curl,th=k*q;vec3 D=A*cos(th)-N*sin(th),n=N*cos(th)+A*sin(th),c=k>.01?(A*sin(th)+N*(cos(th)-1.))/k:A*q;vec3 p;
 if(stalk>.5){float a=aL.x*6.2831853,r=.0105*(1.-.25*sin(aL.y*3.14))*(1.+.7*exp(-aL.y*9.));vec3 f=X*cos(a)+n*sin(a);p=c+f*r;vN=f;vU=vec2(.5,-1.);}
 else{float x=aL.x*.32,ax=abs(x),wv=(.020*sin(aL.y*17.+i3.w)+.012*sin(aL.y*31.+rnd*9.))*ax*ax*28.*(1.+au);p=c+X*x*cos(fold)+n*(ax*sin(fold)+wv);vec3 nn=normalize(n*cos(fold)-X*sign(x)*sin(fold)*smoothstep(0.,.02,ax));vN=normalize(nn-D*cos(aL.y*17.+i3.w)*.34*ax*ax*28.*.3);vU=vec2(aL.x*.5+.5,(aL.y+.02)/1.04);
#ifdef FINE
 p+=nn*(textureLod(tLB,vU,0.).a-.5)*.013;
#endif
 }
 vX=X;vD=D;vP=place(base+p*sz);vec3 z=place(vec3(0.));vN=place(vN)-z;vX=place(vX)-z;vD=place(vD)-z;vL=vec4(au,rnd,uSea.w*(1.-.6*gr)+uSea.w*.4,length(p0-vec3(0.,4.2,0.))/4.);vO=vec3(sz,ground?1.:0.,0.);gl_Position=sz<1e-5?vec4(2.,2.,2.,1.):uVP*vec4(vP,1.);}
