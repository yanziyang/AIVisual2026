// The shape of the gorge. x right, y up, z towards the viewer; the falls drop at the origin, metres everywhere.
// The wall is one sheet: a = metres along a horseshoe, second coordinate = up the wall and then away over the plateau.
const float GR=34.,GQ=GR*PI*.5,LIP=40.;
void plan(float a,out vec2 c,out vec2 n){float s=a<0.?-1.:1.,b=abs(a);if(b<GQ){float t=b/GR;c=vec2(s*GR*sin(t),GR-GR*cos(t));n=vec2(s*sin(t),-cos(t));}else{c=vec2(s*(GR-.10*(b-GQ)),GR+b-GQ);n=vec2(s,0.);}}
// broken rock: courses of blocks, each pushed in or out and tilted, with cracks between
float blocks(vec2 p,float z,float seed){
 p+=z*.35*(vec2(vn2(p/z*.9+seed),vn2(p/z*.9+seed+40.))-.5);
 float y=p.y/z+.5*vn2(vec2(p.x/z*.14,seed))+seed,L=floor(y),w=mix(1.1,2.6,h2(vec2(L,seed+3.))),x=p.x/(z*w)+h2(vec2(L,seed))*19.,C=floor(x);
 vec2 f=vec2(fract(x),fract(y));vec2 r=h22(vec2(C*7.+seed,L));float off=h2(vec2(C,L*3.+seed)),e=min(min(f.x,1.-f.x)*w,min(f.y,1.-f.y));
 return off-.5+(r.x-.5)*(f.x-.5)*.9+(r.y-.7)*(f.y-.5)*.8-.30*smoothstep(.10,0.,e);}
// fractured faces: irregular plates, each pushed in or out and tilted its own way
float plates(vec2 p,float z,float seed){p=p/z+.45*(vec2(vn2(p/z*1.3+seed),vn2(p/z*1.3+seed+40.))-.5)+.12*(vec2(vn2(p/z*4.+seed),vn2(p/z*4.+seed+20.))-.5);p.y*=1.25;p.x+=p.y*.22;vec2 i=floor(p),f=fract(p);float a=9.,b=9.;vec2 c,r0;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),r=g+h22(i+g+seed*13.)-f;float d=max(abs(r.x),abs(r.y))*.55+length(r)*.45;if(d<a){b=a;a=d;c=i+g;r0=r;}else b=min(b,d);}vec2 t=h22(c+seed*7.+3.);return h2(c+seed*5.)-.5-(t.x-.5)*r0.x*1.3-(t.y-.30)*r0.y*1.2-.34*smoothstep(.10,0.,b-a);}
float relief(vec2 p){return 2.5*blocks(p,8.5,1.)+2.0*plates(p,4.6,2.)+.85*plates(p,1.7,3.)+.30*plates(p,.62,4.)+1.0*(fbm2(p*.42,6)-.5);}
float rimAt(float a){float b=abs(a);return LIP-.75+1.95*smoothstep(8.6,11.5,b)-14.*smoothstep(46.,120.,b)+(4.5*(vn2(vec2(a*.06,3.))-.35)+1.5*(vn2(vec2(a*.21,8.))-.5))*smoothstep(8.,20.,b);}
float riverX(float z){return 5.*sin(z*.045)*smoothstep(-6.,-30.,z);}
vec3 wallAt(float a,float v){
 vec2 c,n;plan(a,c,n);float b=abs(a),rim=rimAt(a),river=smoothstep(11.5,8.,b);
 if(v<.72){
  float y=mix(-3.,rim,v/.72),w=y/rim;
  float r=5.5*w*(1.-river)+2.5*pow(smoothstep(rim-5.,rim+.5,y),2.)*(1.-river);
  r+=river*(2.2*smoothstep(LIP-.6,LIP-5.,y)-.9*smoothstep(LIP-1.6,LIP-.4,y));
  float cave=smoothstep(12.,8.5,b+1.5*(vn2(vec2(a*.4,y*.4))-.5));r+=cave*9.*smoothstep(12.5,7.,y+2.*(vn2(vec2(a*.3,7.))-.5));
  float big=2.6*(vn2(vec2(a*.055,y*.05))-.5)*2.;vec2 p=vec2(a,y);
  float k=mix(1.,.62,river)*(1.-.75*river*smoothstep(LIP-2.5,LIP-.5,y));
  float d=big*(1.-river)+k*relief(p);
  r-=d;return vec3(c.x+n.x*r,y+.35*(vn2(p*.8)-.5)*(1.-river),c.y+n.y*r);
 }
 float q=(v-.72)/.28,r0=8.*(1.-river)-.9*river,r=r0+q*q*66.;
 vec2 g=c+n*r;float x=abs(g.x-riverX(g.y)),hw=7.6+1.6*(vn2(vec2(g.y*.11,2.))-.5);float up=min(r,60.);
 float bank=smoothstep(hw-1.2,hw+3.5,x);if(g.y>-1.&&b<14.)bank=max(bank,smoothstep(8.,11.5,b));
 float hill=.16*up+5.*(fbm2(g*.05+3.,4)-.45)*smoothstep(0.,14.,up)+.8*(fbm2(g*.35,4)-.5);
 float bed=LIP-.75+.5*(fbm2(g*.5,4)-.5)+.0*up,y=mix(bed,rim+hill,bank);
 // meet the wall exactly along the rim
 float m=smoothstep(0.,.10,q);vec3 P=vec3(g.x,y,g.y);
 if(m<1.){float d=mix(1.,.62,river)*(1.-.75*river)*relief(vec2(a,rim))+2.6*(vn2(vec2(a*.055,rim*.05))-.5)*2.*(1.-river);vec2 e=c+n*(r0-d);P=mix(vec3(e.x,rim+.35*(vn2(vec2(a,rim)*.8)-.5)*(1.-river),e.y),P,m);if(b<8.)P.y=min(P.y,LIP-.6);}
 return P;}
// the floor: pool, stream, banks
float streamX(float z){return 7.*sin((z-30.)*.05)*smoothstep(28.,48.,z);}
float shore(vec2 g){float d=(length((g-vec2(0.,17.))/vec2(18.,16.5))-1.)*16.;d+=2.4*(fbm2(g*.22+5.,3)-.5)*2.;float s=abs(g.x-streamX(g.y))-(4.6+1.8*(vn2(vec2(g.y*.09,4.))-.5));s=mix(20.,s,smoothstep(24.,31.,g.y));float k=3.;float h=sat(.5+.5*(s-d)/k);return mix(s,d,h)-k*h*(1.-h);}
float floorAt(vec2 g){float s=shore(g),b=smoothstep(9.,33.,abs(g.x));float y=s<0.?-3.6*(1.-exp(s*.30)):s*.13*(1.+b)+3.5*b*smoothstep(0.,9.,s);y+=.5*(fbm2(g*.45,5)-.5)*(1.+smoothstep(0.,5.,s))+.16*(fbm2(g*2.1,4)-.5);if(g.y<2.)y=mix(y,.5+1.1*(fbm2(g*.5,4)-.3)-.10*g.y,smoothstep(2.,-2.,g.y));return y;}
vec3 sheet(int kind,vec2 q){if(kind==0)return wallAt(mix(-150.,150.,q.x),q.y);vec2 g=vec2(mix(-46.,46.,q.x),mix(-14.,154.,q.y));return vec3(g.x,floorAt(g),g.y);}
