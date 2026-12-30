layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 i0;layout(location=3) in vec4 i1;layout(location=4) in vec4 i2;layout(location=5) in vec4 i3;
uniform mat4 uVP,uVP1;out vec3 vP,vN,vL,vLN;out vec4 vQ,vQ1;flat out vec4 vS,vH;flat out int vM;uniform float uCyl;
vec3 qrot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec3 l=aP*i1.xyz;vL=l;vec3 n=aN;if(uCyl>0.)n=normalize(aN/i1.xyz);vLN=n;vP=i0.xyz+qrot(i3,l);vN=qrot(i3,n);vM=int(i0.w);vS=vec4(i2.rgb,i2.w);vH=vec4(i1.xyz,i1.w);gl_Position=uVP*vec4(vP,1.);vQ=gl_Position;vQ1=uVP1*vec4(vP,1.);}
