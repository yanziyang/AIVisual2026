in vec3 vP,vN,vL;in vec2 vK;layout(location=0)out vec4 o;
#ifdef DEPTH
void main(){if(vK.x>6.5&&fract(gl_FragCoord.x*.5+gl_FragCoord.y*.25)<.7)discard;o=vec4(0.);}
#else
uniform float uSeedF;
void main(){vec3 v=normalize(uCam-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;Surf S;S.p=vP;S.n=n;S.trans=vec3(0.);S.f0=.045;S.rough=.16;S.ao=1.;S.coat=0.;S.alb=vec3(.010,.009,.009);float k=vK.x;
 if(k<.5){S.rough=.4;S.ao=.6;}
 else if(k<1.5){vec2 q=vec2(abs(vL.x),vL.z);float d=1.;d=min(d,length((q-vec2(0.,.215))*vec2(1.,.9))-.085);d=min(d,length(q-vec2(.235,.07))-.085);d=min(d,length(q-vec2(.165,-.20))-.095);d=min(d,length(q-vec2(.33,-.17))-.062);float sp=smoothstep(.008,-.008,d);vec3 r=mix(vec3(.56,.030,.008),vec3(.44,.014,.006),texture(tN,vL*1.4).r);S.alb=mix(r,vec3(.010),sp);S.rough=.15+.05*texture(tN,vL*9.).r;S.alb*=smoothstep(.0,.012,q.x)*.6+.4;}
 else if(k<2.5){float w=smoothstep(.02,-.01,length((vec2(abs(vL.x),vL.z)-vec2(.20,.40))*vec2(1.,1.3))-.075);S.alb=mix(S.alb,vec3(.72,.66,.52),w);}
 else if(k<3.5){float w=smoothstep(.01,-.01,length(vec2(abs(vL.x)-.075,vL.y-.21))-.028)*step(.5,vL.z);S.alb=mix(S.alb,vec3(.7,.64,.5),w);}
 else if(k<4.5){S.rough=.08;}else if(k<6.5){S.rough=.35;S.alb=vec3(.022,.014,.010);}
 else{float vein=smoothstep(.82,1.,sin(vL.z*46.+sin(abs(vL.x)*9.)*2.)),a=.22+.5*vein;if(h3(vec3(gl_FragCoord.xy,uSeed))>a)discard;S.alb=vec3(.16,.10,.05);S.trans=vec3(.35,.24,.12);S.rough=.2;S.f0=.08;}
 vec3 c=lit(S,v);if(k>.5&&k<3.5){float nv=max(dot(n,v),0.);vec3 r=reflect(-v,n);c+=envR(r,1.)*(.03+.5*pow(1.-nv,5.));}o=vec4(c,1.);}
#endif
