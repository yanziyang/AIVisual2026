in vec3 vP,vN;in vec4 vC;in vec4 vU;in vec2 vR;layout(location=0)out vec4 o;uniform float uClip,uSeedH;uniform vec4 uFl;
// the parachute of a dandelion seen as a disc of hairs; x,y in -1..1
float fuzz(vec2 q,float rnd,float px){float r=length(q),a=atan(q.y,q.x)/6.2831853;if(r>1.)return 0.;float n=46.,k=abs(fract(a*n+rnd*7.)-.5)/n*6.2831853*r,w=.018+.4*px;return smoothstep(w*1.6,w*.4,k)*min(1.,.030/w)*smoothstep(1.,.86,r+.2*h2(vec2(floor(a*n+rnd*7.),rnd)))+.5*smoothstep(.10,.03,r);}
void main(){if(vP.y<uClip)discard;float kd=vU.z;
 if(kd>5.5){vec2 q=vU.xy*2.-1.;float al;if(kd<6.5){float px=fwidth(q.x)+fwidth(q.y);al=px>.25?.30*step(length(q),.95):fuzz(q,vU.w,px*.5);}else{float r=length(q);al=r>1.?0.:r<.16?1.:.34+.30*smoothstep(.6,.95,r)-.4*smoothstep(.93,1.,r);}if(h3(vec3(gl_FragCoord.xy,uSeedH+vU.w*31.))>al)discard;}
#ifdef DEPTH
 o=vec4(0.);
#else
 vec3 v=normalize(uCam-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;Surf S;S.p=vP;S.alb=vC.rgb;S.rough=.5;S.f0=.04;S.ao=mix(.25,1.,smoothstep(.0,.6,vR.x));S.dim=1.;S.aniso=0.;S.tg=vec3(0.,1.,0.);float D=distance(vP,uCam),fine=smoothstep(3.,.4,D),r=vU.w;
 S.alb*=mix(vec3(1.),vec3(.80+.4*fract(r*3.1),.82+.36*fract(r*5.7),.80+.4*fract(r*9.1)),uFl.z);vec2 u=vU.xy;
 if(kd<-.5){// a blade of grass at arm's length and closer: ribs, cells, a pale midrib, a rough edge
  float x=u.x*2.-1.,mm=u.y*uFl.y;vec3 nn=texture(tN,vec3(x*.22+r,mm*.9,r)).rgb;float ri=cos(x*44.+nn.r*.8),r3=cos(x*150.);float mid=smoothstep(.10,.02,abs(x));S.alb*=.78+.45*nn.b+.12*ri+.05*r3;S.alb=mix(S.alb,S.alb*1.7+.02,mid*.7);S.alb=mix(S.alb,vec3(.30,.20,.09),smoothstep(.965,1.,u.y+.03*nn.r)*.8);vec3 sd=normalize(dFdx(vP)*dFdx(u.x)+dFdy(vP)*dFdy(u.x)+1e-9);n=normalize(n+sd*(.16*sin(x*44.)+.05*sin(x*150.))*(1.-mid));S.rough=.34;S.f0=.045;S.ao=1.;S.tg=vec3(0.);}
 else if(kd<.5){S.alb*=1.+fine*.16*sin(u.x*60.);}
 else if(kd<1.5){float ve=sin(u.x*38.+3.*sin(u.y*5.+r*9.))*.5+.5,nn=texture(tN,vec3(u*.35,r)).r;S.alb*=mix(1.,.82+.22*ve,fine)*(.86+.28*nn);S.rough=.62;S.f0=.03;n=normalize(n+fine*.10*vec3(ve-.5,nn-.5,.5-ve));}
 else if(kd<2.5){float k=texture(tN,vP*vec3(28.)).g;S.alb*=.55+.9*k;S.rough=.7;}
 else if(kd<3.5){float ve=sin(u.x*30.);S.alb*=.94+.08*ve;S.rough=mix(.20,.5,smoothstep(.5,.0,u.y));S.f0=.05;}
 else if(kd<4.5){S.alb*=.75+.5*texture(tN,vP*17.).g;S.rough=.65;S.ao=1.;}
 else if(kd<5.5){float k=h2(floor(vec2(u.x*170.,u.y*420.)));S.alb*=.45+1.1*k;S.rough=.9;S.f0=.02;S.ao=1.;n=normalize(n+(h33(vec3(floor(u*vec2(170.,420.)),1.))-.5)*.8);}
 S.n=n;S.trans=S.alb*vC.a*(kd<.5?vec3(1.15,1.25,.5):vec3(1.));
 if(kd>5.5){// silk: bright against the light, grey with it
  float mu=max(dot(-v,uSun),0.),sv=sunVis(vP,v);vec3 c=uSunC*sv*(.05+.34*pow(mu,4.)+.5*pow(mu,18.))+uSkyA*.30*uAmb*mix(.4,1.,skyVis(vP,vec3(0.,1.,0.)))+uGnd*.06;for(int i=0;i<uPn;i++){vec3 L=uPL[i].xyz-vP;c+=uPC2*uPL[i].w*.25/(dot(L,L)+.0006);}o=vec4(c*vec3(1.,.97,.92),1.);return;}
 vec3 c=lit(S,v);if(kd>4.5&&kd<5.5||kd>3.5&&kd<4.5){float rim=pow(1.-max(dot(n,v),0.),3.),mu=max(dot(-v,uSun),0.);c+=uSunC*sunVis(vP,n)*rim*pow(mu,2.)*S.alb*3.5;}
 if(uWet>0.&&kd<3.5&&kd>-.5){vec3 h=h33(floor(vP*700.));vec3 m=normalize(h-.5+n*.7);c+=uSunC*sunVis(vP,n)*step(h.x,uWet*.4)*pow(max(dot(m,normalize(uSun+v)),0.),240.)*3.;}
 o=vec4(c,1.);
#endif
}
