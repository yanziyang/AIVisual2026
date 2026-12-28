using System.Numerics;
using static System.MathF;
using V=System.Numerics.Vector3;
using P=System.Numerics.Vector2;
partial class Cinema{
 static void Dot(float x,float y,float r,V col,bool ring=false){
  if(x< -r||y< -r||x>=W+r||y>=H+r)return;
  float k=1/(r*r);
  for(int j=Math.Max(0,(int)(y-r));j<=Math.Min(H-1,(int)(y+r));j++)
   for(int i=Math.Max(0,(int)(x-r));i<=Math.Min(W-1,(int)(x+r));i++){
    float d=(Sq(i-x)+Sq(j-y))*k;
    if(d>1)continue;
    float a=ring?Bell((d-.63f)*6)*(.6f+.37f*(y-j)/r):Sq(1-d);
    int ix=4*(j*W+i);Put(ix,Get(frame,ix)+col*a);
   }
 }
 static void Trail(P p,P delta,float size,V color){
  int count=Math.Clamp((int)(delta.Length()/size*1.65f),1,30);
  for(int j=0;j<count;j++){
   float a=(float)j/count;var q=p-delta*a;
   Dot(q.X,q.Y,size*(1-.32f*a),color*(1-a*.8f));
  }
 }
 static float Frac(float x)=>x-Floor(x);
 static void Effects(){
  Random rnd=new(161+shot*33);
  float R()=>rnd.NextSingle();
  if(shot==1){
   // Integrate over a 180 degree shutter for fast fly-bys.
   float centre=t;
   Buffer.BlockCopy(frame,0,shutter,0,frame.Length);
   for(int step=0;step<4;step++){
    t=centre+(step-1.5f)/192;
    if(step>0) Buffer.BlockCopy(shutter,0,frame,0,frame.Length);
    Flock();
    for(int i=0;i<frame.Length;i++)acc[i]=(ushort)((step==0?0:acc[i])+frame[i]);
   }
   t=centre;
   for(int i=0;i<frame.Length;i++)frame[i]=(byte)(acc[i]>>2);
  }else if(shot<=2) Flock();
  if(shot is 0 or 1 or 2 or 3 or 8 or 14){
   int n=shot==14?1090:shot==0?70:390;
   for(int i=0;i<n;i++){
    float a=R(),b=R(),d=.35f+Pow(R(),5)*4,speed=R(),phase=R()*6.28f;
    bool hot=shot==14||shot==8;
    float drift=hot?42:15;
    float x=a*2380-220+d*(drift*t+17*Sin(phase+t));
    float y=Frac(b-d*t*(hot?.071f:.014f)+.018f*Sin(phase+t*2))*1300-80;
    float light=Sq(.5f+.5f*Sin(t*3+phase))*(.17f+.81f*speed);
    if(shot==8)light*=Bell((x-1160)/370);
    float size=d>3?d*3.1f:1.1f+d*1.5f;
    V col=(hot?new V(237,74,18):new V(174,143,88))*light*(d>3?.29f:1);
    Trail(new(x,y),new P(d*drift*.014f,-d*(hot?2:.36f)),size,col);
    if(hot && d<2)Dot(x,y,size*4,col*.12f);
   }
  }
  if(shot==5){
   for(int i=0;i<1050;i++){
    float a=t-R()*1.5f+.34f,speed=R()*645+78,angle=(R()-.5f)*2.74f;
    float dx=Sin(angle)*speed,dy=-Cos(angle)*speed,g=270+R()*130;
    float x=1094+R()*155-78+dx*a,y=411+dy*a+g*a*a;
    float rad=R()*3.3f+.9f;
    if(a<0||y>514+.3f*Abs(x-1094))continue;
    P p=Screen(x,y);V heat=new V(248,86+rad*25,32)*Sat(1.45f-a);
    Trail(p,new P(dx,dy+2*g*a)*.044f,rad,heat);Dot(p.X,p.Y,rad*3,heat*.24f);
   }
  }
  if(shot is >=5 and <=12){
   for(int i=0;i<570;i++){
    float depth=.5f+Pow(R(),4)*4.1f;
    float speed=depth*(shot is 7 or 10 or 11?412:64);
    float x=Frac(R()-t*speed/2220)*2220-150;
    float y=Frac(R()-t*.036f*depth+.014f*Sin(x*.011f+3*t))*1400-160;
    bool ember=R()<.35f;
    float a=R()*.67f+.24f;
    if(shot is 8 or 9)a*=.28f;
    V col=ember?new V(244,83,19):new V(101,100,92);
    Trail(new(x,y),new P(-speed,-depth*82)*.014f,depth*1.55f,col*a);
    if(ember)Dot(x,y,depth*5,col*a*.17f);
   }
  }
  if(shot is 6 or 7 or 10 or 12){
   for(int i=0;i<2700;i++){
    float age=shot==6?t*.57f+.06f-R()*.19f:Frac(t*.51f+R());
    float w=R()-.5f,h=R(),sz=R(),d=R();
    float vx=w*1180,vy=-h*h*1120-68;
    float x=960+ (shot==6?Sign(w)*(390+R()*275):R()*2010-1005)+vx*age;
    float y=846+R()*195+vy*age+580*age*age;
    if(age<0)continue;
    float alpha=shot==12?.25f:.73f;
    Trail(new(x,y),new P(vx,vy+1160*age)*.009f,1.12f+Pow(sz,5)*4,new V(197,183,154)*(alpha*d));
   }
  }
  if(shot==8){
   for(int i=0;i<210;i++){
    float age=Frac(t*1.64f+R()),vx=R()*188-71,vy=-R()*176;
    P p=Screen(1042+age*vx,498+age*vy+119*age*age);
    Trail(p,new P(vx,vy+age*238)*.036f,1.4f+R()*1.65f,new V(255,93,31)*(1-age));
   }
  }
  if(shot==13){
   for(int i=0;i<2220;i++){
    float depth=Pow(R(),4),b=R(),x=R()*2220-150;
    float y=Frac(b-t*(.1f+depth*.39f))*1510-210;
    float radius=1.4f+depth*depth*13*R();
    x+=Sin(t*4+b*20)*(14+depth*32);
    float lum=R()*(.24f+.78f*Bell((x-949)/431))*(.48f+.52f*Sat(2-t));
    Dot(x,y,radius,new V(133,201,201)*lum,true);
    Dot(x-radius*.39f,y-radius*.57f,radius*.49f,new V(193,230,218)*lum);
   }
  }
 }
 // Perspective projection of long fingered wings, with separate elbow and distal joints.
 static ushort[] acc=new ushort[W*H*4];
 static void Flock(){
  Random random=new(9213+shot);
  float R()=>random.NextSingle();
  for(int i=0;i<(shot==1?36:19);i++){
   float v=R(),q=R(),phase=R()*6.283f;
   float dist=shot==1?100+v*115-t*34:135+v*155;
   float bx=(q-.5f)*90,by=R()*20-12,heading=R()*.72f-.36f;
   if(shot==1 && i>=30){
    int j=i-30;dist=65+j*7-t*38;bx=(j%2==1?1:-1)*(2.0f+j*.91f);
    by=-3+j*.95f;heading=bx*.026f;
   }
   if(dist<4)continue;
   if(shot!=1){bx-=58-t*28;by-=shot==2?31:38;heading=1.22f;}
   float flap=t*(4.3f+v*1.88f)+phase;
   float roll=.21f*Sin(t*2.6f+phase);
   float shade=Sat((dist-15)/240);
   V black=V.Lerp(new V(16,14,13),new V(157,114,80),shade);
   var rot=Matrix4x4.CreateRotationZ(roll)*Matrix4x4.CreateRotationX(.17f+Sin(phase)*.14f)*Matrix4x4.CreateRotationY(-heading);
   P Project(V a){
    a=V.Transform(a,rot)+new V(bx+t*heading*5,by+.21f*Sin(flap-.3f),dist);
    return new P(960,441)+new P(a.X,a.Y)*(1380/Max(1,a.Z));
   }
   void Tri(V a,V b,V e,V col)=>Triangle(Project(a),Project(b),Project(e),col);
   for(int s=-1;s<=1;s+=2){
    V start=new(0,0,-.25f),tail=new(s*.117f,.039f,.873f);
    float angle=.42f*Sin(flap)-.15f;
    V wrist=new V(s*1.14f*Cos(angle),1.14f*Sin(angle),-.48f);
    V elbow=new V(.59f*s,.39f*Sin(flap+.19f),.008f);
    V edge=new V(s*.95f,wrist.Y+.089f,.43f);
    V tip=wrist+new V(s*1.91f*Cos(.65f*Sin(flap-.87f)),1.91f*Sin(.65f*Sin(flap-.87f))+.12f,.79f);
    V mid=V.Lerp(tip,edge,.52f)+new V(0,.07f,-.145f);
    V wing=black+new V(41,14,5)*(.5f+.5f*Sin(flap));
    V shoulder=new V(s*.19f,-.045f,-.38f);
    Tri(shoulder,wrist,elbow,black);Tri(shoulder,start,elbow,black);
    Tri(shoulder,tail,start,black);Tri(start,tail,elbow,black);Tri(elbow,tail,edge,black);Tri(wrist,elbow,edge,wing);
    Tri(start,tail,new V(0,.098f,.86f),black);
    Tri(wrist,edge,mid,wing);Tri(wrist,mid,tip,wing);Tri(wrist,tip,wrist+new V(0,0,.13f),black);
    Tri(wrist,edge,tip,black*.89f);
    V chest=new(.18f*s,.085f,-.24f),neck=new(.081f*s,-.125f,-.73f);
    Tri(start,chest,tail,black);Tri(shoulder,neck,chest,black);Tri(start,neck,chest,black);Tri(neck,start,new(0,-.22f,-1.02f),black);
    Tri(neck,new(0,-.22f,-1.02f),new(0,-.06f,-1.74f),black);
    Tri(neck,new(0,-.22f,-1.02f),new(0,-.44f,-.32f),black);
   }
  }
 }
 static void Triangle(P a,P b,P c,V col){
  if(b.Y<a.Y)(a,b)=(b,a);if(c.Y<a.Y)(a,c)=(c,a);if(c.Y<b.Y)(b,c)=(c,b);
  for(int y=Math.Max(0,(int)Ceiling(a.Y));y<c.Y&&y<H;y++){
   float start=L(a.X,c.X,(y-a.Y)/(c.Y-a.Y));
   float end=y<b.Y?L(a.X,b.X,(y-a.Y)/(b.Y-a.Y)):L(b.X,c.X,(y-b.Y)/(c.Y-b.Y));
   if(start>end)(start,end)=(end,start);
   for(int x=Math.Max(0,(int)start);x<=Math.Min(W-1,end);x++){
    float coverage=Sat(Min(x+1,end)-Max(x,start)+.16f);
    int j=(x+y*W)*4;Put(j,V.Lerp(Get(frame,j),col,coverage));
   }
  }
 }
}
