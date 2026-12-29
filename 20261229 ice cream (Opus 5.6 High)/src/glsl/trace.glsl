// One light path per pixel per pass.
uniform vec3 uP,uR,uU,uF;uniform float uFl,uFocus,uAp;uniform vec2 uRes;uniform int uSeed;
layout(location=0)out vec4 oC;layout(location=1)out vec4 oN;layout(location=2)out vec4 oA;
uint st;vec2 px;int dim=0;
// low-discrepancy pairs, shifted per pixel
vec2 rnd2(){vec3 h=hash3(ivec3(ivec2(px),uSeed*64+dim));dim++;return fract(h.xy+float(uN)*vec2(.7548776662466927,.5698402909980532));}
vec3 frameZ(vec3 n,vec3 v){float s=n.z<0.?-1.:1.,a=-1./(s+n.z),b=n.x*n.y*a;return v.x*vec3(1.+s*n.x*n.x*a,s*b,-s*n.x)+v.y*vec3(b,s+n.y*n.y*a,-n.y)+v.z*n;}
vec3 cosDir(vec3 n,vec2 u){float r=sqrt(u.x),f=6.2831853*u.y;return frameZ(n,vec3(r*cos(f),r*sin(f),sqrt(max(1.-u.x,0.))));}
vec3 ggxH(vec3 n,float a,vec2 u){float c=sqrt((1.-u.x)/(1.+(a*a-1.)*u.x)),s=sqrt(max(1.-c*c,0.)),f=6.2831853*u.y;return frameZ(n,vec3(s*cos(f),s*sin(f),c));}
float D(float c,float a){float k=c*c*(a*a-1.)+1.;return a*a/(3.14159*k*k);}
vec3 key(vec3 p,vec2 u,out vec3 l,out float r){vec3 q=KEY+KU*KH.x*(u.x*2.-1.)+KV*KH.y*(u.y*2.-1.);l=q-p;r=length(l);l/=r;return KE*max(dot(-l,KN),0.)*4.*KH.x*KH.y/(r*r);}
// lamps still to be tested for shadow, so that there is only one place that does it
vec3 QP[5],QL[5],QC[5];int qn;void ask(vec3 p,vec3 l,vec3 c){if(qn<4){QP[qn]=p;QL[qn]=l;QC[qn]=c;qn++;}}
// all noise of a surface is collected first and worked out in one loop
vec3 NQ[19];float NV[19];void nf(int i,vec3 q){NQ[i]=q;NQ[i+1]=q*2.03+7.1;NQ[i+2]=q*4.1+3.3;}float fv(int i){return NV[i]*.55+NV[i+1]*.28+NV[i+2]*.17;}
void main(){
  px=gl_FragCoord.xy;vec2 j=rnd2(),lens=rnd2();vec2 f=(px+j-.5*uRes)*(1920./uRes.x);
  vec3 dir=uF*uFl+uR*f.x+uU*f.y;vec3 fp=uP+dir*(uFocus/uFl);float lr=sqrt(lens.x)*uAp,la=6.2831853*lens.y;
  vec3 o=uP+(uR*cos(la)+uU*sin(la))*lr,d=normalize(fp-o),T=vec3(1),C=vec3(0);oN=vec4(0,0,0,0);oA=vec4(0,0,0,0);bool lamp=true;float rough=0.;
  // each round shades the point found by the round before, then follows its shadow rays and the next bounce in one shared loop
  float t=-1.;for(int b=ZERO-1;b<6;b++){qn=0;bool stop=false,mirror=false;if(b>=0){
    if(t<0.){vec3 s=sky(o,d,lamp,rough,b==0);C+=T*s;if(b==0){oN=vec4(-d,900.);oA=vec4(s,0);}break;}
    vec3 p=o+d*t,v=-d;int m=which(p);vec3 n=vec3(0);vec3 alb=vec3(.8);float F0=.04;vec2 u=rnd2(),w=rnd2(),q=rnd2();
    if(m==CREAM||m==CHOC){bool inside=p.x>uB0.x+2.&&food(p).y<.4||m==CREAM;if(inside)n=foodN(p,m==CREAM?.5:1.05,m==CREAM?0:1);}
    if(n==vec3(0))n=grad(p,m==CHOC?.3:.25);vec3 n0=n;
    if(dot(n,v)<0.)n=normalize(n+v*(.02-dot(n,v)));
    float nv=max(dot(n,v),.02),fr=F0+(1.-F0)*pow(1.-nv,5.);vec3 pd=p,nd=n;
    bool in_=p.y<-1.5&&rr(p.xz,vec2(168.,70.5)+p.y*.035,28.)<.0;int nn=0;
    if(m==CREAM){NQ[0]=p*2.6;NQ[1]=p*2.6+9.;NQ[2]=p*2.6+17.;nn=3;}
    else if(m==CHOC||m==STREAM){NQ[0]=p*.15;NQ[1]=p*vec3(1.1,.15,1.1);NQ[2]=NQ[1]+5.;NQ[3]=p*1.3;NQ[4]=p*1.3+4.;NQ[5]=p*1.3+8.;nn=6;}
    else if(m==STEEL||m==TUB){vec3 q9=p*vec3(.9,.06,.9)*1.7;NQ[0]=p*(in_?vec3(.03,.55,.03):vec3(.02,.4,.5))*2.4;NQ[1]=q9;NQ[2]=p*.7+3.;NQ[3]=q9+9.;NQ[4]=p*.05;NQ[5]=p*.05+7.;NQ[6]=p*vec3(.5,.9,.16)+11.;nf(7,p*.09+40.);nf(10,p*vec3(.018,.012,.018)+12.);nf(13,vec3(p.x*.022,p.y*.045,p.z*.03)+2.);nf(16,vec3(p.x*.20+p.y*.1,p.y*.05,p.z*.2));nn=in_?19:10;}
    for(int i=ZERO;i<nn;i++)NV[i]=vnoise(NQ[i]);
    if(m==CREAM){
      alb=vec3(.94,.89,.79);{vec3 c1=(p-vec3(66.,-33.,17.))/vec3(11.,8.,9.),c2=(p-vec3(-14.,-22.5,11.5))/8.;alb=mix(alb,vec3(.88,.70,.42),max(smoothstep(1.7,.0,dot(c1,c1)),smoothstep(1.,.3,dot(c2,c2)))*.6);}n=normalize(n+.035*vec3(NV[0],NV[1],NV[2]));
      if(b==0){oN=vec4(n,t);oA=vec4(alb,1);}
      vec3 lk;float r;vec2 ul=rnd2();vec3 E=key(p,ul,lk,r);                                       // damp sheen of the key lamp
      if(b<2){vec3 h=normalize(lk+v);float nl=dot(n,lk);if(nl>0.){vec3 sp=vec3(D(max(dot(n,h),0.),.16)*(.04+.96*pow(1.-max(dot(h,v),0.),5.))/(4.*max(nl,nv)));if(sp.x>.004)ask(p+n*.12,lk,T*min(sp*E*nl,vec3(1.2)));}}
      // light sinks in and comes out a little way off: walk sideways, drop back onto the surface
      float rd=-log(1.-q.x*.985)*.85,ph=6.2831853*q.y;vec3 z=p+frameZ(n,vec3(cos(ph),sin(ph),0.))*rd;vec2 fz=food(z);
      if(b<3){for(int i=ZERO;i<3;i++){vec3 g=foodN(z,.7,0);z-=g*clamp(fz.x,-1.5,1.5);nd=g;fz=food(z);}
        if(abs(fz.x)<.25){pd=z;vec3 dc=vec3(1.25,.82,.5),pr=exp(-rd/dc)/dc;pr/=exp(-rd/.85)/.85;alb*=mix(vec3(1),min(pr,vec3(2.2)),.75);alb*=mix(vec3(.42,.20,.09),vec3(1),smoothstep(-.6,.9,fz.y));if(dot(nd,v)<-.6)nd=n;}else{nd=n;}}
      lamp=false;rough=1.;
    }else if(m==CHOC||m==STREAM){
      bool air=m==STREAM;float R=air?(ladle(p),gR):0.;vec3 lv=(p-uL.xyz)/uL.w;float og=air&&uT<2.7&&uL.y<600.&&uL.w>5.&&dot(lv,lv)<1.6?smoothstep(.0,.5,dot(lv,uU)*.75-dot(lv,uR)*.8+.12*NV[0])*(1.-.85*smoothstep(1.9,2.35,uT)):0.;bool orange=og>.02;
      if(air)n=normalize(n+.04*vec3(NV[1],0.,NV[2]));
      n=normalize(n+.003*vec3(NV[3],NV[4],NV[5]));nv=max(dot(n,v),.02);fr=.045+.955*pow(1.-nv,5.);
      vec3 body=vec3(.056,.0245,.0085);float th=air?2.*R*nv:max(food(p).x,.05);if(!air&&p.x<-155.)th=2.5;
      vec3 Tr=air?exp(-vec3(.19,.42,1.25)*th):exp(-vec3(.72,1.32,3.3)*(1.8*th+.5*th*th));body=mix(body,vec3(.80,.25,.10),og);
      alb=air?body:mix(body,vec3(.93,.88,.78),Tr);if(b==0){oN=vec4(n,t);oA=vec4(max(alb,air?Tr*.6:vec3(0)),2);}
      if(b==0&&!orange)for(int i=ZERO;i<3;i++){float nl=dot(n,SPOT[i]);if(nl>0.){vec3 h=normalize(SPOT[i]+v);float g=D(max(dot(n,h),0.),.05)*(.045+.955*pow(1.-max(dot(h,v),0.),5.))/(4.*max(nl,nv));if(g>.01)ask(p+n*.12,SPOT[i],T*min(g*nl*(air?.6:2.),9.));}}
      float ps=b==0?.5:clamp(fr*2.,.08,.6);if(w.x<ps){mirror=true;T*=fr/ps;vec3 h=ggxH(n,orange?.10:.055,u);d=reflect(d,h);if(dot(d,n)<0.)d=reflect(d,n);o=p+n*.09;lamp=true;rough=.06;if(b>2)lamp=false;}else{
      T*=(1.-fr)/(1.-ps);if(air&&!orange){float pt=max(Tr.x,.0)*.85;if(w.y<pt){mirror=true;T*=Tr/pt;o=p+d*(2.*R*nv+.3)+d*.1;d=normalize(d+(hash3(ivec3(px,uN+77*b))-.5)*1.1);lamp=false;rough=1.;if(max(T.x,max(T.y,T.z))<.01)stop=true;}else T/=1.-pt;}
      lamp=false;rough=1.;}
    }else if(m==STEEL||m==TUB){
      float smear=0.;
      if(m==STEEL&&in_){float a=p.x-p.z*.6;smear=ss(.10,.55,fv(13)+.28*fv(16))*ss(-10.,80.,p.x)*ss(-95.,-20.,p.y);}
      float gr=NV[0]*.5+NV[1]*.5;
      n=normalize(n+vec3(gr,NV[2]*.5,NV[3])*.03+.05*vec3(NV[4],0.,NV[5]));nv=max(dot(n,v),.02);
      float dirt=fv(7),a=in_?.24:.27+.10*dirt;vec3 F=vec3(.53,.54,.55)*(.92+.14*dirt);if(in_)F*=.40+.85*ss(-.35,.45,fv(10));if(m==TUB)a=.22;
      bool out_=!in_&&p.y<-4.;if(out_){n=normalize(mix(n,n0,.8));nv=max(dot(n,v),.02);a=.46;F=vec3(.50,.51,.52);}                       // the brushed outside wall
      float scr=out_?0.:ss(.80,.9,NV[6])*.25;a+=scr*.2;
      if(b==0){oN=vec4(n,t);oA=vec4(mix(F,vec3(.7),smear*.6),3);}
      if(w.x<smear*.8){alb=vec3(.80,.77,.70);lamp=false;rough=1.;}
      else{mirror=true;vec3 h=ggxH(n,a*a+.012,u);d=reflect(d,h);if(dot(d,n)<=0.)d=reflect(d,n);d=normalize(d);T*=F+(1.-F)*pow(1.-nv,5.)*.6;o=p+n*.12;lamp=b<2;rough=a;if(b>=4)stop=true;}
    }else{alb=vec3(.80,.79,.75);if(b==0){oN=vec4(n,t);oA=vec4(alb,4);}lamp=false;rough=1.;if(w.x<fr){mirror=true;d=reflect(d,ggxH(n,.2,u));if(dot(d,n)<0.)d=reflect(d,n);o=p+n*.12;}}
    // diffuse: the key lamp directly, everything else by bouncing
    if(!mirror){T*=alb;vec2 ul=rnd2();vec3 l;float r;vec3 E=key(pd,ul,l,r);float nl=dot(nd,l);
    vec3 soak=m==CREAM&&b<2?T*vec3(.085,.070,.046):vec3(0);C+=soak;if(nl>0.)ask(pd+nd*.14,l,T*E*nl*.31831-soak*.75);   // soak: lamp light that comes through the ice cream, mostly seen in shadow
    float mx=max(T.x,max(T.y,T.z));if(b>1){float k=min(mx,.95);if(rnd2().x>k)stop=true;T/=k;}
    o=pd+nd*.14;d=cosDir(nd,u);}
    }for(int i=ZERO;i<=qn;i++){bool path=i==qn,first=b<0;if(path&&(stop||b==5))break;float s=march(path?o:QP[i],path?d:QL[i],0.,1e4,first?150:70,first?.00012:path?.0007:.0006);if(path)t=s;else if(s<0.)C+=QC[i];}
    if(stop)break;
  }
  if(any(isnan(C))||any(isinf(C)))C=vec3(0);float mxc=max(C.x,max(C.y,C.z));if(mxc>9.)C*=9./mxc;float lum=dot(C,vec3(.3,.6,.1));oC=vec4(C,lum*lum);}
