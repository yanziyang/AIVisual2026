// joins ice cream (x) and chocolate (y) into one volume; the small blur is surface tension, it rounds off where lines meet
uniform float uZ,uVox;uniform vec3 uB0;uniform sampler3D uM,uC;out vec4 o;
void main(){ivec3 p=ivec3(gl_FragCoord.xy,uZ);float m=texelFetch(uM,p,0).x;vec3 S=vec3(textureSize(uC,0)),u=(vec3(p)+.5)/S,e=1.25/S;float c=texelFetch(uC,p,0).x;
  if(c<5.5){float s=0.;for(int i=0;i<8;i++){vec3 q=vec3(i&1,(i>>1)&1,i>>2)*2.-1.;s+=min(texture(uC,u+q*e).x,2.2);}c=mix(min(c,2.2),s/8.,.7)-.09;vec3 w=uB0+(vec3(p)+.5)*uVox;c+=vnoise(w*.3)*.10;}
  else c=max(6.,m-12.);o=vec4(m,min(c,30.),0,1);}
