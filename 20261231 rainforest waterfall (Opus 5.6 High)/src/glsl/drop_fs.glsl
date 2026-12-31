in vec2 vU;in vec3 vP;uniform sampler2D tL;uniform vec3 uRt,uUp;uniform float uLong;uniform vec4 uDrop;out vec4 o;
void main(){vec2 q=vU;float y=q.y;if(y>0.){y/=uLong;q.x*=mix(1.,1.+.9*y,sat(uLong-1.)*1.2);}q.y=y;float r=dot(q,q);if(r>1.)discard;float D=length(vP-uCam);if(texelFetch(tL,ivec2(gl_FragCoord.xy),0).a<D-.02)discard;
 vec3 V=normalize(uCam-vP),N=normalize(uRt*q.x+uUp*q.y+V*sqrt(1.-r));vec2 uv=gl_FragCoord.xy/vec2(1920.,1080.);
 vec2 s=clamp(vec2(.5)-q*vec2(.42,.46)*(.55+.55*r)+(uv-.5)*.2,.01,.99);vec3 c=textureLod(tL,s,0.).rgb*.55+.45*(textureLod(tL,s+vec2(.004,.006),0.).rgb+textureLod(tL,s-vec2(.004,.006),0.).rgb)*.5;
 float F=.02+.98*pow(1.-max(dot(N,V),0.),5.);vec3 R=reflect(-V,N);c=min(c,vec3(12.))*1.55*mix(1.05,.20,smoothstep(.55,1.,r))*mix(.75,1.25,sat(.5-q.y*.5));c=mix(c,skyTint(R)*uAmb*.9*smoothstep(-.3,.6,R.y),F);
 vec3 H=normalize(uSun+V);c+=uSunC*(4.*pow(max(dot(N,H),0.),900.)+.9*pow(max(dot(normalize(-V-N*1.2),uSun),0.),24.));float w=smoothstep(.30,.24,length(q-vec2(-.34,.42)))*.55;c+=skyTint(vec3(0,1,0))*uAmb*w;o=vec4(c,D);}
