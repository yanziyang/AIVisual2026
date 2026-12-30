in vec3 vP,vN,vL,vLN;in vec4 vQ,vQ1;uniform vec3 uEye;uniform float uJ;uniform vec2 uCull;
layout(location=0) out vec4 g0;layout(location=1) out vec4 g1;layout(location=2) out vec4 g2;layout(location=3) out vec4 g3;
// albedo+metal, normal+roughness, own light, screen motion
float OCC=1.;
void emit(vec3 a,float me,vec3 N,float ro,vec3 e){g0=vec4(sqrt(sat(a)),me);g1=vec4(N,ro);g2=vec4(min(e,vec3(300.)),OCC);vec2 a0=vQ.xy/vQ.w,a1=vQ1.w>.01?vQ1.xy/vQ1.w:a0;g3=vec4((a1-a0)*.5,length(vP-uEye),1.);}
