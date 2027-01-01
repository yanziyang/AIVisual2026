// Sky colour with clouds marched through a slab of tiling 3D noise
uniform vec3 uZen,uHor,uGlow;uniform vec4 uCloud;uniform float uStar;
vec3 skyBase(vec3 d){float y=max(d.y,0.),m=max(dot(d,uSun),0.);vec3 c=mix(uHor,uZen,1.-exp(-y*4.2));c+=uGlow*(.16*pow(m,4.)+.42*pow(m,24.)+1.1*pow(m,220.))*smoothstep(-.12,.05,d.y);return c;}
float dens(vec3 p,float f){vec3 q=p*.000135+vec3(uCloud.z,0.,uCloud.z*.4);float h=clamp((p.y-1200.)/1500.,0.,1.),b=textureLod(tN,q,0.).r*.62+textureLod(tN,q*2.3+.2,0.).g*.48,e=1.-uCloud.x;b=smoothstep(e,e+.24,b*smoothstep(0.,.14,h)*(1.-.55*h)*1.18);if(b<=0.||f<.5)return b;float k=textureLod(tN,q*8.7,0.).g*.65+textureLod(tN,q*21.,0.).g*.35;return clamp(b-(1.-b)*k*.95,0.,1.);}
vec4 clouds(vec3 d,int n,float j){if(d.y<.012||uCloud.x<=0.)return vec4(0.);float a=1200./(d.y+.015),b=2700./(d.y+.015),T=1.,st=(b-a)/float(n);vec3 L=vec3(0.);float mu=dot(d,uSun),ph=.55+1.5*pow(max(mu,0.),5.)+3.*pow(max(mu,0.),40.);vec3 amb=mix(uHor,uZen,.45)*.72;
 for(int i=0;i<n;i++){vec3 p=d*(a+(float(i)+j)*st);float r=dens(p,1.);if(r>.004){float s=0.;for(int k=1;k<4;k++)s+=dens(p+uSun*float(k*k)*75.,k<2?1.:0.)*float(k);float h=clamp((p.y-1200.)/1500.,0.,1.);vec3 c=uSunC*(exp(-s*.95)*ph*.30+.045)*(1.-.45*exp(-r*7.))+amb*(.42+.75*h);c*=1.-uCloud.w*(.80-.3*h);float e=exp(-r*st*.0042*uCloud.y);L+=c*T*(1.-e);T*=e;if(T<.015)break;}}
 float f=exp(-a*.000045);return vec4(mix(skyBase(d)*(1.-T),L,f),(1.-T));}
vec3 skyAll(vec3 d,int n,float j){vec3 c=skyBase(d);if(uStar>0.&&d.y>0.){vec3 moon=normalize(vec3(1.,.304,-.35));
float dist=length(d-moon);
vec3 lunar=vec3(.62,.82,1.);
c+=lunar*uStar*(.28*exp(-dist*10.)+.6*exp(-dist*33.));
if(dist<.033){
 vec3 normal=normalize((d-moon)/.033-moon*sqrt(max(0.,1.-dist*dist/.001089)));
 float light=max(0.,dot(normal,normalize(vec3(-.35,.45,.86))));
 float maria=textureLod(tN,d*23.,0.).r;
 c+=lunar*uStar*(.06+light*4.)*(.6+.6*maria)*smoothstep(.033,.032,dist);
}
vec3 q=d*170.,i=floor(q);float s=h3(i);c+=uStar*smoothstep(.9965,1.,s)*smoothstep(.5,.0,length(fract(q)-.5))*vec3(1.,1.05,1.2)*3.;}vec4 k=clouds(d,n,j);c=c*(1.-k.a)+k.rgb;return mix(c,mix(uHor*.55,uGnd,.6),smoothstep(0.,-.06,d.y));}

