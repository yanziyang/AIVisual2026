in vec3 vP,vN,vO;in vec2 vR;layout(location=0)out vec4 o;uniform vec4 uFruit,uDecay;
#ifdef DEPTH
void main(){o=vec4(0.);}
#else
void main(){vec3 v=normalize(uCam-vP),n=normalize(vN);if(vO.z<8.){vec3 g=cross(dFdx(vP),dFdy(vP));g=normalize(g);if(dot(g,v)<0.)g=-g;n=normalize(mix(n,g,uDecay.x*.75));}if(dot(n,v)<0.)n=-n;Surf S;S.p=vP;S.n=n;S.f0=.045;S.ao=1.;S.coat=0.;S.trans=vec3(0.);
 if(vO.z>8.){S.alb=mix(vec3(.13,.20,.035),vec3(.22,.10,.035),vR.x*.5+.2*vO.y);S.trans=S.alb*.3;S.rough=.42;o=vec4(lit(S,v),1.);return;}
 float sp=smoothstep(.80,.86,texture(tN,vO*1.9+vR.x).a)*.5,n1=texture(tN,vO*.35+vR.x*3.).r;vec3 ripe=mix(vec3(.36,.006,.010),vec3(.17,.003,.008),smoothstep(.3,.7,n1+vO.y*.15)),un=vec3(.28,.34,.05);vec3 a=mix(un,ripe,uFruit.y);a=mix(a,vec3(.55,.18,.10),sp*.22);a=mix(a,vec3(.035,.012,.010),uDecay.x);
 vec3 st=vec3(.36,.24,.14)*(.65+.6*texture(tN,vO*1.3).r)*(1.-.35*smoothstep(.55,.35,texture(tN,vO*3.).g));a=mix(a,st,uDecay.y);S.alb=a;S.rough=mix(mix(.13,.62,uDecay.x),.72,uDecay.y);S.rough=mix(S.rough,.12,uWet*.5);S.ao=mix(.45,1.,smoothstep(.0,.55,acos(clamp(vO.y,-1.,1.))));
 float nz=smoothstep(.9,1.,texture(tN,vP*160.).a);n=normalize(n+(texture(tN,vO*2.2).rgb-.5)*.035);S.n=n;vec3 c=lit(S,v);
 // light that enters the flesh and comes out deeper red
 float live=1.-max(uDecay.x,uDecay.y),nl=dot(n,uSun),sv=sunVis(vP,n),wrap=exp(-pow((nl+.12)/.42,2.)),back=pow(max(dot(-v,uSun),0.),2.)*pow(1.-max(dot(n,v),0.),1.4);c+=live*uSunC*vec3(.26,.006,.004)*uFruit.y*(wrap*.16*mix(.3,1.,sv)+back*.26);o=vec4(c,1.);}
#endif
