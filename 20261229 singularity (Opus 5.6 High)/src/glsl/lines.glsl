// Worldlines: every thread is one life, drawn through time. Threads fill space; the camera flies among them.
uniform float uFly, uTwist, uLines, uWarm; uniform vec3 uKeyC2; out vec4 o;
void main(){ vec3 ro,rd; camRay(ro,rd); ro=gLens+uCam; vec3 col=vec3(0); float a=0.; float tmax=1e3;
#ifdef EXTRA
  vec4 ex=extra(rd); if(ex.a>.99){ o=vec4(ex.rgb,1); return; } col+=ex.rgb;
#endif
  float t=.05+.25*dither(); vec3 s=vec3(0); for(int i=0;i<86;i++){ vec3 p=ro+rd*t; p.z+=uFly; float tw=uTwist*sin(p.z*.045)*1.6; p.xy=rot2(tw)*p.xy; vec2 w=vec2(sin(p.z*.31+p.y*.5),cos(p.z*.27+p.x*.4))*.42+vec2(sin(p.z*.9),cos(p.z*.83))*.07; vec2 q=p.xy+w,c=floor(q),best=c; float d=1e3; vec3 hh=vec3(0);
      for(int k=0;k<4;k++){ vec2 g=c+vec2(k&1,k>>1)-step(fract(q),vec2(.5)); vec3 h=hash3(g+41.); vec2 e=g+.5+(h.xy-.5)*.7+.16*vec2(sin(p.z*(.7+h.x)+h.y*9.),cos(p.z*(.6+h.y)+h.x*9.)); float l=length(q-e); if(l<d&&h.z>.18){ d=l; hh=h; } }
      float core=length(p.xy); float open=smoothstep(.35,1.3,core); float r=.010+.006*hh.x; float pul=pow(.5+.5*sin(p.z*(.5+hh.y)-uFly*2.6-hh.x*40.+uT*3.),14.); vec3 k=hh.z<.62?mix(vec3(1.,.42,.10),vec3(1.,.75,.38),hh.x):hh.z<.93?vec3(.18,.52,1.):vec3(1.,.25,.42); k=mix(k,vec3(1.,.62,.28),uWarm); float dt=max(d*.62,.018+t*.004); s+=k*(r*r/(d*d+r*r*.35))*(.16+2.6*pul)*open*exp(-t*.075)*dt*5.; s+=k*exp(-d*7.)*.012*open*exp(-t*.10)*dt; t+=dt; if(t>42.) break; }
  col+=s*uLines; float c=max(dot(rd,vec3(0,0,1)),0.); col+=(vec3(1.,.70,.40)*pow(c,260.)*3.+vec3(.5,.5,.9)*pow(c,30.)*.14)*uLines*uWarm; o=vec4(tame(col,70.),1); }
