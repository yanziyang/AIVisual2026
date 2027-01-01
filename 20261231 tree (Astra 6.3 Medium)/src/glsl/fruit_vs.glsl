// A cherry on its stalk. i0 spur, radius | i1 hang, random | i2 birth, flex, stalk length
layout(location=0)in vec3 aL;layout(location=8)in vec4 i0;layout(location=9)in vec4 i1;layout(location=10)in vec4 i2;uniform mat4 uVP;uniform vec4 uFruit,uAt,uDecay;uniform vec4 uDrop;uniform mat3 uSpin;out vec3 vP,vN,vO;out vec2 vR;
vec3 place(vec3 p){float c=cos(uAt.w),s=sin(uAt.w);return vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s)+uAt.xyz;}
void main(){float R=i0.w*uFruit.x;vec3 b=sway(i0.xyz,i2.y);float sw=length(uWind.xy);vec3 e=b+vec3(i1.x*i2.z*.7+.004*sw*sin(uWind.z*2.6+i1.w*9.),-i2.z,i1.z*i2.z*.7+.004*sw*cos(uWind.z*2.2+i1.w*7.));
#ifdef STALK
 float v=aL.y,c=aL.x*6.2831853;vec3 a=b,m=b+vec3((e.x-b.x)*.75,-i2.z*.22,(e.z-b.z)*.75),p=mix(mix(a,m,v),mix(m,e,v),v),t=normalize(mix(m-a,e-m,v)),x=normalize(cross(t,vec3(.2,.1,1.))),y=cross(t,x),n=x*cos(c)+y*sin(c);float r=.00062*(1.+1.4*exp(-v*14.)+1.5*exp(-(1.-v)*22.))*(R>0.?1.:0.);if(uDrop.w>.5){p+=0.*uDrop.xyz;}vP=place(p+n*r);vN=place(n)-place(vec3(0.));vO=vec3(0.,v,9.);vR=vec2(i1.w,0.);
#else
 vec3 d=aL;float th=acos(clamp(d.y,-1.,1.)),r=1.+.05*sin(th)*sin(th)-.20*exp(-pow(th/.30,2.))-.06*exp(-pow((3.1416-th)/.25,2.));float an=atan(d.z,d.x);r-=.030*exp(-pow((an-1.5)/.16,2.))*sin(th);float wr=uDecay.x;vec3 q=d*3.1+i1.w*7.;r*=1.-wr*(.10+.16*abs(sin(q.x*2.1+sin(q.y*3.)*1.3)*cos(q.z*2.6+q.x)));r*=mix(1.,.56,uDecay.y);
 vec3 l=d*r*vec3(1.,.93,.94);if(uDecay.y>.5)l=d*.56*vec3(1.,1.12,.84)*(1.+.05*exp(-pow(d.x/.07,2.)));vO=d;vec3 p=e+vec3(0.,-R*.80,0.);if(uDrop.w>.5){l=uSpin*l;d=uSpin*d;p+=uDrop.xyz;}if(uDrop.w>1.5)p=uDrop.xyz;vP=place(p+l*R);vN=place(normalize(d))-place(vec3(0.));vR=vec2(i1.w,R);
#endif
 gl_Position=R<=0.?vec4(2.,2.,2.,1.):uVP*vec4(vP,1.);}
