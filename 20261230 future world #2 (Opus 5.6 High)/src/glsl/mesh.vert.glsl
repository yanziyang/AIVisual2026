layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aE;
uniform mat4 uVP,uVP1,uM,uM1;uniform vec4 uBend;out vec3 vP,vN,vL,vLN;out vec4 vQ,vQ1,vE;flat out float vMt;
// uBend: the antenna leans with its tip by (x,z), more the higher up
void main(){vec3 l=aP;float k=max(0.,l.y-uBend.w);if(uBend.w<50.){l.xz+=uBend.xy*k*k*18.;l.y-=dot(uBend.xy,uBend.xy)*k*k*k*60.;}vL=l;vLN=aN.xyz;vE=aE;vMt=aE.x;vP=(uM*vec4(l,1.)).xyz;vN=mat3(uM)*aN.xyz;gl_Position=uVP*vec4(vP,1.);vQ=gl_Position;vQ1=uVP1*uM1*vec4(l,1.);}
