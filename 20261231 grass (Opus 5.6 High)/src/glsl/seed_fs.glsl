in vec3 vP,vN,vT;in vec4 vK;layout(location=0)out vec4 o;uniform float uSeedH;
void main(){if(vK.x<1.5||vK.x>2.5)if(h3(vec3(gl_FragCoord.xy,uSeedH+vK.w*37.))>vK.y)discard;
#ifdef DEPTH
 o=vec4(0.);
#else
 vec3 v=normalize(uCam-vP),T=normalize(vT);float mu=max(dot(-v,uSun),0.),sv=sunVis(vP,v*.3);
 if(vK.x>1.5&&vK.x<2.5){Surf S;S.p=vP;S.n=normalize(vN);float k=cos(vK.w*62.8);S.alb=mix(vec3(.20,.125,.06),vec3(.36,.25,.13),.5+.5*k)*(.75+.5*texture(tN,vP*400.).r);S.trans=vec3(0.);S.rough=.6;S.f0=.04;S.ao=1.;S.dim=1.;S.aniso=0.;S.tg=T;o=vec4(lit(S,v),1.);return;}
 float st=sqrt(max(0.,1.-pow(dot(T,uSun),2.))),tv=dot(T,v),tl=dot(T,uSun);float sp=pow(max(0.,sqrt(max(0.,1.-tl*tl))*sqrt(max(0.,1.-tv*tv))-tl*tv),90.);// light glancing along a glass thread
 vec3 a=vK.x<.5||vK.x>2.5?vec3(1.,.985,.95):mix(vec3(.75,.68,.50),vec3(.42,.30,.16),vK.z);
 vec3 c=uSunC*sv*a*(st*(.07+.22*pow(mu,3.)+.55*pow(mu,16.))+sp*.42)+a*(uSkyA*.42*uAmb*mix(.4,1.,skyVis(vP,vec3(0.,1.,0.)))+uGnd*.18);for(int i=0;i<uPn;i++){vec3 L=uPL[i].xyz-vP;c+=a*uPC2*uPL[i].w*.35/(dot(L,L)+.0006);}
 o=vec4(c,1.);
#endif
}
