partial class Film {
 static List<Mesh> garden=new(),heart=new();
 static V bloom=new(.72f,.14f,15);
 static V white=V.One;
 static Random dice=new(837);
 static float lane(float z)=>z<12?-.12f+.5f*Sin(z*.62f):z<19?-1.16f:-.24f+.96f*Sin((z-21)*.43f);
 static Mesh blade(V p,V d,float width,float arc,float twist,V hue,bool split=false,int n=9){
 V cross=unit(V.Cross(d,new V(.2f,.4f,1)));
 V side=unit(V.Cross(cross,d));
 V normal=unit(d);
 float seed=p.X+p.Z;
 return new Mesh(split?palm:leaf,hue,4,n,(u,v)=>{
 float x=u*2-1,theta=twist+.6f*v*Sin(seed);
 V w=cross*Cos(theta)+side*Sin(theta),b=side*Cos(theta)-cross*Sin(theta);
 float span=width*Pow(Max(.0005f,Sin(PI*Pow(v,.86f))),.81f);
 V pos=p+d*v+Y*(arc*4*v*(1-v))+span*(w*x+b*(.36f*Abs(x)+.08f*Sin(14*v+seed)*sq(x)));
 return new(pos,u,v,.75f+.32f*v+.13f*x*Cos(theta));
 },.034f*d.Length());
 }
 static Mesh tube(V a,V b,V bend,float r,float end,Tex tex,V hue,int n=7,int sides=5){
 V axis=unit(b-a),side=unit(V.Cross(axis,new V(.2f,.07f,1))),outward=V.Cross(axis,side);
 return new Mesh(tex,hue,sides,n,(u,v)=>{
 float k=u*Tau2;V dr=side*Cos(k)+outward*Sin(k);
 return new(a+(b-a)*v+bend*(4*v*(1-v))+dr*(r+(end-r)*v),u,v,.68f+.46f*V.Dot(dr,new V(.8f,.6f,-.26f)));
 });
 }
 static Mesh berry(V p,V axis,float r,Tex tex,V hue,int n=9){
 V d=unit(axis),w=unit(V.Cross(d,new V(.1f,.3f,1))),b=V.Cross(w,d);
 return new Mesh(tex,hue,n,6,(u,v)=>{
 V a=(w*Cos(Tau2*u)+b*Sin(Tau2*u))*Sin(PI*v);
 return new(p+axis*Cos(PI*v)+a*r,u,v,.89f+.32f*a.X+.29f*a.Y-.23f*a.Z);
 });
 }
 static void flower(V p,float r,V dir,V hue,bool hero=false){
 var list=hero?heart:garden;
 V normal=unit(dir),w=unit(V.Cross(normal,Y)),b=V.Cross(w,normal);
 V baseP=p-normal*(r*.53f),root=new(baseP.X+.24f*Sin(p.Z*8),-1.9f,baseP.Z+.1f);
 list.Add(tube(root,baseP,w*.15f,r*.078f,r*.05f,stem,white,6,6));
 if(hero)for(int j=0;j<6;j++){
 float a=j*2.4f;list.Add(blade(baseP-Y*(.76f+j*.19f),new V(Cos(a)*1.43f,.3f,Sin(a)),.43f,.22f,.41f,white,true));
 }
 int count=hero?6:5;
 for(int i=0;i<count;i++){
 float theta=i*Tau2/count+.25f+Sin(p.X*16)*.24f;
 V ray=w*Cos(theta)+b*Sin(theta),side=b*Cos(theta)-w*Sin(theta);
 float len=1+.095f*Cos(31.9f*theta);
 list.Add(new Mesh(petal,hue,hero?36:7,hero?35:7,(u,v)=>{
 float x=2*u-1,phase=theta*7+12*v;
 float radius=.047f+.92f*Pow(v,1.85f)*len*(1-.29f*x*x)+.014f*Sin(13*x+theta)*v*v*v;
 float span=(.046f+.70f*v*v)*(1.02f-.35f*Pow(v,9))*(6f/count);
 float curl=-.49f+1.16f*v-.56f*Pow(v,5)+.08f*Sin(theta*3.5f)*v+.085f*x*v+
  (.083f*x*x+.041f*Sin(9*x+phase*.48f)+.022f*Sin(20*x+theta))*v*v+.034f*(i%2)*v;
 V a=p+r*(ray*radius+side*(span*x)+normal*curl);
 return new(a,u,v,(.55f+.58f*S(.03f,.51f,v))*(.93f+.105f*Sin(theta)+.085f*Cos(9*x+phase*.48f)-.12f*sq(x)));
 }));
 }
 if(hero){
 list.Add(berry(p+Z*.325f,Z*.046f,.085f,body,new V(2,1.1f,1.4f)));
 list.Add(berry(p+Z*.282f,Z*.021f,.043f,gold,new V(.91f,.52f,.6f)));
 }
 int stamens=hero?9:2;
 for(int i=0;i<stamens;i++){
 float th=.31f+2.58f*i/(stamens-1),s=.25f+.11f*Sin(4*i);
 V ray=w*Cos(th)+b*Sin(th);
 V tip=p+r*(normal*(.29f+.104f*Sin(7.4f*i))+ray*s);
 list.Add(tube(p-normal*.29f*r+ray*.07f*r,tip,-ray*.06f*r,r*.015f,r*.009f,gold,white,hero?10:2,hero?6:3));
 list.Add(berry(tip,(ray+w*.31f)*.055f*r,.027f*r,gold,white));
 if(hero)for(int j=0;j<13;j++){
 V dust=tip+r*(ray*dice.R(-.053f,.061f)+b*dice.R(-.022f,.028f)+w*dice.R(-.025f,.026f)+normal*.018f);
 list.Add(berry(dust,Y*r*.005f,r*dice.R(.003f,.008f),gold,white*1.2f,5));}
 }
 }
 static void grow(){
 flower(bloom,.71f,-Z,white,true);
 V[] dyes={white,new(1.2f,2.32f,.38f),new(.81f,.6f,1.52f),new(1,1.26f,1.1f),new(1.15f,1.04f,.42f)};
 for(int i=0;i<150;i++){
 float z=dice.R(-1,36),x=dice.R(-5.8f,5.8f);
 if(z>12&&z<17&&Abs(x)<1.8f)continue;
 if(Abs(x-lane(z))<1.1f)continue;
 float r=dice.R(.135f,.493f);
 float y=dice.R(-1.2f,1.04f);
 for(int j=0;j<2;j++){
 flower(new(x+.42f*j,y-.55f*j,z+.34f*j),r*(1-.3f*j),new V(dice.R(-1,1)-.28f*x,dice.R(.1f,1),-1),dyes[dice.Next(dyes.Length)]);
 }}
 for(int i=0;i<540;i++){
 float z=dice.R(-1,38),x=dice.R(-7,7);
 float h=Abs(x-lane(z))<1.25f||z>12&&z<17&&Abs(x)<2?.57f:dice.R(.75f,2.5f);
 V root=new(x,-1.74f,z);
 float light=dice.R(.52f,1.37f);
 for(int j=0;j<8;j++){
 float a=j*2.4f+z,len=dice.R(.41f,1.54f);
 V d=new(Cos(a)*len,h*dice.R(.23f,1.11f),Sin(a)*len);
 if(Abs(x+d.X-lane(z+d.Z))<.98f)d.Y=Min(d.Y,.65f);
 garden.Add(blade(root,d,dice.R(.14f,.41f),dice.R(.09f,.42f),dice.R(-1.45f,1.45f),new V(dice.R(.61f,1.27f),1,dice.R(.7f,1.38f))*light,j%3==1,7));
 }}
 // Lofted branches, trailing vines and broad leaves hang over the route.
 for(int i=0;i<48;i++){
 int s=i%2==0?1:-1;
 float z=i*.69f+.75f,x=s*dice.R(3.1f,7.3f),r=dice.R(.21f,.66f);
 V root=new(x,-2.1f,z),top=new(x+s*dice.R(-1.5f,1.5f),8,z+1);
 garden.Add(tube(root,top,X*s*.51f,r,r*.62f,bark,white,9,9));
 float y=dice.R(2.14f,5.3f);
 V a=new(x+s*.41f,y-.7f,z+.32f),end=new(dice.R(-1,1),y+.46f,z+.87f);
 garden.Add(tube(a,end,.51f*Y,r*.63f,.023f,bark,white));
 for(int j=0;j<20;j++){
 V start=V.Lerp(a,end,j/20f)+Y*(.51f*4*j/20*(1-j/20f));
 float k=j*2.4f+z;
 float l=dice.R(.4f,1.83f);
 garden.Add(blade(start,new V(l*Cos(k),dice.R(-.86f,1.15f),l*Sin(k)),dice.R(.18f,.49f),.22f,dice.R(-1.46f,1.46f),new V(.91f,1.04f,1.13f)*dice.R(.37f,1.18f),true));
 if(j%7==0){
 V low=start-Y*(Abs(start.X-lane(z))>1.42f?dice.R(1,3.5f):.8f);
 garden.Add(tube(start,low,X*.09f,.018f,.006f,stem,white,6,3));
 for(int m=0;m<10;m++){
 V baseP=V.Lerp(start,low,m*.1f)+X*(.09f*4*m*.1f*(1-m*.1f));
 garden.Add(blade(baseP,new V(.24f*Cos(m*3),-.33f,.28f*Sin(m*3)),.085f,.07f,.22f,white*.88f,false,4));
 }}
 }}
 for(int i=0;i<115;i++){
 float z=dice.R(0,35),x=lane(z)+dice.R(-2.5f,2.5f);
 if(z>12&&z<16)continue;
 float y=dice.R(-1.07f,-.72f);
 V dye=dyes[i%dyes.Length];
 for(int j=0;j<4;j++){
 V pos=new V(x+dice.R(-.25f,.25f),y+dice.R(-.2f,.17f),z+dice.R(-.3f,.3f));
 flower(pos,dice.R(.054f,.12f),new V(dice.R(-.51f,.51f),dice.R(.48f,1),-.59f),dye);
 }}
 foreach(var m in garden){
 if(m.tex!=leaf&&m.tex!=palm&&m.tex!=bark)continue;
 for(int i=0;i<m.points.Length;i++){
 var a=m.points[i];V p=a.p;
 float u=p.X-.54f*p.Y,v=p.Z-.84f*p.Y;
 float light=noise(u*1.13f,v*1.13f)*.68f+noise(u*3.65f,v*3.65f)*.32f;
 a.l*=(.45f+.88f*S(.33f,.72f,light))*(.64f+.4f*S(-1.6f,.31f,p.Y));
 m.points[i]=a;
 }
 m.hue*=new V(.86f,.94f,1.07f);}
 garden.Add(new Mesh(leaf,new V(.21f,.33f,.49f),12,36,(u,v)=>new(new V((u-.5f)*25,-1.56f,v*40-2),u,v)));
 }
}
