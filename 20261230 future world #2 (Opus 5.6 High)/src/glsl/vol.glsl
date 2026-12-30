in vec2 uv;out vec4 o;uniform sampler2D uG3,uZ;uniform mat4 uInv;uniform vec3 uEye;uniform uint uFr;uniform vec4 uFog;
// haze lit by lamps and sun: one random depth per pixel and sub-frame, with a real shadow ray, so beams and shafts appear by themselves
void main(){vec4 w=uInv*vec4(uv*2.-1.,1.,1.);vec3 d=normalize(w.xyz/w.w-uEye);float z=textureLod(uZ,uv,0.).r,D=z>=1.?1e4:textureLod(uG3,uv,0.).z;seed(uvec2(gl_FragCoord.xy)+7u,uFr+99u);float T=min(D,uFog.w),u=rnd(),t=T*u*u+.05,pdf=1./(2.*T*max(u,.02));vec3 p=uEye+d*t,c=vec3(0);float in_=ins(p);float sg=mix(uFog.x,uFog.y,in_);
 for(int s=0;s<2;s++){vec3 L=d,E=vec3(0);float dist=900.;bool on=s==0?uNL>0:uSunC.x>.01;if(on){if(s==0)on=pick(p,d,1.,5,L,dist,E);else L=sunDir();}
  if(on){Hit h=trace(p,L,dist,true);if(h.k==0){float g=s==0?.45:.72,k=dot(d,L);c+=(s==0?min(E,vec3(60.)):uSunC*uFog.z)*(1.-g*g)/pow(1.+g*g-2.*g*k,1.5)*.0796;}}}
 o=vec4(min(c*sg/pdf*exp(-sg*t*.5),vec3(12.)),1.);}
