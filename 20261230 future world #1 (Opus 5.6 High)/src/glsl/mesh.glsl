layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aE;layout(location=4) in vec2 aT;
layout(location=5) in vec4 iA;layout(location=6) in vec4 iB;layout(location=7) in vec4 iC;layout(location=8) in vec4 iS;uniform mat4 uVP;uniform float uTime;
#ifndef SHADOW
uniform vec3 uEye;out vec3 vP,vO,vN,vNo,vRo;out vec4 vE;out vec3 vC;out vec2 vT;flat out vec4 vS;flat out int vM;
#endif
void main(){vec3 p=aP;int m=int(aC.a*255.+.5);
if(m==10){float w=uTime*1.7+dot(vec3(iA.w,iB.w,iC.w),vec3(.31,.2,.27));p.xz+=vec2(sin(w+aP.y*3.),cos(w*1.3+aP.x*4.))*.012*aP.y;}
vec3 w=vec3(dot(iA,vec4(p,1.)),dot(iB,vec4(p,1.)),dot(iC,vec4(p,1.)));gl_Position=uVP*vec4(w,1.);
#ifndef SHADOW
vec3 ex=vec3(iA.x,iB.x,iC.x),ey=vec3(iA.y,iB.y,iC.y),ez=vec3(iA.z,iB.z,iC.z);vec3 s=vec3(dot(ex,ex),dot(ey,ey),dot(ez,ez));
vec3 nn=aN.xyz/s;vN=normalize(ex*nn.x+ey*nn.y+ez*nn.z);vNo=aN.xyz;vO=aP;vP=w;vec3 r=w-uEye;vRo=vec3(dot(ex,r),dot(ey,r),dot(ez,r))/s;vE=aE;vC=aC.rgb;vT=aT;vS=iS;vM=m;
#endif
}
