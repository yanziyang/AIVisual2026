using System.Diagnostics;
partial class Film {
 static byte[] sky=File.ReadAllBytes("work/sky.bin");
 static V[] pollen;
 static void setup(){
 palette();plumage();grow();
 pollen=Enumerable.Range(0,4100).Select(i=>new V(dice.R(-6,6),dice.R(-1.6f,5.6f),dice.R(0,48))).ToArray();
 }
 void speck(V p,float size,float power,V col){
 if(p.Z<=.15f||p.Z>12)return;
 V q=screen(p);float x=q.X,y=q.Y;
 float r=Min(W*.047f,Max(.98f,size*f/q.Z));
 if(x< -r||x>=W+r||y< -r||y>=H+r)return;
 float inv=1/p.Z;float br=power*S(12,4,p.Z)*S(.15f,.72f,p.Z);
 for(int j=Math.Max(0,(int)(y-r));j<=Math.Min(H-1,y+r);j++)
 for(int i=Math.Max(0,(int)(x-r));i<=Math.Min(W-1,x+r);i++){
 int k=j*W+i;if(depth[k]>inv)continue;float d=(sq(i-x)+sq(j-y))/(r*r);
 if(d<1)color[k]+=col*(br*(.18f*sq(1-d)+.96f*bell(7*d)));
 }
 }
 void background(){
 // A distant, stationary matte beyond the 3D set.
 for(int y=0,k=0;y<H;y++){
 V a=front+up*((H*.5f-y)/f)-right*(W*.5f/f),step=right/f;
 for(int x=0;x<W;x++,k++,a+=step){
 if(depth[k]>0)continue;
 float z=1/a.Z;
 float u=.5f+.327f*a.X*z,v=.48f-.572f*a.Y*z;
 u=1-Abs(1-Abs(u));v=1-Abs(1-Abs(v));
 int i=(int)(u*2047),j=(int)(v*1151);
 int idx=(i+j*2048)*4;
 color[k]=new V(sky[idx+2],sky[idx+1],sky[idx]);
 }}
 }
 void finish(){
 int bw=W/8,bh=H/8;
 V[] glow=new V[bw*bh],tmp=new V[bw*bh];
 for(int y=0,k=0;y<bh*8;y++,k=y*W)
 for(int x=0;x<bw*8;x++,k++){
 V c=color[k];glow[(y>>3)*bw+(x>>3)]+=V.Max(c-new V(143),V.Zero)*(.016f);
 }
 for(int n=0;n<3;n++){
 for(int y=0;y<bh;y++)for(int x=0;x<bw;x++){
 int k=y*bw+x;V s=V.Zero;
 for(int l=-3;l<=3;l++)s+=glow[k+Math.Clamp(l,-x,bw-1-x)];
 tmp[k]=s*.142857f;}
 for(int y=0;y<bh;y++)for(int x=0;x<bw;x++){
 int k=y*bw+x;V s=V.Zero;
 for(int l=-3;l<=3;l++)s+=tmp[k+Math.Clamp(l,-y,bh-1-y)*bw];
 glow[k]=s*.142857f;}
 }
 float fade=S(-.03f,.59f,t)*S(29.99f,29.1f,t);
 float sunlight=(.28f+.07f*Cos(t*2)+.01f*S(24,27,t))*(1-uv);
 V strength=new V(255,187,95)*sunlight;
 V grade=V.Lerp(V.One,new V(.67f,.76f,1.21f),uv*.83f);
 for(int y=0,k=0;y<H;y++){
 float cy=(y-H*.5f)/H,sy=(y-sun.Y)/W;
 for(int x=0;x<W;x++,k++){
 float cx=(x-W*.5f)/W,sx=(x-sun.X)/W;
 int ix=Math.Min(x>>3,bw-2),iy=Math.Min(y>>3,bh-2),h=iy*bw+ix;
 float a=(x&7)*.125f,b=(y&7)*.125f;
 V g=V.Lerp(V.Lerp(glow[h],glow[h+1],a),V.Lerp(glow[h+bw],glow[h+bw+1],a),b);
 float lens=1/(1+32*(sx*sx+sy*sy));
 float vignette=1.045f-.82f*(cx*cx+cy*cy);
 V c=color[k]*grade;
 float defocus=Abs(depth[k]-1/focus);
 if(defocus>.2f&&depth[k]<6){
 int blur=Math.Min(9,(int)(defocus*W*.0018f));
 if(blur>0&&x>blur&&x<W-blur&&y>blur&&y<H-blur){
 int off=blur*W;
 c=(color[k]*4+color[k-off]+color[k+off]+color[k+blur]+color[k-blur]+color[k+off+blur]+color[k+off-blur]+color[k-off+blur]+color[k-off-blur])*grade*(1f/12);
 }}
 c=(c+.39f*g+strength*lens)*(fade*vignette)+new V(3.8f*(hash(x+(int)(t*30),y)-.5f));
 c=V.Clamp(c,V.Zero,new V(255));
 pixels[k*3]=(byte)c.X;pixels[k*3+1]=(byte)c.Y;pixels[k*3+2]=(byte)c.Z;
 }}
 }
 public void render(float seconds){
 t=seconds;camera();Array.Clear(depth);
 foreach(var m in heart)draw(m);
 bill();insects();
 foreach(var m in garden)draw(m);
 background();visitor();
 foreach(var a in pollen){
 V p=a+new V(.27f*Sin(t+a.Z),.19f*Sin(1.4f*t+3*a.X),.13f*Cos(t+a.Y));
 speck(view(p-eye),.0054f+.011f*sq(Sin(a.Y*3)),.52f+.45f*Sin(t*3+a.X*34),new V(310,259,136));}
 if(t>9&&t<15){
 for(int i=0;i<145;i++){
 float clock=t-(i%2==0?11.35f:12.88f)-.34f*hash(i,31);
 if(clock<=0||clock>1.58f)continue;
 float a=3*hash(i,2),r=.17f+hash(i,23)*.11f;
 V center=bloom+new V(r*Cos(a),r*Sin(a),-.23f);
 V pos=center+new V(.36f*Sin(i*12),.33f*Cos(4*i)-.085f*clock,-.32f*hash(i,55))*clock;
 speck(view(pos-eye),.005f*hash(i,19)+.002f,S(0,.08f,clock)*S(1.58f,.81f,clock)*1.55f,new V(325,250,96));
 }}
 finish();
 }
 static void Main(string[] args){
 var sw=Stopwatch.StartNew();setup();
 int width=int.Parse(args[0]);int jobs=int.Parse(args[1]);
 Console.Error.WriteLine($"Set built, {garden.Count} meshes in {sw.Elapsed.TotalSeconds:F1}s");
 if(args[2]=="frames"){
 var film=new Film(width);
 foreach(string s in args.Skip(3)){
 film.render(float.Parse(s));using var file=File.Create("work/f"+s+".ppm");
 file.Write(System.Text.Encoding.ASCII.GetBytes($"P6\n{width} {width*9/16}\n255\n"));file.Write(film.pixels);
 Console.Error.WriteLine($"{s} {sw.Elapsed.TotalSeconds:F2}s");}return;}
 int fps=int.Parse(args[2]),start=int.Parse(args[3]),end=int.Parse(args[4]);
 var pool=Enumerable.Range(0,jobs).Select(i=>new Film(width)).ToArray();
 using Stream output=Console.OpenStandardOutput();
 for(int i=start;i<end;i+=jobs){
 int n=Math.Min(jobs,end-i);
 Parallel.For(0,n,j=>pool[j].render((i+j)/(float)fps));
 for(int j=0;j<n;j++)output.Write(pool[j].pixels);
 if((i-start)%(jobs*6)==0)Console.Error.WriteLine($"{i} {sw.Elapsed.TotalSeconds:F1}s");
 }
 }
}


