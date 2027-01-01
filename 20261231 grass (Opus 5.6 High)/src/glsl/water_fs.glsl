in vec3 vP;layout(location=0)out vec4 o;uniform sampler2D tR;uniform vec2 uRes;
void main(){vec3 v=normalize(uCam-vP);float D=distance(vP,uCam),t=uTime;vec2 p=vP.xz;vec2 g=vec2(texture(tN,vec3(p*.11+t*.02,t*.03)).r-texture(tN,vec3(p*.11+.13-t*.013,t*.03)).r,texture(tN,vec3(p*.13+.5+t*.017,t*.035)).r-texture(tN,vec3(p*.13+.63,t*.03)).r);float am=.030+.05*length(uWind.xy);vec3 n=normalize(vec3(g.x*am,1.,g.y*am));
 vec2 u=gl_FragCoord.xy/uRes;vec2 of=n.xz*vec2(1.2,3.)*min(1.,6./D+.25);vec3 r=texture(tR,clamp(vec2(u.x,u.y)+of,.002,.998)).rgb;float F=.02+.98*pow(1.-max(dot(n,v),0.),5.);vec3 deep=vec3(.010,.018,.016)*(uSkyA+uSunC*.12);vec3 h=normalize(uSun+v);
 vec3 c=mix(deep,r,F)+uSunC*pow(max(dot(n,h),0.),2200.)*F*30.;o=vec4(c,1.);}
