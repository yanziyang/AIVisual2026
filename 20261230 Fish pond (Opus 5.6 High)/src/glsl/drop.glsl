// a free drop: a real lens. In and out of the ball, then a look at the garden's picture, which therefore stands on its head
in vec3 vP,vN;in float vR;out vec4 o;uniform vec3 uEye;uniform samplerCube uEnv;uniform float uEnvK;uniform sampler2DShadow uSunMap;uniform mat4 uSunM;
void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<.0)N=normalize(N-V*dot(N,V)*1.01);float c=max(dot(N,V),0.),F=fresnel(c,1.333);vec3 T=refract(-V,N,.75);float t=2.*max(-dot(N,T),.0);vec3 N2=normalize(N+T*t),T2=refract(T,-N2,1.333);float F2=fresnel(max(dot(T,N2),0.),.75);if(dot(T2,T2)<.1){T2=reflect(T,-N2);F2=0.;}
  vec3 r=textureLod(uEnv,reflect(-V,N),0.).rgb,b=textureLod(uEnv,T2,.5).rgb*(1.-min(F2,.9)*.8);float g=gobo(vP);vec3 q=(uSunM*vec4(vP,1.)).xyz*.5+.5;g*=texture(uSunMap,vec3(q.xy,q.z-.0006));
  vec3 H=normalize(uSunDir+V);vec3 col=(mix(b,r,F))*uEnvK+uSunCol*g*(pow(max(dot(N,H),0.),2500.)*14.*F*20.+pow(max(dot(T2,uSunDir),0.),350.)*2.2);o=vec4(min(col,vec3(60.)),length(uEye-vP));}
