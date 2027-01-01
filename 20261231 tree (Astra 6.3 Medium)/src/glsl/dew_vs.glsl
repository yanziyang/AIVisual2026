// Water drops. i0 place, radius | i1 surface direction, kind (0 sits on a leaf, 1 hangs, 2 falls)
layout(location=0)in vec3 aL;layout(location=8)in vec4 i0;layout(location=9)in vec4 i1;uniform mat4 uVP;out vec3 vP,vN,vA;out vec2 vK;
void main(){vec3 A=normalize(i1.xyz),l=aL,n=aL;float h=dot(l,A);if(i1.w<.5){vec3 t=l-A*h;float hh=max(h,-.05)*.62;l=t+A*hh;n=normalize(t+A*max(h,0.)*1.5);}else if(i1.w<1.5){float s=max(-l.y,0.);l.y*=l.y<0.?1.10:1.30;l.xz*=l.y>0.?1.-.35*l.y:1.;}vP=i0.xyz+l*i0.w;vN=n;vA=A;vK=vec2(i0.w,i1.w);gl_Position=uVP*vec4(vP,1.);}
