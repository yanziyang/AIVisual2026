in vec3 vP,vN;in vec4 vG;layout(location=0)out vec4 o;
#ifdef DEPTH
void main(){o=vec4(0.);}
#else
void main(){vec3 v=normalize(uCam-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;float k=fract(vG.y*3.7);vec3 p=k<.62?vec3(.80,.80,.78):k<.86?vec3(.80,.52,.02):vec3(.16,.22,.70);Surf S;S.p=vP;S.n=n;S.alb=vG.x<.5?p*(.8+.2*vG.z):vG.x<1.5?(k<.62?vec3(.72,.42,.02):p*.55):vec3(.07,.12,.02);S.trans=S.alb*(vG.x<.5?.5:.3);S.rough=.6;S.f0=.035;S.ao=1.;S.coat=0.;o=vec4(lit(S,v),1.);}
#endif
