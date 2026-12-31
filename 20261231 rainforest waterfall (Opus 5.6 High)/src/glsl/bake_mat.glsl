// Tiling ground materials, height in alpha. Layers: 0 rock, 1 moss, 2 leaf litter and soil, 3 bark
in vec2 uv;layout(location=0) out vec4 o;uniform int uLayer;
vec2 w2(vec2 p,float n){return mod(p,n);}
float vq(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(w2(i,n)+n),h2(w2(i+vec2(1,0),n)+n),f.x),mix(h2(w2(i+vec2(0,1),n)+n),h2(w2(i+vec2(1,1),n)+n),f.x),f.y);}
float fq(vec2 p,float n,int oc){float s=0.,a=.5,t=0.;for(int i=0;i<oc;i++){s+=a*vq(p*n+float(i)*3.7*0.,n);t+=a;a*=.52;n*=2.;}return s/t;}
vec3 cell(vec2 p,float n){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;float id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),q=w2(i+g,n);vec2 r=g+h22(q+n*2.)-f;float d=dot(r,r);if(d<a){b=a;a=d;id=h2(q+91.);}else b=min(b,d);}return vec3(sqrt(a),sqrt(b),id);}
void main(){vec2 p=uv;vec3 c;float h;
 if(uLayer==0){vec2 q=p+.03*vec2(fq(p,6.,4),fq(p+.5,6.,4));float a=fq(q,4.,8),r=1.-abs(2.*fq(q+.21,7.,6)-1.);vec3 k=cell(q*9.,9.);float crack=smoothstep(.0,.09,k.y-k.x);h=.45*a+.28*r*r+.17*k.z+.10*fq(p,48.,4);h*=mix(.62,1.,crack);
  c=mix(vec3(.105,.10,.093),vec3(.27,.25,.22),smoothstep(.3,.8,a+.25*(k.z-.5)));c=mix(c,vec3(.20,.145,.10),.5*smoothstep(.5,.75,fq(p+.3,5.,5)));c*=mix(.55,1.,crack)*(.75+.5*fq(p,64.,3));c=mix(c,vec3(.36,.37,.33),smoothstep(.70,.78,fq(p+.7,11.,5))*.6);}
 else if(uLayer==1){vec3 k=cell(p*26.,26.),j=cell(p*71.,71.);float t=1.-k.x,s=1.-j.x;h=.42*t+.33*s*sat(t*1.2)+.25*fq(p,9.,5);c=mix(vec3(.018,.045,.008),vec3(.13,.24,.025),smoothstep(.35,.95,h+.12*(k.z-.5)));c=mix(c,vec3(.22,.27,.04),.45*smoothstep(.55,.8,fq(p+.4,5.,4)));}
 else if(uLayer==2){h=.35*fq(p,8.,6);c=mix(vec3(.045,.030,.018),vec3(.10,.07,.042),fq(p,20.,5));
  for(int L=0;L<5;L++){float n=7.+float(L)*2.;vec2 g=p*n,i0=floor(g);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 i=i0+vec2(x,y),q=w2(i,n)+float(L)*31.;vec2 r=h22(q),d=g-i-r;float a=h2(q+5.)*6.283,s=mix(.55,.95,h2(q+8.));d=mat2(cos(a),-sin(a),sin(a),cos(a))*d/s;float w=.30*(1.-d.y*d.y*1.6);float e=abs(d.x)-w*step(abs(d.y),.79);if(e<0.&&abs(d.y)<.79){float v=h2(q+13.);float z=.45+.1*float(L)+.12*(-e/w)+.06*d.y;vec3 lc=mix(vec3(.085,.056,.030),vec3(.15,.11,.058),v);if(v>.86)lc=vec3(.10,.13,.03);if(v<.10)lc=vec3(.17,.075,.03);lc*=.7+.5*smoothstep(.0,.05,abs(d.x))+.15*sin(d.y*40.+abs(d.x)*30.);if(z>h){h=z;c=lc*(.6+.4*smoothstep(0.,.09,-e));}}}}}
 else {vec2 q=vec2(p.x+.02*fq(p,8.,4),p.y);float r=1.-abs(2.*fq(vec2(q.x,q.y*.25)*vec2(1.,1.),12.,6)-1.);vec3 k=cell(q*vec2(16.,4.),0.+16.);float cr=smoothstep(0.,.16,k.y-k.x);h=.5*cr*(.6+.4*k.z)+.3*r+.2*fq(p,32.,4);c=mix(vec3(.05,.036,.026),vec3(.21,.165,.125),h);c=mix(c,vec3(.26,.27,.22),.7*smoothstep(.62,.72,fq(p+.2,6.,5)));}
 o=vec4(sqrt(c),h);}
