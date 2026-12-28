using System.Numerics;
using System.Runtime.CompilerServices;
using static System.MathF;
using V = System.Numerics.Vector3;
partial class Cinema {
 const int W=1920,H=1080;
 static readonly byte[] frame=new byte[W*H*4];
 static byte[] src;
 record Cut(int start,string name,float z1,float z2,float cx,float cy,float tx,float ty,float shake=0,float roll=0);
 // Lens centers are authored in a 640 by 360 viewfinder. The last shot is a sentinel.
 static Cut[] cuts={
 new(0,"island",1.04f,1.25f,311,180,354,161),
 new(68,"flight",1.07f,1.39f,317,182,310,178,0.3f,.033f),
 new(130,"herd",1.03f,1.128f,315,178,345,163),
 new(199,"nest",1.02f,1.33f,321,180,303,173),
 new(242,"eye",1.39f,1.055f,319,159,319,179,1.2f),
 new(282,"eruption",1.43f,1.06f,353,147,320,177,12,.012f),
 new(324,"foot",1.34f,1.055f,327,149,320,184,12),
 new(341,"chase",1.07f,1.39f,311,180,385,176,9,-.027f),
 new(378,"flare",1.095f,1.24f,320,193,313,148,1),
 new(431,"face",1.06f,1.37f,328,180,399,175,2),
 new(452,"sprint",1.31f,1.08f,260,143,319,175,11,.02f),
 new(478,"sprint",1.77f,2.44f,420,116,409,91,9,-.018f),
 new(491,"jump",1.12f,1.425f,309,193,402,144,3,.047f),
 new(518,"below",1.39f,1.11f,319,216,321,167,1.2f,-.028f),
 new(595,"title",1.13f,1,320,180,320,180),new(720,"",1,1,0,0,0,0)};
 static Cut c;
 static float t,u,z,theta,cs,sn,ax,ay;
 static int f,shot;
 static float Sat(float x)=>Math.Clamp(x,0,1);
 static float S(float x){x=Sat(x);return x*x*(3-2*x);}
 static float L(float a,float b,float x)=>a+(b-a)*x;
 static float Sq(float a)=>a*a;
 static float Bell(float x)=>1/Sq(1+x*x);
 [MethodImpl(MethodImplOptions.AggressiveInlining)] static float Hash(int n){
  uint x=(uint)n;x^=x>>16;x*=0x7feb352d;x^=x>>15;x*=0x846ca68b;x^=x>>16;return x*(1f/4294967296);
 }
 [MethodImpl(MethodImplOptions.AggressiveInlining)] static V Get(byte[] a,int i)=>new V(a[i+2],a[i+1],a[i]);
 [MethodImpl(MethodImplOptions.AggressiveInlining)] static void Put(int i,V rgb){
  rgb=V.Min(new V(255),V.Max(rgb,V.Zero));frame[i]=(byte)rgb.Z;frame[i+1]=(byte)rgb.Y;frame[i+2]=(byte)rgb.X;
 }
 [MethodImpl(MethodImplOptions.AggressiveInlining)] static V Sample(float x,float y){
  x=Math.Clamp(x,0,W-1.01f); y=Math.Clamp(y,0,H-1.01f);
  int a=(int)x,b=(int)y,i=(a+b*W)*4;
  V h=V.Lerp(Get(src,i),Get(src,i+4),x-a);
  i+=W*4;
  return V.Lerp(h,V.Lerp(Get(src,i),Get(src,i+4),x-a),y-b);
 }
 static Vector2 Screen(float x,float y)=>new(960+z*((x-ax)*cs+(y-ay)*sn),540+z*((y-ay)*cs-(x-ax)*sn));
 static void Expose(){
  float r=shot is 5 or 6 or 13 or 14?1-Pow(1-u,2.6f):shot is 4 or 11 or 12?u*u:.64f*u+.36f*S(u);
  float tremor=c.shake*(shot==5||shot==6||shot==13?Exp(-t*1.8f)+.22f:1);
  z=L(c.z1,c.z2,r); theta=c.roll*(2*r-1)+.00073f*tremor*Sin(27*t);
  cs=Cos(theta);sn=Sin(theta);
  ax=3*L(c.cx,c.tx,r)+tremor*(Sin(t*31)+.48f*Sin(t*58));
  ay=3*L(c.cy,c.ty,r)+tremor*(Sin(t*39)+.5f*Sin(t*19));
  float pulse=Sin(t*17)*.043f+Sin(t*41)*.049f+Hash(f)*.09f;
  float flash=shot==5?.45f*Exp(-10*t)+.2f*Bell((t-.46f)*46):0;
  float tilt=shot==14?Sin(t*.67f):0;
  Parallel.For(0,H,y=>{
   float dy=y-540;
   float vy=dy*.0016f;
   float flicker=1+.18f*Sin(3*t+.007f*y);
   for(int x=0;x<W;x++){
    float dx=x-960,vx=dx*.00095f;
    float px=ax+(dx*cs-dy*sn)/z,py=ay+(dx*sn+dy*cs)/z;
    V col=Sample(px,py);
    switch(shot){
    case 0:case 1:case 2:case 3:{
     float sx=shot switch{0=>318,1=>863,2=>1132,_=>1350};
     float sy=shot switch{0=>198,1=>382,2=>337,_=>82};
     float d=Sq((px-sx)/445)+Sq((py-sy)/330);
     col+=new V(36,18,5)*(flicker/(1+d)+.45f*Bell((py-sy)*.15f)*Bell((px-sx)*.0016f));
     if(shot==2 && py>803)col*=1+Sat((col.X-108)*.012f)*.17f*Sin(11*t+py*.79f+px*.059f);
     break;}
    case 4:{
     // Occlusion from the brow, followed by contraction of the pupil.
     float ex=px-951,ey=py-480;
     float aperture=S((t-.02f)*3.8f);
     float d=Sq(ex/352)+Sq(ey/254);
     float open=S((aperture*1.45f-.2f-Abs(ey/268)-.4f*Sq(ex/374))*13);
     float pupil=143-63*S((t-.38f)*3.9f)+4*Sin(9*t);
     if(d<1){
      float distance=Sqrt(ex*ex+ey*ey);
      col=V.Lerp(col,new V(6,5,2),Sat((pupil-distance)*.135f)*.985f);
      col*=1-(1-open)*S((1-d)*4)*.97f;
     }
     col*=.33f+.72f*aperture+pulse;
     col+=new V(52,17,3)*(Bell((ex-209)*.007f)*Bell((ey+65)*.009f)*aperture*(1+pulse*4));
     break;}
    case 5:col*=1+flash+pulse*Sat((col.X-col.Z)/75);col+=new V(68,36,19)*flash;break;
    case 8:case 9:{
     float rx=px-(shot==8?1041:1700),ry=py-(shot==8?497:523);
     float d=Sq(rx/285)+Sq(ry/211);
     float glow=.68f+pulse*3+.13f*Sin(t*9);
     col*=new V(1+pulse*1.4f,1+.4f*pulse,1);
     col+=new V(93,14,9)*glow*(1/(1+d)+Bell(ry*.1f)*Bell(rx*.0016f)*.7f);
     if(shot==8){col*=1-.71f*(1-S(t*.88f))*S((440-py)*.004f);col+=new V(120,28,3)*S(t*1.1f)*(Bell((px-849)*.24f)+Bell((px-985)*.24f))*Bell((py-218)*.29f);}
     break;}
    case 13:col*=.84f+.10f*Sin(4*t+px*.011f+py*.005f)+.06f*Sin(t*7+px*.022f+py*.017f);
      col+=new V(95,133,127)*Exp(-t*6);break;
    case 14:{
     float mask=col.X/255;
     float sheen=Bell((px-2450*Sat(t*.42f)+310+dy*.5f)/153);
     float grain=Hash((int)px+W*(int)py);
     float env=.55f+.55f*Sat(.5f-dy*.005f)+.1f*Sin(.055f*py+.003f*px)+.27f*grain;
     float bevel=mask>0?(Sample(px+2,py+3).X-Sample(px-2,py-3).X)/255:0;
     col=new V(3,7,8)+new V(34,12,3)*Bell(dx/754)*Bell((dy-150+tilt*80)/248);
     col+=mask*(new V(213,162,94)*env+new V(86,102,121)*sheen+new V(150,140,127)*bevel);
     col+=new V(63,31,7)*Bell((dy-106)/6)*Bell((dx+261)/533)*S(3-t);
     break;}
    }
    float v=1.03f-.116f*(vx*vx+vy*vy);
    col=col*v+new V(1.4f,2.2f,2.9f);
    Put((y*W+x)*4,col);
   }
  });
 }
 static void Finish(){
  float opacity=S(f/11f)*S((720-f)/22f);
  if(shot==13)opacity*=S((590-f)/23f);
  if(shot==14)opacity*=S(t*7);
  if(shot==4)opacity*=S((282-f)/5f);
  // A short radial shutter on the fastest camera moves
  float blur=shot switch{1=>.007f,5=>.038f*Exp(-t*5),6=>.033f*Exp(-t*6),7=>.011f,10=>.009f,11=>.031f*u,12=>.017f*u*u,13=>.021f*Exp(-5*t),_=>0};
  if(blur>.002f)Buffer.BlockCopy(frame,0,shutter,0,frame.Length);
  Parallel.For(0,H,y=>{
   int i=y*W*4;
   for(int x=0;x<W;x++,i+=4){
    V color=Get(frame,i);
    if(blur>.002f){
     for(int j=1;j<=5;j++){
      float a=blur*j*.2f;
      color+=Get(shutter,((int)L(y,540,a)*W+(int)L(x,960,a))*4);
     }color/=6;
    }
    float noise=(Hash(i+f*164173)+Hash(i+f*327197)-1)*4;
    Put(i,(color+new V(noise))*opacity);
   }
  });
 }
 static byte[] shutter=new byte[frame.Length];
 static void Main(string[] args){
  using var stream=Console.OpenStandardOutput();int prev=-1;
  int[] list=args.Length==0?Enumerable.Range(0,720).ToArray():args[0]=="test"?new int[]{34,86,114,169,220,267,304,332,359,419,439,467,486,504,545,644}:args.Select(int.Parse).ToArray();
  foreach(int n in list){
   f=n;shot=Array.FindLastIndex(cuts,a=>a.start<=n);c=cuts[shot];
   if(prev!=shot){src=File.ReadAllBytes("work/"+c.name+".bin");prev=shot;Console.Error.WriteLine($"{DateTime.Now:T} {n} {c.name}");}
   t=(n-c.start)/24f;u=(float)(n-c.start)/(cuts[shot+1].start-c.start);
   Expose();Effects();Finish();stream.Write(frame);
  }
 }
}
