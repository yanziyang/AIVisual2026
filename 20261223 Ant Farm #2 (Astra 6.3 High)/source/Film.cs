using V = System.Numerics.Vector3;
using static System.MathF;
using static System.Numerics.Vector3;
using System.Diagnostics;
partial class Film {
 const int W=1920,H=1080,U=W*2,B=H*2;
 static byte[][] images=Enumerable.Range(0,3).Select(i=>File.ReadAllBytes($"work/plate{i}.raw")).ToArray();
 static float sat(float x)=>Clamp(x,0,1);
 static float Clamp(float x,float lo,float hi)=>Math.Clamp(x,lo,hi);
 static float smooth(float x){x=sat(x);return x*x*(3-2*x);}
 static float sq(float x)=>x*x;
 static float pow4(float x)=>sq(sq(x));
 static float pow8(float x)=>sq(pow4(x));
 static float hash(int i){uint a=(uint)i*0x9e3779b9u; a=(a^(a>>16))*0x7feb352du;a=(a^(a>>15))*0x846ca68bu;return (a^(a>>16))*(1f/4294967296f);}
 static int pack(V c){c=Min(Max(c,Zero),new V(255));return ((int)c.X<<16)+((int)c.Y<<8)+(int)c.Z;}
 static V rgb(int c)=>new((c>>16)&255,(c>>8)&255,c&255);
 float cx,cy,zoom,t,f,fade,stance,pan; int scene;
 byte[] result=new byte[W*H*3];
 int[] colors=new int[U*B]; float[] depth=new float[U*B];
 V origin,X,Y,Z; float S;bool detail;float shade=1;
 V project(V v)=>origin+(v.X*X+v.Y*Y+v.Z*Z)*S;
 V vec(V v)=>v.X*X+v.Y*Y+v.Z*Z;
 V screen(float x,float y,float z=0)=>new(W+(x-cx)*zoom*2,H+(y-cy)*zoom*2,5000+z*2*zoom);
 void place(float x,float y,float size,float angle,float tilt,float yaw,float side=1,float layer=0){
  origin=screen(x,y,layer);S=size*zoom*2;detail=S>120;
  var right=new V(Cos(angle),Sin(angle),0);var up=new V(Sin(angle),-Cos(angle),0);
  var front=UnitZ*Cos(tilt)-up*Sin(tilt);
  Y=up*Cos(tilt)+UnitZ*Sin(tilt);
  X=side*right*Cos(yaw)+front*Sin(yaw); Z=front*Cos(yaw)-side*right*Sin(yaw);
 }
 enum M{Shell,Red,Leg,Eye,Dark,Hair,Gold,Silk,Grain,Joint,Jaw,Claw}
 readonly record struct P(V p,V n,V uv);
 static V key=Normalize(new V(-.65f,-.96f,.3f)),back=Normalize(new V(-.42f,-.83f,-.4f));
 V light(V n,V v,M m){
  if(m==M.Hair)return new V(98,55,26)*shade;
  if(m==M.Gold)return new V(243,184,107)*shade;
  float grain=0,streak=0;
  if(detail){
   int i=(int)(v.X*164+5000),j=(int)(v.Y*164+5000),k=(int)(v.Z*164+5000);
   float a=hash(i*7193+j*131+k)-.5f,b=hash((i>>2)*5111+(j>>2)*73+(k>>2))-.5f;
   grain=a+.45f*b;streak=hash((int)(v.X*380+5000))-.5f;
   float d=m==M.Eye?.12f:m==M.Silk?.19f:.069f;
   n+=new V(grain,hash(i*71+j+k*137)-.5f+b*.3f,0)*d;
  }
  n=Normalize(n);
  float h=sat(-n.Y),rim=1-sat(n.Z),nl=sat(Dot(n,key)),bl=sat(Dot(n,back));
  float ao=Clamp(.60f+.6f*v.Y,.46f,1);
  var refl=2*n*n.Z-UnitZ;
  float top=sat(-refl.Y),a1=sat(Dot(refl,new V(-.73f,-.56f,.39f))),a2=sat(Dot(refl,new V(.46f,-.88f,.06f)));
  float spec=pow8(a1),sec=pow8(a2);
  float sky=top*top*(.47f+.53f*smooth((top-.51f)*12));
  float window=smooth((top-.89f)*14)*smooth((-.06f-refl.X)*18);
  V warm=scene==0?new(1,.91f,.68f):new(1,.65f,.34f);
  V cool=scene==0?new(.68f,.83f,1):new(.85f,.78f,.71f);
  if(m==M.Silk||m==M.Grain){
   float silk=detail?.025f*Sin(v.X*88+Sin(v.Y*58)*2+v.Z*39)+.12f*grain:0;
   return (m==M.Silk?new V(249,208,152):new V(208,126,54))*(.63f+.32f*nl+.17f*h+.12f*rim+silk)*(.89f+.11f*ao)*shade+warm*(40*bl+spec*29);
  }
  V baseC=m switch{ M.Shell=>new(35,18,15),M.Red=>new(109,39,15),M.Leg=>new(103,37,12),M.Jaw=>new(81,25,7),M.Joint=>new(172,76,23),M.Claw=>new(49,19,5),M.Eye=>new(9,6,5),_=>new(47,19,10)};
  bool leg=m==M.Leg||m==M.Joint||m==M.Jaw||m==M.Claw;
  float gloss=m==M.Eye?1.26f:leg?.68f:1;
  float rough=detail?1+.32f*grain+.12f*streak:1;
  V c=baseC*(.42f+.59f*nl+.33f*bl+.09f*n.Y+grain*.18f);
  c+=cool*(sky*37+window*37+sec*42+pow4(sec)*62+9*sat(refl.X))*gloss*rough;
  c+=warm*(30*spec+115*pow4(spec)+140*pow8(pow8(spec))+170*sq(bl)+145*pow4(rim)*h)*rough*gloss;
  c+=new V(1,.53f,.2f)*(sq(rim)*20+sat(refl.Y)*12+ (leg?47:14)*bl);
  c+=cool*pow4(rim)*(scene==0?32:11);
  return c*ao*shade;
 }
 void tri(P a,P b,P c,M m){
  var e=b.p-a.p;var g=c.p-a.p;
  float area=e.X*g.Y-g.X*e.Y;
  if(Abs(area)<.0001f)return;
  int x0=Math.Max(0,(int)Min(a.p.X,Min(b.p.X,c.p.X))),x1=Math.Min(U-1,(int)Max(a.p.X,Max(b.p.X,c.p.X)));
  int y0=Math.Max(0,(int)Min(a.p.Y,Min(b.p.Y,c.p.Y))),y1=Math.Min(B-1,(int)Max(a.p.Y,Max(b.p.Y,c.p.Y)));
  if(x1<x0||y1<y0)return;
  float ux=g.Y/area,uy=-g.X/area,vx=-e.Y/area,vy=e.X/area;
  for(int y=y0;y<=y1;y++){
   float u=(x0-a.p.X)*ux+(y-a.p.Y)*uy,v=(x0-a.p.X)*vx+(y-a.p.Y)*vy;
   for(int x=x0;x<=x1;x++,u+=ux,v+=vx){
    if(u<-.0001f||v<-.0001f||u+v>1.0001f)continue;
    int idx=y*U+x;float z=a.p.Z+e.Z*u+g.Z*v;
    if(z<=depth[idx])continue;
    var n=a.n*(1-u-v)+b.n*u+c.n*v;if(n.Z<-.02f)continue;
    var pos=a.uv*(1-u-v)+b.uv*u+c.uv*v;
    colors[idx]=pack(light(n,pos,m));depth[idx]=z;
   }
  }
 }
 void hair(V p,V d,float w,M m){
  var a=project(p);var b=project(p+d);var n=new V(0,0,1);
  var l=Normalize(new V(a.Y-b.Y,b.X-a.X,0)+new V(.00001f))*w*S;
  tri(new(a+l,n,p),new(a-l,n,p),new(b,n,p),m);
 }
 // Surface of revolution, profile in longitudinal coordinate and radius.
 void lathe(V start,V end,(float x,float r)[] profile,M mat,float ratio=1,int hairs=0,int sides=24){
  V ax=Normalize(end-start),side=Normalize(Cross(ax,Abs(ax.Y)<.96f?UnitY:UnitZ)),up=Cross(side,ax);
  int count=detail?sides:MinInt(9,sides);Span<P> old=stackalloc P[count+1],row=stackalloc P[count+1];
  for(int i=0;i<profile.Length;i++){
   var (x,r)=profile[i];V center=Lerp(start,end,x);
   var a=profile[Math.Max(0,i-1)];var b=profile[Math.Min(profile.Length-1,i+1)];
   float slope=(b.r-a.r)/((b.x-a.x)*Distance(end,start));
   for(int j=0;j<=count;j++){
    float q=j*MathF.Tau/count;V radial=up*Cos(q)+side*Sin(q)*ratio;var pt=center+radial*r;
    V norm=Normalize(up*Cos(q)+side*Sin(q)/ratio-slope*ax);
    row[j]=new(project(pt),vec(norm),pt);
    if(i>0&&j>0){tri(old[j-1],row[j-1],row[j],mat);tri(old[j-1],row[j],old[j],mat);}
    if(detail&&hairs>0&&i>0&&i<profile.Length-1&&j<count){
     int id=(i*71+j)*173;
     if(hash(id)*count*profile.Length<hairs&&vec(norm).Z>-.34f){
      var root=pt+.66f*hash(id+1)*(old[j].uv-pt);
      hair(root,(norm*.75f-ax*.64f)*(.018f+.049f*hash(id+2)),.0027f,vec(norm).Y<-.28f&&vec(norm).Z<.55f?M.Gold:M.Hair);
     }
    }
   }
   row.CopyTo(old);
  }
 }
 static int MinInt(int x,int y)=>Math.Min(x,y);
 void oval(V center,V half,float r,M mat,float ratio=1,int hairs=0){
  int n=detail?24:8;
  var profile=new (float,float)[n+1];
  for(int i=0;i<=n;i++)profile[i]=(.5f-.5f*Cos(PI*i/n),r*Sin(PI*i/n));
  lathe(center-half,center+half,profile,mat,ratio,hairs,detail?40:10);
 }
 void link(V a,V b,float r,float s,M m=M.Leg,int hairs=0){
  lathe(a,b,[(0,.5f*r),(.08f,r),(.42f,.6f*r+.4f*s),(.91f,s),(1,s*.47f)],m,1,hairs,detail?12:6);
 }
 void shadow(float x,float y,float rx,float ry,float alpha,float angle=0){
  var c=screen(x,y);float dx=rx*zoom*2,dy=ry*zoom*2;
  float C=Cos(angle),D=Sin(angle),w=Abs(dx*C)+Abs(dy*D),h=Abs(dy*C)+Abs(dx*D);
  for(int j=Math.Max(0,(int)(c.Y-h));j<MinInt(B,(int)(c.Y+h)+1);j++){
   for(int i=Math.Max(0,(int)(c.X-w));i<MinInt(U,(int)(c.X+w)+1);i++){
    float a=(i-c.X)*C+(j-c.Y)*D,b=(j-c.Y)*C-(i-c.X)*D;
    float l=sq(a/dx)+sq(b/dy);if(l>=1)continue;
    int k=j*U+i;if(depth[k]==0)colors[k]=pack(rgb(colors[k])*(1-alpha*sq(1-l)));
   }
  }
 }
 void floor(V p,float rad,float alpha){
  var a=project(new V(p.X+.1f*p.Y,0,p.Z+.56f*p.Y));
  shadow((a.X-W)/(2*zoom)+cx,(a.Y-H)/(2*zoom)+cy,rad*S/(2*zoom),rad*S/(2*zoom)*.39f,alpha);
 }

 void ant(float phase,float tick,float carry=0,float dip=0,bool queen=false){
  float bob=.016f*Sin(phase*MathF.Tau*2),h=.565f+bob;
  V mid=new(0,h,0);
  float breathing=Sin(tick*5.7f)*.012f;
  V waist=mid+new V(-.575f,.025f,0),tail=waist+new V(queen?-1.75f:-1.19f,.11f+.023f*Sin(phase*MathF.Tau)+breathing,.043f*Sin(tick*3));
  float r=queen?.49f:.362f;
  if(detail){
   floor(mid,.86f,.47f);floor(Lerp(waist,tail,.51f),.9f,.48f);floor(mid+UnitX*.86f,.72f,.49f);
  }
  for(int i=0;i<4;i++){
   float[] cuts=[0,.382f,.653f,.847f,1];float lo=cuts[i],hi=cuts[i+1];
   float R(float x)=>r*Sqrt(sat(4*x*(1-x)))*(1.13f-.32f*x);
   var profile=new (float x,float r)[13];
   for(int j=0;j<=12;j++){
    float q=j/12f; if(i==0)q*=q;if(i==3)q=1-sq(1-q);
    float x=lo+(hi-lo)*q;
    profile[j]=(q,R(x)*(1-.046f*pow8(q)-.012f*pow8(1-q)));
   }
   lathe(Lerp(waist,tail,lo),Lerp(waist,tail,hi),profile,M.Shell,.96f,54,44);
   if(i!=3)lathe(Lerp(waist,tail,hi-.015f),Lerp(waist,tail,hi+.012f),[(0,R(hi)*.93f),(.45f,R(hi)*.995f),(1,R(hi)*.94f)],M.Dark,.96f,0,44);
  }
  link(mid+new V(-.13f,-.066f,0),waist-UnitX*.11f,.063f,.071f,M.Dark);
  oval(waist+new V(.051f,.04f,0),new V(.053f,.14f,0),.074f,M.Red,1.33f,18);
  float bulk=queen?1.4f:1;
  oval(mid+new V(-.164f,-.011f,0),new V(.22f,.067f,0),.161f*bulk,M.Red,.87f,62);
  oval(mid+new V(.054f,.064f,0),new V(.209f,.043f,0),.179f*bulk,M.Red,.88f,57);
  oval(mid+new V(.281f,.089f,0),new V(.215f,.016f,0),.205f*bulk,M.Red,1,54);
  link(mid+new V(.29f,.116f,0),mid+new V(.71f,.08f,0),.108f,.124f,M.Dark);
  for(int k=0;k<3;k++)for(int sign=-1;sign<=1;sign+=2){
   float u=phase+((k+(sign>0?0:1))%2)*.5f;u-=Floor(u);
   float stride=u<.59f?.295f-u:-.295f+.59f*smooth((u-.59f)/.41f);
   float lift=u<.59f?0:.127f*Sin(PI*(u-.59f)/.41f);
   V hip=mid+new V(-.21f+.233f*k,-.093f,.091f*sign);
   lift*=1-stance; V foot=new V((k==0?-1.18f:k==1?-.091f:.921f)+stride,lift,sign*(k==1?.94f:k==2?.48f:.638f));
   V coxa=hip+new V((k-1)*.093f,-.099f,.111f*sign);
   V ankle=foot+new V((1-k)*.14f,.061f,-.105f*sign);
   V line=ankle-coxa;
   float len=line.Length(),a=k==0?.711f:k==1?.567f:.475f,b=k==0?.841f:k==1?.666f:.578f;
   float along=(a*a-b*b+len*len)/(2*len);
   V pole=new((k-1)*.12f,1,.42f*sign);
   V knee=coxa+Normalize(line)*along+Normalize(pole-line*(Dot(line,pole)/line.LengthSquared()))*Sqrt(Max(.015f,a*a-along*along));
   if(detail){floor(foot,.16f,.57f);floor(ankle,.21f,.31f);for(int j=1;j<7;j++)floor(Lerp(ankle,knee,j/7f),.22f,.11f);}
   link(hip,coxa,.07f,.049f,M.Red);
   oval(coxa,UnitX*.059f,.044f,M.Joint);
   lathe(coxa,knee,[(0,.028f),(.17f,.046f),(.42f,.049f),(.77f,.037f),(.945f,.029f),(1,.033f)],M.Leg,1,18,14);
   oval(knee,Normalize(knee-coxa)*.039f,.033f,M.Dark);
   link(knee,ankle,.023f,.031f,M.Leg,23);
   V tip=foot+new V((k-1)*.097f,.012f,.04f*sign);
   for(int i=0;i<5;i++){
    V A(float w)=>Lerp(ankle,tip,w)-UnitY*(.028f*Sin(w*PI));
    link(A(i*.2f),A((i+1)*.2f),.021f-i*.0019f,.018f-i*.0019f,i==4?M.Claw:M.Leg);
   }
   link(tip,tip+new V(.034f*(k-1),-.012f,sign*.019f),.012f,.002f,M.Claw);
  }
  float pitch=.395f+.07f*Sin(tick*3.9f)+dip*.23f;
  float turn=.11f*Sin(tick*3.6f)+.09f*Sin(tick*1.67f);
  V face=new V(Cos(turn),0,Sin(turn)),lateral=new(-Sin(turn),0,Cos(turn));
  V down=face*Cos(pitch)-UnitY*Sin(pitch),crown=face*Sin(pitch)+UnitY*Cos(pitch);
  V head=mid+new V(.49f,.11f,0)+down*.327f-UnitY*(dip*.123f);
  lathe(head-down*.383f,head+down*.376f,[(0,0),(.022f,.117f),(.077f,.217f),(.153f,.271f),(.265f,.301f),(.4f,.313f),(.53f,.307f),(.68f,.272f),(.8f,.225f),(.935f,.155f),(1,.016f)],M.Red,1.05f,142,46);
  for(int sign=-1;sign<=1;sign+=2){
   var side=lateral*sign;
   var eye=head+side*.284f+crown*.076f-down*.032f;
   oval(eye,down*.109f,.096f,M.Dark,.84f);
   oval(eye+side*.013f,down*.098f,.087f,M.Eye,.89f);
   V socket=head+side*.124f+down*.168f+crown*.192f;
   oval(socket,down*.051f,.045f,M.Dark);
   float sweep=tick*5.3f+sign*2.4f;
   float el=.54f+.273f*Sin(sweep)+.14f*Sin(tick*7.3f+sign)-.22f*dip;
   float spread=.54f+.23f*Cos(tick*4.8f+sign);
   V elbow=socket+.568f*((face*Cos(spread)+side*Sin(spread))*Cos(el)+UnitY*Sin(el));
   link(socket,elbow,.017f,.024f,M.Leg,9);
   oval(elbow,UnitY*.03f,.029f,M.Joint);
   V p=elbow;
   for(int j=0;j<11;j++){
    float theta=el-.69f-.067f*j+.25f*Sin(sweep+1.6f+j*.084f);
    float az=.21f*Sin(sweep*1.23f+sign)+.22f;
    V q=p+(j==0?.085f:.061f)*(Cos(theta)*(face*Cos(az)+side*Sin(az))+UnitY*Sin(theta));
    q.Y=Max(q.Y,.017f);link(p,q,.016f+.002f*Sin(j),.019f,j==10?M.Dark:M.Leg,3);p=q;
   }
   V jaw=head+down*.267f+side*.122f-crown*.038f;
   V bend=jaw+down*.164f+side*(.013f+.028f*Sin(tick*7));
   V tooth=bend+face*.101f-side*.141f;
   link(jaw,bend,.074f,.049f,M.Jaw,11);link(bend,tooth,.051f,.009f,M.Claw);
   for(int j=1;j<=4;j++){var p0=Lerp(bend,tooth,j*.18f);link(p0,p0-down*.03f-side*.013f,.018f,.001f,M.Claw);}
   var palp=jaw-crown*.058f-side*.044f;link(palp,palp+down*.134f,.015f,.007f,M.Joint);
  }
  if(carry>0){
   var loc=head+down*.439f+face*.306f+UnitY*.061f;
   loc=Lerp(loc,new V(1.432f,.138f,0),sat(carry-1));
   floor(loc,.61f,.72f);floor(loc-UnitX*.12f,.34f,.44f);floor(loc+UnitX*.12f,.34f,.52f);
   oval(loc,new V(.323f,.049f,.06f),.14f,M.Silk,1,0);
  }
 }

 void bg(){
  var src=images[scene];
  V get(int i)=>new(src[i],src[i+1],src[i+2]);
  for(int j=0;j<H;j++){
   int rad=(int)(pan*zoom/96+.5f);V sum=Zero;float y=Clamp((j-H*.5f)/zoom+cy,0,939.99f);int row=(int)y*1672; float frac=y-(int)y;
   for(int i=0;i<W;i++){
    float x=Clamp((i+rad-W*.5f)/zoom+cx,0,1670.99f);int k=3*(row+(int)x);float u=x-(int)x;
    V c=Lerp(Lerp(get(k),get(k+3),u),Lerp(get(k+5016),get(k+5019),u),frac);
    int l=2*(j*U+i);if(rad>0){sum+=rgb(pack(c));if(i==0)sum+=rgb(pack(c))*(2*rad);else sum-=rgb(colors[l-2*Math.Min(i,2*rad+1)+1]);colors[l+1]=pack(c);c=sum/(2*rad+1);}
    colors[l]=colors[l+U]=colors[l+U+1]=pack(c);if(rad==0)colors[l+1]=colors[l];if(rad>0&&i>=2*rad+1)colors[l-2*(2*rad+1)+1]=colors[l-2*(2*rad+1)];
   }
  }
 }
 void finish(int frame){
  int p=0;uint seed=(uint)(frame*71131+79237);
  for(int j=0;j<H;j++){
   float v=sq(j/(float)H-.5f);
   for(int i=0;i<W;i++){
    int a=2*(j*U+i);
    V c=(rgb(colors[a])+rgb(colors[a+1])+rgb(colors[a+U])+rgb(colors[a+U+1]))*.25f;
    float l=(sq(i/(float)W-.5f)+v);
    c*=1.046f-.86f*l*l-.13f*l;
    seed=seed*1664525+1013904223;
    float noise=(((seed>>16)&255)+(seed&255)-255f)*.015f;
    c=(c-new V(6,5,3))*new V(1.034f,1.022f,1.012f)+new V(4,5,7)+new V(noise);
    c=Min(Max(c*fade,Zero),new V(255));
    result[p++]=(byte)c.X;result[p++]=(byte)c.Y;result[p++]=(byte)c.Z;
   }
  }
 }
 void motes(int count,int seed,float y0,float y1){
  for(int i=0;i<count;i++){
   int n=i*10+seed;
   float x=hash(n)*1680+19*t*hash(n+3)+6*Sin(t*1.87f+i);
   float y=y0+(y1-y0)*hash(n+1)-11*t*hash(n+2)+6*Cos(t*2.18f+i);
   var c=screen(x,y);float r=zoom*(.62f+8*pow4(hash(n+5)));
   float a=(.11f+.08f*Sin(i+t*3))*(1.1f-.84f*hash(n+5));
   for(int j=Math.Max(0,(int)(c.Y-r));j<MinInt(B,(int)(c.Y+r)+1);j++)
   for(int k=Math.Max(0,(int)(c.X-r));k<MinInt(U,(int)(c.X+r)+1);k++){
    float d=sq(j-c.Y)+sq(k-c.X);
    if(d<r*r)colors[j*U+k]=pack(rgb(colors[j*U+k])+new V(255,217,135)*a*(1-sq(d/(r*r))));
   }
  }
 }
 void blur(int rad){
  int x0=Math.Max(0,(int)(origin.X-2.5f*S)-rad*3),x1=MinInt(U-1,(int)(origin.X+2.5f*S)+rad*3);
  int y0=Math.Max(0,(int)(origin.Y-1.8f*S)-rad*3),y1=MinInt(B-1,(int)(origin.Y+.5f*S)+rad*3);
  if(x1<=x0||y1<=y0)return;
  var tmp=new int[Math.Max(U,B)];
  void pass(int pos,int step,int len){
   V s=Zero;
   for(int i=-2*rad;i<len;i++){
    s+=rgb(colors[pos+Math.Clamp(i+rad,0,len-1)*step]);
    if(i>=0){
     tmp[i]=pack(s/(2*rad+1)+new V(.5f));s-=rgb(colors[pos+Math.Max(i-rad,0)*step]);
    }
   }
   for(int i=0;i<len;i++)colors[pos+i*step]=tmp[i];
  }
  for(int i=0;i<2;i++){
   for(int y=y0;y<=y1;y++)pass(y*U+x0,1,x1-x0+1);
   for(int x=x0;x<=x1;x++)pass(y0*U+x,U,y1-y0+1);
  }
 }
 void camera(int id,float x,float y,float width){scene=id;cx=x;cy=y;zoom=W/width;shade=1;bg();}
 // Rounded route interpolation by arc length along control polygon
 void trail(int seed,int num,float speed,params (int x,int y)[] pts){
  int n=pts.Length;num=(int)Ceiling(num*.83f);
  var path=pts.Select(p=>new V(p.x,p.y,0)).ToArray();
  float[] d=new float[n];for(int j=1;j<n;j++)d[j]=d[j-1]+Distance(path[j-1],path[j]);
  V point(float s){
   int h=1;while(h<n-1&&d[h]<s)h++;
   float q=(s-d[h-1])/(d[h]-d[h-1]);
   V a=path[h-1],b=path[h],m=(b-path[Math.Max(h-2,0)])*.5f,o=(path[MinInt(h+1,n-1)]-a)*.5f;
   return a+(b-a)*(q*q*(3-2*q))+q*sq(1-q)*m+q*q*(q-1)*o;
  }
  for(int j=0;j<num;j++){
   int k=seed+j*33;
   float size=11.9f+4.1f*hash(k+1);
   float range=Min(Abs(speed)*5,d[n-1]*.30f); float offset=(j+.36f+.28f*hash(k))*(d[n-1]-range)/num;
   float s=offset+range*(speed>0?t/5:1-t/5)+2*Sin(t*3+k);
   if(s<0||s>d[n-1])continue; s=(s/d[n-1])*(d[n-1]-4)+2;
   var p=point(s);var dir=Normalize(point(s+8)-point(s-8))*Sign(speed);
   float angle=Atan2(dir.Y,dir.X)+.069f*Sin(k+t*5);
   var a=screen(p.X,p.Y);
   if(a.X<-60*zoom||a.X>U+60*zoom||a.Y<-60*zoom||a.Y>B+60*zoom)continue;
   shadow(p.X+2,p.Y+4,size*2.29f,size*1.08f,.65f,angle);
   place(p.X,p.Y,size,angle,.96f+.25f*Sin(k),.12f*Sin(k+t),1,k%19);
   shade=1.03f;ant(s*Sign(speed)/size,t+k,hash(k+2)<.14f?1:0);
  }
 }
 void pile(int seed,float x,float y,float w,int n,M mat){
  for(int i=0;i<n;i++){
   int k=seed+i*9;float a=hash(k)*MathF.Tau,r=Sqrt(hash(k+1));
   float xx=x+w*r*Cos(a),yy=y+w*.27f*r*Sin(a);
   float size=6+5*hash(k+2);
   shadow(xx,yy+3,size*1.85f,size,.62f);
   place(xx,yy,size,hash(k+3)*2.1f-1.05f,.27f,0,1,10*(1-r));
   shade=.81f+.21f*hash(k+5);
   oval(Zero,UnitX,.49f,mat);
  }
 }
 void nest(bool end){
  if(!end){
   float u=smooth(.83f*f+.08f);
   camera(1,525+312*u,255+216*u,828+811*u);
  }else{
   float u=smooth(.9f*f+.04f);
   camera(1,474+363*u,697-226*u,779+862*u);
  }
  pile(42,205,416,71,42,M.Grain);pile(220,293,824,118,78,M.Silk);pile(434,429,841,50,26,M.Silk);
  pile(241,936,850,73,32,M.Grain);pile(74,1432,410,94,57,M.Silk);pile(584,1486,830,54,37,M.Grain);
  pile(884,846,603,67,34,M.Silk);
  shadow(358,793,90,29,.57f);place(358,793,34,.048f,.27f,0);shade=1;ant(.02f*Sin(t),t,0,.32f*Sin(t*3),true);
  trail(10,10,38,(258,101),(393,99),(475,114),(451,175),(421,254),(451,308),(511,342),(450,386),(329,420),(131,421));
  trail(41,8,-28,(492,106),(474,177),(444,254),(479,304),(545,322),(640,327),(720,277),(914,288));
  trail(93,10,29,(529,339),(628,340),(673,373),(712,418),(671,478),(569,512),(527,576),(555,625),(647,693),(629,789),(528,832));
  trail(122,10,31,(711,429),(869,402),(978,434),(1091,387),(1238,417),(1333,421),(1502,424),(1561,361));
  trail(144,9,33,(907,408),(995,450),(1069,498),(1101,591),(1191,621),(1330,607),(1378,655),(1266,728),(1221,800),(1389,841));
  trail(166,5,-21,(994,438),(1080,510),(1087,599),(1000,655),(953,720),(872,771),(849,833));
  trail(244,6,-22,(124,816),(242,848),(385,856),(515,829),(602,776),(633,701));
  trail(287,5,19,(175,782),(262,739),(426,738),(559,782));
  trail(331,5,18,(655,581),(715,618),(881,620),(968,577),(928,550));
  trail(397,5,-18,(1200,384),(1364,372),(1505,397),(1549,363));
  trail(425,5,-22,(1213,775),(1310,820),(1476,853),(1550,815));
  trail(451,5,-21,(106,383),(228,399),(379,401),(471,365));
  trail(483,3,21,(730,260),(838,297),(974,279));
  trail(510,4,-30,(487,94),(599,95),(750,100),(899,98));
  motes(83,2045,0,104);
 }
 void surface(){
  float travel=198*t-206*smooth((t-1.96f)/1.6f);float u=sat((t-1.96f)/1.6f);pan=(198-772.5f*u*(1-u))*smooth((t-.02f)/.31f);stance=pow4(4*u*(1-u));
  float x=344+travel,y=600+3*Sin(x*.019f);
  camera(0,Max(406,x+51+22*Sin(t*1.22f)),494-17*Sin(f*3),786-156*Sin(f*2.47f));
  motes(221,27,174,580);
  place(x,y,145,0,.092f,.16f*Sin(1.5f*t)+.17f);
  ant(travel/145,t,0,.38f*sq(sat(1-Abs(t-2.76f)*1.8f)));
  motes(63,103,266,770);
 }
 void nursery(){
  float u=smooth(f),move=Min(t,3.69f);
  float dx=189*move-94.5f*sq(Max(0,move-2.69f));
  float x=486+dx,dip=smooth((t-3.37f)/.7f)-smooth((t-4.33f)/.88f);
  pan=559*f*(1-f);stance=smooth((t-3.30f)/.39f);camera(2,659+523*u,444-14*u,1228-464*u);
  motes(170,630,160,500);
  float bx=1221-153*t;
  place(bx,485,78,0,.21f,.33f,-1,-360);shade=.62f;ant(t*153/78,t+5);blur(6);
  place(x,559,142,0,.215f,.095f+.14f*Sin(move*1.6f));shade=1;
  ant(dx/142,t,1+smooth((t-3.58f)/.54f),dip);
  motes(49,370,240,611);
 }
 public byte[] render(int frame){
  pan=stance=0;Array.Clear(depth);fade=smooth((504-frame)/25f)*smooth((frame+6)/14f);
  if(frame<132){t=frame/24f;f=t/5.5f;surface();}
  else if(frame<252){t=(frame-132)/24f;f=t/5;nest(false);}
  else if(frame<396){t=(frame-252)/24f;f=t/6;nursery();}
  else {t=(frame-396)/24f;f=t/4.5f;nest(true);}
  finish(frame);return result;
 }
 public static void Main(string[] args){
  Stopwatch s=Stopwatch.StartNew();
  if(args.Length!=0){
   var a=new Film();
   foreach(string f in args){File.WriteAllBytes($"work/{f}.rgb",a.render(int.Parse(f)));Console.WriteLine($"{f} {s.Elapsed}");}
   return;
  }
  Process pr=Process.Start(new ProcessStartInfo("ffmpeg","-y -v error -f rawvideo -pixel_format rgb24 -video_size 1920x1080 -framerate 24 -i - -vf scale=in_range=full:out_range=tv:out_color_matrix=bt709 -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:v libx264 -crf 15 -threads 4 -preset fast work/picture.mp4"){RedirectStandardInput=true,UseShellExecute=false});
  var pipe=pr.StandardInput.BaseStream;
  var films=Enumerable.Range(0,4).Select(_=>new Film()).ToArray();
  for(int i=0;i<504;i+=4){
   Parallel.For(0,4,j=>films[j].render(i+j));
   foreach(var a in films)pipe.Write(a.result);
   if(i%24==0)Console.WriteLine($"{i} {s.Elapsed}");
  }
  pipe.Close();pr.WaitForExit();Environment.ExitCode=pr.ExitCode;
 }
}
