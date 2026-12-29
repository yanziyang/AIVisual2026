// turns the sculpted field into a true distance near the surface, and softens creases finer than a voxel
uniform float uZ,uVox;uniform sampler3D uF;out vec4 o;
float F(ivec3 p){return texelFetch(uF,clamp(p,ivec3(0),textureSize(uF,0)-1),0).x;}
void main(){ivec3 p=ivec3(gl_FragCoord.xy,uZ);float f=0.;for(int i=0;i<27;i++){ivec3 q=ivec3(i%3,(i/3)%3,i/9)-1;f+=F(p+q)*float((2-abs(q.x))*(2-abs(q.y))*(2-abs(q.z)));}f/=64.;vec3 g=vec3(F(p+ivec3(1,0,0))-F(p-ivec3(1,0,0)),F(p+ivec3(0,1,0))-F(p-ivec3(0,1,0)),F(p+ivec3(0,0,1))-F(p-ivec3(0,0,1)))/(2.*uVox);
  o=vec4(f/max(length(g),.75),0,0,1);}
