// soft puff of steam, spray or smoke. iB: seed, opacity, age, kind (0 steam, 1 spray, 2 glow)
in vec2 vQ;flat in vec4 vB;in vec3 vW;out vec4 o;uniform sampler2D uNoise;uniform sampler3D uLV0;uniform vec3 uLVo,uLVs,uAmb,uEye,uTint;uniform float uLVk;
void main(){float r=length(vQ);if(r>1.)discard;if(vB.w>1.5){float g=pow(1.-r,2.5);o=vec4(uTint*g*vB.y,0.);return;}vec2 u=vQ*.28+vec2(vB.x*7.3,vB.x*3.1+vB.z*.05);float n=texture(uNoise,u).r*.7+texture(uNoise,u*2.7+.3).r*.3;float a=smoothstep(.34,.78,n*(1.25-r*.75)+.06)*(1.-r*r);if(vB.w>.5){float s=texture(uNoise,vQ*vec2(1.1,.55)+vB.x*5.).a,s2=texture(uNoise,vQ*vec2(2.6,1.1)+vB.x*9.).r;a=smoothstep(.30,.75,n*(1.15-r*.7))*(1.-r*r)*mix(.35,1.35,smoothstep(.35,.7,s2))+smoothstep(.72,.95,s)*(1.-r)*.6;}
vec3 L=uAmb;
#ifdef LVOL
L+=textureLod(uLV0,(vW-uLVo)/uLVs,0.).rgb*uLVk*.5;
#endif
a*=vB.y*smoothstep(1.,6.,length(vW-uEye));o=vec4(L*uTint*a,a);}
