// Puts the sky behind the picture and the air in front of it: haze, drifting mist close to the ground, and beams between the stalks
in vec2 uv;out vec4 o;uniform sampler2D tL,tZ,tSV;uniform mat3 uRay,uSV;uniform vec2 uNF;uniform vec4 uHaze,uShaft,uMist,uMist2;uniform vec3 uHor,uGlow;uniform vec4 uDisc;uniform vec4 uBow;
void main(){float z=texelFetch(tZ,ivec2(gl_FragCoord.xy*MZ),0).r;vec3 r=uRay*vec3(uv*2.-1.,1.),d=normalize(r);float len=length(r);bool sky=z>=1.;float lz=sky?uNF.y:2.*uNF.x*uNF.y/(uNF.y+uNF.x-(z*2.-1.)*(uNF.y-uNF.x));vec3 c;
 if(sky){vec3 q=uSV*d;vec2 s=q.xy/q.z*.5+.5;c=q.z>0.&&MIR<.5?texture(tSV,s).rgb:skyTex(d,0.);float m=dot(d,uDisc.xyz);c+=uSunC*uDisc.w*(smoothstep(.99990,.99996,m)*9.+.9*pow(max(m,0.),1500.));}
 else c=texelFetch(tL,ivec2(gl_FragCoord.xy*MZ),0).rgb;
 float D=lz*len,mu=max(dot(d,uSun),0.);vec3 fogC=uHor*.80+uGlow*(.22*pow(mu,4.)+.45*pow(mu,20.));
 if(uHaze.w>0.){float dy=d.y*D,H=uHaze.z,k=abs(dy)<.01?1.:(1.-exp(-clamp(dy/H,-30.,30.)))/(dy/H),od=uHaze.x*exp(-(uCam.y-uHaze.y)/H)*k*D+uHaze.w*D;if(sky)od=min(od,uHaze.x*H*9.)*smoothstep(.25,0.,d.y);float T=exp(-od);c=mix(fogC,c,T);}
 if(uBow.w>0.&&(D>25.||sky)){float a=degrees(acos(clamp(dot(d,-uSun),-1.,1.))),x=(a-40.4)/2.1,y=(a-50.5)/3.2;vec3 w=exp(-pow((vec3(x)-vec3(.92,.5,.08))/.30,vec3(2.)))+.30*exp(-pow((vec3(y)-vec3(.08,.5,.92))/.30,vec3(2.)));c+=uSunC*uBow.w*(w+.10*smoothstep(41.,34.,a))*smoothstep(-.02,.05,d.y+.02)*mix(.35,1.,smoothstep(20.,300.,D));}
 // mist: density, base height, thickness, reach | noise scale, contrast, drift, tint of the sun
 if(uMist.x>0.){float M=min(D,uMist.w),j=fract(ign(gl_FragCoord.xy)+uSeed*.618),T=1.;vec3 L=vec3(0.);for(int i=0;i<10;i++){float a=(float(i)+j)/10.,b=a*a*M;vec3 p=uCam+d*b;float ds=2.*a*M/10.,h=(p.y-uMist.y)/uMist.z;float n=texture(tN,p*uMist2.x+vec3(uTime*uMist2.z,0.,uTime*uMist2.z*.6)).r;float r=uMist.x*exp(-max(h,0.)*max(h,0.)*1.2)*max(0.,mix(1.,(n-.40)*4.,uMist2.y));float e=exp(-r*ds);float q=1.;if(b<uFarS.x*1.6)q=sunVis0(p,vec3(0.));L+=T*(1.-e)*(fogC*.75+uSunC*q*uMist2.w*(.10+.55*pow(mu,5.)+1.1*pow(mu,28.)));T*=e;}c=c*T+L;}
 if(uShaft.x>0.){float M=min(D,uShaft.y),s=0.,j=fract(ign(gl_FragCoord.xy+17.)+uSeed*.618);for(int i=0;i<8;i++){vec3 p=uCam+d*M*(float(i)+j)/8.;s+=sunVis0(p,vec3(0.))*exp(-max(p.y-uCam.y,0.)*uShaft.z);}c+=uSunC*uShaft.x*s/8.*M*(.12+1.6*pow(mu,6.)+2.2*pow(mu,30.));}
 o=vec4(c,lz);}
