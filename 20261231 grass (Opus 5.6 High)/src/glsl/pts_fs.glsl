in vec2 vQ;in vec3 vP;in vec4 vK;in vec2 vS;layout(location=0)out vec4 o;uniform sampler2D tZ;uniform vec3 uTintP;
float fz(vec2 q,float rnd){float r=length(q),a=atan(q.y,q.x)/6.2831853;float n=30.,k=abs(fract(a*n+rnd*7.)-.5)/n*6.2831853*r;return .22+.55*smoothstep(.05,.0,k)+.6*smoothstep(.16,.05,r);}
void main(){float z=texelFetch(tZ,ivec2(gl_FragCoord.xy),0).r;if(z<gl_FragCoord.z)discard;vec2 q=vec2(max(abs(vQ.x)-vS.y,0.),vQ.y);float r=length(q);if(r>1.)discard;vec3 v=normalize(uCam-vP);float mu=max(dot(-v,uSun),0.);
 float bl=smoothstep(.95,.5,vS.x);// 1 when the lens blurs it to a plain disc
 float disc=smoothstep(1.,.90,r)*(.85+.3*smoothstep(.5,.95,r));
 if(vK.w<.5){float gl=mix(exp(-r*r*7.)*.55+3.*smoothstep(.22,.10,r),disc,bl);o=vec4(uTintP*vK.x*gl,0.);}
 else if(vK.w<1.5){float c0=cos(vK.z),s0=sin(vK.z);vec2 e=vec2(c0*vQ.x+s0*vQ.y,(-s0*vQ.x+c0*vQ.y)*(1.+1.2*vK.y));float f=length(e)>1.?0.:fz(e,vK.y);float a=mix(f,disc*.55,bl)*clamp(vK.x,0.,1.);vec3 c=uSunC*sunVis(vP,v)*(.07+.6*pow(mu,4.)+1.2*pow(mu,18.))+uSkyA*.42;o=vec4(c*uTintP*a,a);}
 else{float a=mix(exp(-r*r*4.),disc,bl)*clamp(vK.x,0.,1.);vec3 c=uSunC*sunVis(vP,v)*(.10+1.5*pow(mu,5.))+uSkyA*.25;o=vec4(c*uTintP*a,a);}}
