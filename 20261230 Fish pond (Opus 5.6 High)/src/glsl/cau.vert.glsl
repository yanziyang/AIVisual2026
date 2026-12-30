// a net of sun rays: each corner is bent by the wave it passes, and the light gathers where the net draws together
uniform sampler2D uWave;uniform vec3 uSunDir,uSunIn;uniform float uDepth;uniform ivec2 uN;out vec2 a,b;
void main(){int c=gl_VertexID%6,q=gl_VertexID/6;ivec2 g=ivec2(q%uN.x,q/uN.x)+ivec2(c==1||c==2||c==4?1:0,c==2||c==4||c==5?1:0);vec2 u=vec2(g)/vec2(uN);vec4 w=textureLod(uWave,u,0.);vec3 T=refract(-uSunDir,normalize(vec3(-w.y,1.,-w.z)),.75);vec2 p=(u-.5)*vec2(65.,47.);a=p;vec2 f=-uSunIn.xz/uSunIn.y*uDepth;b=p+T.xz/-T.y*uDepth-f;gl_Position=vec4(b/vec2(65.,47.)*2.,0.,1.);}
