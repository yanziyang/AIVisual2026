// sky panorama, marched once per look. LOOK 0: storm over the lower city at night. LOOK 1: sunset above the clouds.
in vec2 uv;out vec4 o;uniform sampler3D uVol;uniform vec3 uSun;
float cl(vec3 p,float cov,float lo,float hi){float h=(p.y-lo)/(hi-lo);if(h<0.||h>1.)return 0.;float b=texture(uVol,p*vec3(1.,1.6,1.)/7000.).r*.65+texture(uVol,p/2300.+.3).r*.35;float d=sat((b-(1.-cov))*3.)*smoothstep(0.,.15,h)*smoothstep(1.,.45,h);if(d>0.)d-=(1.-texture(uVol,p/700.).g)*.32*(1.-d);return max(d,0.);}
void main(){float th=(uv.y)*PI,ph=(uv.x-.5)*2.*PI;vec3 d=vec3(cos(ph)*sin(th),cos(th),sin(ph)*sin(th));float y=max(d.y,0.),mu=dot(d,uSun);vec3 c;
#if LOOK==0
c=mix(vec3(.050,.066,.080),vec3(.018,.026,.036),pow(y,.5));c+=vec3(.10,.055,.028)*exp(-y*9.);
float lo=700.,hi=2100.,cov=.62;vec3 amb=vec3(.030,.042,.054),key=vec3(.25,.31,.36);
#else
float g=pow(sat(mu*.5+.5),6.);c=mix(vec3(.62,.36,.26),vec3(.035,.12,.34),pow(y,.36));c=mix(c,vec3(1.45,.62,.24),g*exp(-y*3.2)*.95);c+=vec3(1.5,.95,.5)*pow(sat(mu),60.)*.9+vec3(1.,.55,.3)*pow(sat(mu),9.)*.35;c+=vec3(60.,42.,24.)*smoothstep(.99965,.99985,mu);
float lo=2600.,hi=5200.,cov=mix(.30,.46,smoothstep(.30,.03,y));vec3 amb=vec3(.10,.15,.30),key=vec3(2.6,1.22,.60);
#endif
if(d.y>.012){float T=1.;vec3 S=vec3(0);float t0=lo/d.y,t1=min(hi/d.y,t0+26000.),dt=(t1-t0)/110.;for(int i=0;i<110;i++){vec3 p=d*(t0+(float(i)+h12(gl_FragCoord.xy))*dt);float q=cl(p,cov,lo,hi);if(q>.004){float od=0.;for(int k=1;k<=5;k++)od+=cl(p+uSun*float(k*k)*28.,cov,lo,hi)*float(2*k-1)*28.;float s=exp(-od*.0032)+.35*exp(-od*.0009);float ph2=mix(.35,1.6,pow(sat(mu*.5+.5),5.))+3.*pow(sat(mu),40.);
#if LOOK==0
s=exp(-od*.0011)*.8+.12;ph2=.42+.9*smoothstep(.55,1.,texture(uVol,p/15000.).b*1.5);
#endif
float h=(p.y-lo)/(hi-lo);vec3 L=key*s*ph2+amb*(.55+.75*h);float a=1.-exp(-q*dt*.0042);S+=T*a*L;T*=1.-a;if(T<.01)break;}}
float far=exp(-t0/26000.);S=mix(c*(1.-T),S,far);c=c*T+S;}
#if LOOK==0
if(d.y<.05)c=mix(c,vec3(.050,.058,.064),smoothstep(.05,-.02,d.y));
#else
if(d.y<0.)c=mix(c,vec3(.20,.22,.34)*mix(.6,1.5,g)+vec3(.45,.22,.08)*g,smoothstep(0.,-.05,d.y));
#endif
o=vec4(max(c,0.),1.);}
