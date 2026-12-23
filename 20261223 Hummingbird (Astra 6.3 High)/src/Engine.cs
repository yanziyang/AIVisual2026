global using V=System.Numerics.Vector3;
global using Q=System.Numerics.Vector4;
global using static System.MathF;
global using static Flora;
using System.Runtime.CompilerServices;

public static class Flora {
 public const float Tau2=2*PI;
 public static V X=V.UnitX,Y=V.UnitY,Z=V.UnitZ;
 public static float sat(float x)=>Math.Clamp(x,0,1);
 public static float smooth(float x)=>sat(x)*sat(x)*(3-2*sat(x));
 public static float S(float a,float b,float x)=>smooth((x-a)/(b-a));
 public static V unit(V a)=>V.Normalize(a);
 public static V mix(V a,V b,float t)=>V.Lerp(a,b,sat(t));
 public static V rgb(int hex)=>new((hex>>16)&255,(hex>>8)&255,hex&255);
 public static float bell(float x)=>Exp(-x*x);
 public static float sq(float x)=>x*x;
 public static float hash(int x,int y){uint n=(uint)(x*7919+y*103123);n=(n^(n>>16))*0x7feb352d;n=(n^(n>>15))*0x846ca68b;return (n^(n>>16))*(1f/4294967296f);}
 public static float noise(float x,float y){int a=(int)Floor(x),b=(int)Floor(y);float u=smooth(x-a),v=smooth(y-b);return (hash(a,b)*(1-u)+hash(a+1,b)*u)*(1-v)+(hash(a,b+1)*(1-u)+hash(a+1,b+1)*u)*v;}
 public static float R(this Random rnd,float a=0,float b=1)=>a+(b-a)*rnd.NextSingle();
}
class Tex {
 public int n;
 public Q[][] level;
 public Tex(int size,Func<float,float,Q> pixel){
 n=size; level=new Q[1+System.Numerics.BitOperations.Log2((uint)n)][];
 Q[] data=level[0]=new Q[n*n];
 Parallel.For(0,n,y=>{for(int x=0;x<n;x++)data[y*n+x]=pixel((x+.5f)/n,(y+.5f)/n);});
 for(int m=1,w=n>>1;w>0;w>>=1,m++){Q[] a=level[m]=new Q[w*w];
 for(int y=0;y<w;y++)for(int x=0;x<w;x++){int k=4*y*w+2*x;a[y*w+x]=(data[k]+data[k+1]+data[k+w*2]+data[k+w*2+1])*.25f;} data=a;}
 }
}
record struct Vert(V p,float u,float v,float l=1);
class Mesh {
 public Tex tex; public V hue,center;public int nx,ny; public Vert[] points;public float radius,wind;
 public Mesh(Tex t,V h,int w,int d,Func<float,float,Vert> gen,float breeze=0) {
 tex=t;hue=h;nx=w;ny=d;wind=breeze;points=new Vert[(w+1)*(d+1)];
 int i=0;for(int y=0;y<=d;y++)for(int x=0;x<=w;x++){var a=gen((float)x/w,(float)y/d);points[i++]=a;center+=a.p;}center/=i;
 foreach(var a in points)radius=Max(radius,(center-a.p).Length());radius+=Abs(wind);
 }
}
partial class Film {
 int W,H;float f,t,uv,sip,focus,roll;V eye,right,up,front,sun;
 V[] color;float[] depth;public byte[] pixels;
 public Film(int w){W=w;H=W*9/16;depth=new float[W*H];color=new V[W*H];pixels=new byte[W*H*3];}
 struct P {public V s;public Q a;public P(V s,Q a){this.s=s;this.a=a;}}
 P[] verts=new P[8192];
 V view(V r)=>new(V.Dot(r,right),V.Dot(r,up),V.Dot(r,front));
 V screen(V v)=>new(W*.5f+f*v.X/v.Z,H*.5f-f*v.Y/v.Z,v.Z);
 P project(P p){float z=1/p.s.Z;return new(screen(p.s),p.a*z);}
 const float Near=.055f;
 P cut(P p,P q){float r=(Near-p.s.Z)/(q.s.Z-p.s.Z);return new(V.Lerp(p.s,q.s,r),Q.Lerp(p.a,q.a,r));}
 void clip(P a,P b,P c) {
 if(a.s.Z<Near&&b.s.Z<Near&&c.s.Z<Near)return;
 if(a.s.Z>=Near&&b.s.Z>=Near&&c.s.Z>=Near){triangle(project(a),project(b),project(c));return;}
 if((a.s.Z<Near)==(b.s.Z<Near))(a,c)=(c,a);else if((a.s.Z<Near)==(c.s.Z<Near))(a,b)=(b,a);
 P d=project(cut(a,b)),e=project(cut(a,c));
 if(a.s.Z>=Near)triangle(project(a),d,e);else{triangle(project(b),d,e);triangle(project(b),project(c),e);}
 }
 bool translucent;Tex tex; Q tint,haze;float mist;
 void draw(Mesh m,bool hand=false){
 V c=view(m.center-eye);float r=m.radius;
 if(!hand && (c.Z+r<Near||c.Z-r>25||Abs(c.X)>c.Z*W*.5f/f+1.55f*r||Abs(c.Y)>c.Z*H*.5f/f+1.25f*r))return;
 if(!hand&&r*f<1.5f*c.Z)return;
 tex=m.tex;mist=hand?0:1-Exp(-.045f*Max(0,c.Z-1.5f)-.012f*sq(Max(0,c.Z-12)));
 haze=new Q(mix(rgb(0x78cdba),rgb(0xffdda4),S(-6,6,c.X)*.73f+S(5,20,c.Z)*.25f)*mist,0);
 tint=new Q(m.hue*(1-mist),0);
 float gust=m.wind==0?0:m.wind*(.75f*Sin(2*t+c.X*.71f+m.center.Z)+.25f*Sin(3.4f*t+c.Y));
 bool near=c.Z-r<Near;
 for(int i=0;i<m.points.Length;i++){
 var v=m.points[i];V pos=v.p-eye;pos.X+=gust*v.v;pos.Y+=gust*v.v*.35f;
 V s=view(pos);var p=new P(s,new Q(v.u,v.v,v.l,1));verts[i]=near?p:project(p);
 }
 int w=m.nx+1;
 for(int y=0,i=0;y<m.ny;y++,i++)for(int x=0;x<m.nx;x++,i++){
 var a=verts[i];var b=verts[i+1];var d=verts[i+w];var e=verts[i+w+1];
 if(near){clip(a,b,d);clip(d,b,e);}else{triangle(a,b,d);triangle(d,b,e);}
 }
 }
 void triangle(P a,P b,P c){
 if(a.s.Y>b.s.Y)(a,b)=(b,a);if(b.s.Y>c.s.Y)(b,c)=(c,b);if(a.s.Y>b.s.Y)(b,a)=(a,b);
 int top=Math.Max(0,(int)Ceiling(a.s.Y)),bot=Math.Min(H,(int)Ceiling(c.s.Y));
 if(top>=bot||Max(a.s.X,Max(b.s.X,c.s.X))<0||Min(a.s.X,Min(b.s.X,c.s.X))>=W)return;
 float bx=b.s.X-a.s.X,by=b.s.Y-a.s.Y,cx=c.s.X-a.s.X,cy=c.s.Y-a.s.Y;
 float det=bx*cy-cx*by;if(Abs(det)<.001f)return;
 Q dx=((b.a-a.a)*cy-(c.a-a.a)*by)/det,dy=((c.a-a.a)*bx-(b.a-a.a)*cx)/det;
 float scale=tex.n*3/(a.a.W+b.a.W+c.a.W);
 float uc=(a.a.X+b.a.X+c.a.X)/(a.a.W+b.a.W+c.a.W),vc=(a.a.Y+b.a.Y+c.a.Y)/(a.a.W+b.a.W+c.a.W);
 float footprint=Max(Max(Abs(dx.X-uc*dx.W),Abs(dy.X-uc*dy.W)),Max(Abs(dx.Y-vc*dx.W),Abs(dy.Y-vc*dy.W)))*scale;
 int mip=Math.Clamp((int)(Log2(Max(1,footprint))+.22f),0,tex.level.Length-1);
 var data=tex.level[mip];int size=tex.n>>mip,last=size-1;
 float slope=cx/cy,slope1=by==0?0:bx/by,slope2=cy==by?0:(cx-bx)/(cy-by);
 for(int y=top;y<bot;y++){
 float x0=a.s.X+slope*(y-a.s.Y),x1=y<b.s.Y?a.s.X+slope1*(y-a.s.Y):b.s.X+slope2*(y-b.s.Y);
 int left=Math.Max(0,(int)Ceiling(Min(x0,x1))),rightEdge=Math.Min(W,(int)Ceiling(Max(x0,x1)));
 Q attr=a.a+dy*(y-a.s.Y)+dx*(left-a.s.X);
 for(int x=left,k=y*W+x;x<rightEdge;x++,k++,attr+=dx){
 if(attr.W<=depth[k])continue;
 float z=1/attr.W;
 float u=sat(attr.X*z)*last,v=sat(attr.Y*z)*last;
 int ix=(int)u,iy=(int)v,ii=iy*size+ix;
 Q px=data[ii];
 if(size>1){int j=ix==last?ii:ii+1,h=iy==last?0:size;
 px=Q.Lerp(Q.Lerp(px,data[j],u-ix),Q.Lerp(data[ii+h],data[j+h],u-ix),v-iy);}
 if(tex==petal && uv>.001f && mist==0){ Q alt=guide.level[mip][ii]; px=Q.Lerp(px,alt,uv); } if(px.W<.45f)continue;
 Q col=px*tint*(attr.Z*z)+haze;V shaded=new V(col.X,col.Y,col.Z);if(tex==quill && translucent){color[k]=V.Lerp(color[k],shaded,.17f);}else{depth[k]=attr.W;color[k]=shaded;}
 }
 }
 }
}


