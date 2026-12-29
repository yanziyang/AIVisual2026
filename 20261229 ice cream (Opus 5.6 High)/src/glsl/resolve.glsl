// averages the passes; keeps colour, its uncertainty, and the guides
uniform sampler2D uC,uG,uA;uniform float uK;layout(location=0)out vec4 oC;layout(location=1)out vec4 oN;layout(location=2)out vec4 oA;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=texelFetch(uC,p,0)*uK;float v=0.,m=0.,s=0.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec4 q=texelFetch(uC,clamp(p+ivec2(x,y),ivec2(0),textureSize(uC,0)-1),0)*uK;float l=dot(q.xyz,vec3(.3,.6,.1));m+=l;s+=max(q.w-l*l,0.);}
  v=s/9.*uK;oC=vec4(c.xyz,v);oN=texelFetch(uG,p,0)*uK;oA=texelFetch(uA,p,0)*uK;}
