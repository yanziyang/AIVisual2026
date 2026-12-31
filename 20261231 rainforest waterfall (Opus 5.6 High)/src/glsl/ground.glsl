// Rock, moss and soil, mapped from three sides
uniform sampler2DArray tMatA,tMatB;uniform vec3 uCam;
void tri(vec3 p,vec3 n,float l,float s,out vec4 a,out vec3 m){vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;vec2 x=p.zy*s,y=p.xz*s,z=p.xy*s;a=vec4(0.);m=vec3(0.);
 if(w.x>.02){a+=w.x*texture(tMatA,vec3(x,l));vec3 q=texture(tMatB,vec3(x,l)).xyz;q.xy=q.xy*2.-1.;m+=w.x*vec3(0.,q.y,q.x);}
 if(w.y>.02){a+=w.y*texture(tMatA,vec3(y,l));vec3 q=texture(tMatB,vec3(y,l)).xyz;q.xy=q.xy*2.-1.;m+=w.y*vec3(q.x,0.,q.y);}
 if(w.z>.02){a+=w.z*texture(tMatA,vec3(z,l));vec3 q=texture(tMatB,vec3(z,l)).xyz;q.xy=q.xy*2.-1.;m+=w.z*vec3(q.x,q.y,0.);}
 a.rgb*=a.rgb;}
float wetness(vec3 p){float f=exp(-length(vec2(max(abs(p.x)-8.5,0.),max(p.z-14.,0.)))/7.);float line=smoothstep(.55,.05,p.y+.3*(vn3(p*1.7)-.5))*step(p.y,3.);return sat(max(f*1.25,line)+.25*smoothstep(.55,.8,vn3(p*vec3(.7,.05,.7))));}
void stone(vec3 p,vec3 n,float wet0,float seed,out vec3 alb,out vec3 N,out float rough,out float wet){
 vec4 a,b;vec3 m,k;tri(p+seed*7.,n,0.,.30,a,m);tri(p+seed*3.,n,0.,1.7,b,k);float d=distance(p,uCam);
 float h=a.a*.75+b.a*.25;alb=a.rgb*mix(1.,b.a*1.9,.55)*mix(vec3(.62,.66,.70),vec3(.95,.82,.68),smoothstep(.35,.7,vn3(p*.13+seed)));N=normalize(n+m*.95+k*.55);rough=.82;
 wet=max(wet0,wetness(p));
 vec4 g;vec3 q;tri(p,n,1.,.85,g,q);float cover=smoothstep(-.05,.62,N.y*.55+n.y*.45+.75*(vn3(p*.55+seed)-.5)+.45*(vn3(p*2.3)-.5)-.10)+.45*smoothstep(.45,.75,vn3(p*vec3(.8,.22,.8)+9.))*wet;
 float fall=smoothstep(9.2,7.,abs(p.x))*smoothstep(12.,6.,p.z)*step(-14.,p.z);cover*=1.-.55*fall*smoothstep(3.,14.,p.y);cover*=smoothstep(-.05,.35,p.y);float M=smoothstep(.35,.62,sat(cover)+.45*(g.a-h));
 vec4 g2;vec3 q2;tri(p.zxy+11.,n.zxy,1.,.31,g2,q2);vec3 mc=mix(g.rgb,g2.rgb,.45)*(.55+.9*vn3(p*1.3+4.))*mix(vec3(.85,1.,.8),vec3(1.35,1.15,.7),vn3(p*.35));alb=mix(alb,mc*1.05,M);N=normalize(mix(N,n+q*1.35,M));rough=mix(rough,.95,M);
 alb=mix(alb,alb*vec3(.35,.55,.30)+vec3(.006,.012,.003),.55*smoothstep(.45,.72,vn3(p*vec3(.9,.10,.9)+3.))*(1.-M));
 float film=wet*(1.-.75*M);alb*=mix(1.,.42,film);rough=mix(rough,.14+.22*h,film);N=normalize(mix(N,n+m*.5,film*.45));}
