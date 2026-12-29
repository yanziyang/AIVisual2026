// one piece of chocolate line. A film hugs the surface: its width is measured along the ice cream, its height away from it.
uniform sampler3D uM;uniform vec3 uB0,uN;uniform float uVox;flat in vec4 A,B;in vec3 P;out vec4 o;
void main(){vec3 d=B.xyz-A.xyz,v=P-A.xyz;float q=clamp(dot(v,d)/max(dot(d,d),1e-5),0.,1.),r=mix(abs(A.w),abs(B.w),q),D=length(v-d*q);
  if(A.w<0.){o=vec4(D-r);return;}
  float c=texture(uM,(P-uB0)/(uN*uVox)).x,l=sqrt(max(D*D-c*c,0.)),k=max(B.w<0.?r/2.5:r/2.2,1.25),h=c*k,f=length(vec2(l,h)),g=max(length(vec2(l,h*k))/max(f,1e-3),1.);float e=(f-r)/g;o=vec4(e*(e>0.?.85:.8));}
