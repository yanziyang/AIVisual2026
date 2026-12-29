// Draws a solid object (astronaut or ship) close to the camera. It is described by a distance function and lit by what the scene looks like from its place.
uniform vec3 uOP, uOX, uOY, uOZ, uKey, uKeyC, uAmbC; uniform float uOS, uBound, uEnvK;
vec3 toObj(vec3 v){ return vec3(dot(v,uOX),dot(v,uOY),dot(v,uOZ)); }
vec3 toWorld(vec3 v){ return uOX*v.x+uOY*v.y+uOZ*v.z; }
vec3 nrmAt(vec3 p,float e){ vec3 n=vec3(0); for(int i=0;i<4;i++){ vec3 h=.5773*(2.*vec3(((i+3)>>1)&1,(i>>1)&1,i&1)-1.); n+=h*map(p+h*e); } return normalize(n); }
float occl(vec3 p,vec3 n){ float s=0.,w=1.; for(int i=1;i<5;i++){ float d=.035*float(i*i)*OSZ; s+=(d-map(p+n*d))*w/d*.25; w*=.8; } return clamp(1.-s*1.15,0.,1.); }
float shadow(vec3 p,vec3 d){ float t=.02*OSZ,s=1.; for(int i=0;i<22;i++){ float h=map(p+d*t); s=min(s,9.*h/t); t+=clamp(h,.02*OSZ,.5*OSZ); if(s<.01||t>5.*OSZ) break; } return clamp(s,0.,1.); }
vec4 extra(vec3 rd){ vec3 o=toObj(gLens-uOP)/uOS,d=toObj(rd); float b=dot(o,d),c=dot(o,o)-uBound*uBound,h=b*b-c; vec3 glw=glow(o,d,1e3); if(h<0.) return vec4(glw,0); h=sqrt(h); float t=max(-b-h,0.),t1=-b+h; if(t1<0.) return vec4(glw,0); float px=uTan*2./uRect.z,cov=1e3; bool hit=false; vec3 p; t+=map(o+d*t)*dither()*.5;
  for(int i=0;i<150;i++){ p=o+d*t; float m=map(p); if(m<px*t*.35+1e-4){ hit=true; break; } t+=m*STEPK; if(t>t1) break; }
  if(!hit) return vec4(glw,0); vec3 n=nrmAt(p,max(px*t*.7,.0012*OSZ)); vec3 em; vec3 alb; float rough,metal; surf(p,n,alb,rough,metal,em); if(dot(n,d)>0.) n=normalize(n-d*dot(n,d)*1.02);
  float ao=occl(p,n),nv=max(dot(n,-d),.02); vec3 wn=toWorld(n),wr=toWorld(reflect(d,n)); vec3 f0=mix(vec3(.04),alb,metal),F=f0+(1.-f0)*pow(1.-nv,5.)*(1.-rough*.7);
  vec3 dif=envAt(wn,8.3)*1.0+envAt(wn,7.)*.5+uAmbC,spe=envAt(wr,rough*8.5); vec3 k=toObj(uKey); float nl=max(dot(n,k),0.),sh=nl>0.&&dot(uKeyC,uKeyC)>0.?shadow(p+n*.01*OSZ,k):0.; vec3 hv=normalize(k-d); float a2=sq(rough*rough+.02),nh=max(dot(n,hv),0.); float D=a2/(PI*sq(nh*nh*(a2-1.)+1.));
  vec3 col=(alb*(1.-metal))*(dif*uEnvK*ao+uKeyC*nl*sh)+spe*F*uEnvK*mix(ao,1.,.4)+uKeyC*nl*sh*F*min(D,40.)*(metal>.98&&rough<.1?0.:.25)+em; return vec4(tame(col+glow(o,d,t),90.),1); }
