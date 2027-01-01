in vec3 vP,vT;in vec2 vH;layout(location=0)out vec4 o;
#ifdef DEPTH
void main(){o=vec4(0.);}
#else
void main(){vec3 v=normalize(uCam-vP),T=normalize(vT),h=normalize(uSun+v);float s=sqrt(max(0.,1.-pow(dot(T,h),2.))),b=pow(max(dot(-v,uSun),0.),2.),sv=sunVis(vP,v);o=vec4(vec3(.85,.92,.62)*(uSkyA*.30+uSunC*sv*(.045+.22*pow(s,40.)+.55*b)),1.);}
#endif
