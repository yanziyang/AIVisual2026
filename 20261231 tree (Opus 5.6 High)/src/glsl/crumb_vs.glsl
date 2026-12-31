// i0: x, z, size, random
layout(location=0)in vec3 aL;layout(location=8)in vec4 i0;uniform mat4 uVP;out vec3 vP,vN;out float vR;
void main(){float r=i0.w,s=i0.z;vec3 q=aL*(.80+.42*textureLod(tNv,aL*.30+r*7.,0.).g+.14*textureLod(tNv,aL*.9+r*3.,0.).g)*vec3(1.,.55+.4*fract(r*9.),.75+.4*fract(r*5.));float a=r*40.;q.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xz;vP=vec3(i0.x,landH(i0.xy)+soil(i0.xy)+s*.25,i0.y)+q*s;vN=aL;vN.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*vN.xz;vR=r;gl_Position=uVP*vec4(vP,1.);}
