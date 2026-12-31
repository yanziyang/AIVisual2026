// Puts the sky behind the picture and the air in front of it: haze, mist in the valley, and beams where the crown lets sun through
in vec2 uv;out vec4 o;uniform sampler2D tL,tZ,tSV;uniform mat3 uRay,uSV;uniform vec2 uNF;uniform vec4 uHaze,uShaft;uniform vec3 uHor,uGlow;uniform vec4 uDisc;
void main(){float z=texelFetch(tZ,ivec2(gl_FragCoord.xy),0).r;vec3 r=uRay*vec3(uv*2.-1.,1.),d=normalize(r);float len=length(r);bool sky=z>=1.;float lz=sky?uNF.y:2.*uNF.x*uNF.y/(uNF.y+uNF.x-(z*2.-1.)*(uNF.y-uNF.x));vec3 c;
 if(sky){vec3 q=uSV*d;vec2 s=q.xy/q.z*.5+.5;c=q.z>0.?texture(tSV,s).rgb:skyTex(d,0.);float m=dot(d,uDisc.xyz);c+=uSunC*uDisc.w*(smoothstep(.99990,.99996,m)*9.+.9*pow(max(m,0.),1500.));}
 else c=texelFetch(tL,ivec2(gl_FragCoord.xy),0).rgb;
 float D=lz*len,mu=max(dot(d,uSun),0.);if(uHaze.w>0.){float dy=d.y*D,H=uHaze.z,k=abs(dy)<.01?1.:(1.-exp(-clamp(dy/H,-30.,30.)))/(dy/H),od=uHaze.x*exp(-(uCam.y-uHaze.y)/H)*k*D+uHaze.w*D;if(sky)od=min(od,uHaze.x*H*9.)*smoothstep(.25,0.,d.y);float T=exp(-od);vec3 f=uHor*.80+uGlow*(.22*pow(mu,4.)+.45*pow(mu,20.));c=mix(f,c,T);}
 if(uShaft.x>0.){float M=min(D,uShaft.y),s=0.,j=fract(ign(gl_FragCoord.xy)+uSeed*.618);for(int i=0;i<7;i++){vec3 p=uCam+d*M*(float(i)+j)/7.;float a,v=tap(tS1,uM1,p,vec2(0.),a);s+=mix(1.,v,a)*exp(-max(p.y,0.)*uShaft.z);}c+=uSunC*uShaft.x*s/7.*M*(.12+1.6*pow(mu,6.)+2.2*pow(mu,30.));}
 o=vec4(c,lz);}
