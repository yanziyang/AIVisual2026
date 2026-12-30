in vec3 vP,vN,vO;in vec2 vT;in vec4 vC,vI;in float vAO;out vec4 o;uniform float uCut;
void main(){if(vP.y>uCut)discard;
#ifdef FIN
  if(fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9,78.2)))*4375.5)>mix(.95,.40,vC.g))discard;
#endif
  o=vec4(1);}
