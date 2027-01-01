// The stag: one skin, two joints. aP.w: weight of the neck, aN.w: weight of the head | uJ: neck angle, head angle, ear, breath
layout(location=0)in vec4 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aC;layout(location=8)in vec4 i0;uniform mat4 uVP;uniform vec4 uJ;out vec3 vP,vN,vL;out vec4 vC;
void rot(inout vec3 p,inout vec3 n,vec2 c,float a){float s=sin(a),k=cos(a);p.xy=c+mat2(k,s,-s,k)*(p.xy-c);n.xy=mat2(k,s,-s,k)*n.xy;}
void main(){vec3 p=aP.xyz,n=aN.xyz;vL=p;rot(p,n,vec2(.92,1.62),uJ.y*aN.w);rot(p,n,vec2(.52,1.08),uJ.x*aP.w);p+=n*.012*uJ.w*smoothstep(.45,.0,distance(p,vec3(.1,.95,0.)));float c=cos(i0.w),s=sin(i0.w);p.xz=vec2(c*p.x+s*p.z,-s*p.x+c*p.z);n.xz=vec2(c*n.x+s*n.z,-s*n.x+c*n.z);vP=i0.xyz+p;vN=n;vC=aC;gl_Position=uVP*vec4(vP,1.);}
