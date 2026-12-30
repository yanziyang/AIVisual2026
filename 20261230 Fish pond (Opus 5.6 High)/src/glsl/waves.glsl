// exact linear water waves in a box: every mode swings at its own pace, w² = (g k + s k³) tanh(k h)
in vec2 uv;out vec4 o;const vec2 LL=vec2(65.,47.);
#ifdef MODES
uniform vec4 uEv[72];uniform float uEr[72];uniform int uNe;uniform float uTime,uBreeze;
void main(){vec2 m=floor(gl_FragCoord.xy);if(m.x+m.y<.5){o=vec4(0);return;}vec2 kk=m*PI/LL;float k=length(kk),w=sqrt((981.*k+72.*k*k*k)*tanh(k*17.)),damp=.32+.020*k*k+.10*k,a=0.;for(int i=0;i<uNe;i++){vec4 e=uEv[i];float t=uTime-e.z;if(t<0.)continue;float r=uEr[i],S=e.w*PI*r*r*exp(-k*k*r*r*.25)*(k*k*r*r*.25);a+=S*cos(kk.x*(e.x+LL.x*.5))*cos(kk.y*(e.y+LL.y*.5))*cos(w*t)*exp(-damp*t);}
  a*=(m.x>0.?2.:1.)*(m.y>0.?2.:1.)/(LL.x*LL.y);// a breath of wind: every short wave is a little awake, each with its own phase
  if(uBreeze>0.&&k>.7&&k<4.5){vec3 h=fract(sin(vec3(dot(m,vec2(12.9898,78.233)),dot(m,vec2(39.346,11.135)),dot(m,vec2(73.156,52.235))))*43758.5453);a+=uBreeze*.0024/k*sqrt(-2.*log(h.x+1e-4))*cos(6.2832*h.y)*smoothstep(.7,1.3,k)*smoothstep(4.5,2.2,k)*cos(w*uTime+6.2832*h.z);}
  o=vec4(a*smoothstep(256.,200.,max(m.x,m.y)),0,0,1);}
#endif
#ifdef SUMZ
uniform sampler2D uA;void main(){int m=int(gl_FragCoord.x);float z=uv.y*PI;vec2 s=vec2(0);for(int n=0;n<256;n++){float a=texelFetch(uA,ivec2(m,n),0).x;s+=a*vec2(cos(float(n)*z),-sin(float(n)*z)*float(n)*PI/LL.y);}o=vec4(s,0,1);}
#endif
#ifdef SUMX
uniform sampler2D uA;void main(){int y=int(gl_FragCoord.y);float x=uv.x*PI;vec3 s=vec3(0);for(int m=0;m<256;m++){vec2 a=texelFetch(uA,ivec2(m,y),0).xy;float c=cos(float(m)*x);s+=vec3(a.x*c,-a.x*sin(float(m)*x)*float(m)*PI/LL.x,a.y*c);}o=vec4(s,1);}
#endif
