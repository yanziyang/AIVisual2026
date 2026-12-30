// light hanging in the air, or in the water
in vec2 uv;out vec4 o;uniform sampler2D uLit,uG3;uniform sampler2DShadow uSunMap,uUnderMap;uniform mat4 uSunM,uUnderM,uIVP;uniform vec3 uEye,uFogC;uniform float uDens;
void main(){seed(gl_FragCoord.xy,uSeedF.z);vec4 L=texture(uLit,uv);vec4 h=uIVP*vec4(uv*2.-1.,1.,1.);vec3 D=normalize(h.xyz/h.w-uEye);float g=.55,m=dot(D,uSunDir);vec3 add=vec3(0),tr=vec3(1);
#ifdef UNDER
  float up=D.y>0.?(-uEye.y)/D.y:1e3,far=min(min(L.a,up),70.);const int K=9;float j=rnd(),st=far/float(K);m=dot(D,uSunIn);float ph=.07+.16*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5);
  for(int i=0;i<K;i++){float t=(float(i)+j)*st;vec3 p=uEye+D*t;if(p.y>0.)break;vec3 e=entry(p);vec3 q=(uUnderM*vec4(p,1.)).xyz*.5+.5;float v=gobo(e)*caustic(e,-p.y)*texture(uUnderMap,vec3(q.xy,q.z-.002));v*=.75+.5*n3(p*.5+uSeedF.w*0.).x;add+=uSunCol*v*ph*uDens*1.5*st*exp(-uAbs*(t+-p.y/uSunIn.y));add+=uFogC*uDens*st*.5*exp(-uAbs*t);}
  tr=exp(-uAbs*far-uDens*far*.8);
#else
  float far=min(L.a,190.);const int K=6;float j=rnd(),st=far/float(K);float ph=.05+.09*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5);for(int i=0;i<K;i++){float t=(float(i)+j)*st;vec3 p=uEye+D*t;vec3 q=(uSunM*vec4(p,1.)).xyz*.5+.5;float v=gobo(p);if(all(lessThan(abs(q-.5),vec3(.5))))v*=texture(uSunMap,vec3(q.xy,q.z-.0006));add+=uSunCol*v*ph*uDens*st;}
#endif
  o=vec4(L.rgb*tr+add,L.a);}
