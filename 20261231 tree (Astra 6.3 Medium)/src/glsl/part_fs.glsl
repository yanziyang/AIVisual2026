in vec2 vQ;in vec3 vP,vN;in vec4 vK;layout(location=0)out vec4 o;
#ifdef SOFT
uniform sampler2D tZ;uniform vec2 uNF;uniform vec4 uTintP;
void main(){float z=texelFetch(tZ,ivec2(gl_FragCoord.xy),0).r;if(z<gl_FragCoord.z)discard;if(vK.w>3.5){
 float r=length(vQ);
 vec3 col=mix(vec3(.05,1.,.86),vec3(1.,.53,.065),smoothstep(.12,.47,vK.y));
 o=vec4(col*(28.*exp(-r*r*340.)+1.35*exp(-r*6.))*vK.x*uTintP.a,0.);return;
}
vec3 v=normalize(uCam-vP);float mu=max(dot(-v,uSun),0.),a;vec3 c;if(vK.w<.5){a=smoothstep(1.,.2,length(vQ));c=uSunC*(.10+1.8*pow(mu,5.))*sunVis(vP,v)+uSkyA*.3;}else if(vK.w<1.5){a=(1.-vQ.x*vQ.x)*(1.-vQ.y*vQ.y)*.55;c=uSkyA*1.3+uSunC*(.05+.5*pow(mu,4.));}else{a=smoothstep(1.,.35,length(vQ));c=(uSkyA*.95+uSunC*.22*sunVis(vP,v))*.9;}a*=uTintP.a;o=vec4(c*uTintP.rgb*a,a);}
#else
uniform vec4 uTintP;
void main(){vec2 q=vQ;float w=.80*sqrt(max(0.,1.-q.y*q.y))*(.75+.25*q.y);if(abs(q.x)>w||q.y>.92-.25*exp(-q.x*q.x*20.))discard;vec3 v=normalize(uCam-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;Surf S;S.p=vP;S.n=n;S.alb=uTintP.rgb*mix(vec3(1.),vec3(1.,.72,.80),.5*vK.y);S.trans=S.alb*.5;S.rough=.6;S.f0=.035;S.ao=1.;S.coat=0.;o=vec4(lit(S,v),1.);}
#endif

