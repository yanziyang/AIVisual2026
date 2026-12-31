// Sun, sky, and what the baked grid knows about light at any place
uniform vec3 uSun,uSunC,uZen,uHor,uGlow,uCam;uniform float uT,uSeed,uAmb,uBounce;
uniform sampler3D tVis,tBnc,tN3;uniform vec3 uRLo,uRSz;
vec3 skyRaw(vec3 d){float y=max(d.y,0.),c=max(dot(d,uSun),0.);vec3 s=mix(uHor,uZen,1.-pow(1.-y,2.2));s+=uGlow*(.55*pow(c,7.)+.30*pow(c,60.));return s;}
vec3 sky(vec3 d,float blur){vec3 s=skyRaw(d);float c=max(dot(d,uSun),0.);
 if(d.y>.02){vec2 q=d.xz/(d.y+.18)*.9+uT*.004;float a=blur>.5?.5:smoothstep(.46,.78,fbm2(q*1.5+3.,5)*.72+.28*fbm2(q*4.+9.,4)+.03);vec3 cl=mix(uHor*1.05,uHor*.8+uZen*.35,.35)+uGlow*(.6*pow(c,4.)+1.2*pow(c,24.));s=mix(s,cl*1.25,a*.72*smoothstep(.02,.22,d.y));}
 if(blur<.5)s+=uSunC*7.*smoothstep(.99994,.99998,dot(d,uSun));return s;}
vec3 gridAt(vec3 p){return (p-uRLo)/uRSz;}
vec4 vis(vec3 p){return texture(tVis,gridAt(p))*vec4(1.,2.,2.,2.)-vec4(0.,1.,1.,1.);}
vec3 bounceAt(vec3 p){vec3 g=gridAt(p);return textureLod(tBnc,g,1.).rgb*.30+textureLod(tBnc,g,2.).rgb*.55+textureLod(tBnc,g,3.).rgb*.75+textureLod(tBnc,g,4.).rgb*.6;}
vec3 skyTint(vec3 n){vec3 s=mix(uHor,uZen,.35+.45*sat(n.y));return s+uGlow*.10*sat(dot(n,uSun)*.5+.5);}
// light from the sky and from lit leaves and rock, on a surface facing n
vec3 ambient(vec3 p,vec3 n){vec4 v=vis(p+n*.8);float e=max(v.x+dot(v.yzw,n)*1.7,.085);return (skyTint(n)*e*uAmb+bounceAt(p+n*.8)*uBounce);}
vec3 ambient0(vec3 p){vec4 v=vis(p);return skyTint(vec3(0,.6,0))*max(v.x,.03)*1.3*uAmb+bounceAt(p)*uBounce;}
