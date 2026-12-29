// A view of the black hole and the sky around it.
uniform float uStars, uBlue; uniform int uSteps; out vec4 o;
void main(){ vec3 ro,rd; camRay(ro,rd);
  vec3 col=vec3(0); float a0=0.;
#ifdef EXTRA
  vec4 ex=extra(rd); if(ex.a>=.999){ o=vec4(tame(ex.rgb,90.),1); return; } col=ex.rgb; a0=ex.a;
#endif
  vec3 v,dir; float E,sh,left; bool away; launch(uCam,rd,v,E,sh); vec3 c=vec3(0);
  if(E<=0.){ dir=rd; left=0.; away=false; } else c=follow(uCam,v,E,uEnvMap>0.?.7:.35+.65*dither(),uSteps,dir,left,away);
  float D=clamp(sh/max(E,.03),.02,12.); c*=pow(sh,3.);
  vec3 dx=dFdx(dir),dy=dFdy(dir); if(away&&left>.01){ float px=uEnvMap>0.?.004:uTan*2./uRect.z; float ln=max(length(dx),length(dy)); vec3 s=ln<.35?stars(dir,dx,dy,px)*uStars:vec3(0); s+=skyTex(dir,dx,dy)*uStars*1.6; float k=pow(D,uBlue); s*=k; float bl=clamp(log(D)*.55,-1.,1.); s*=bl>0.?mix(vec3(1),vec3(.42,.70,1.7),bl):mix(vec3(1),vec3(1.5,.72,.36),-bl); c+=s*left; }
  o=vec4(tame(col+(1.-a0)*c,90.),1); }
