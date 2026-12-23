partial class Film {
 static Tex leaf,palm,petal,guide,gold,stem,wing,body,beak,bark;
 static Q green(float u,float v,bool split){
 float x=2*u-1,a=Abs(x),y=v-.19f*a+.053f*a*a+.02f*x;
 float ph=y*14+noise(x*4,v*6)*.29f, edge=ph-Floor(ph);
 float main=bell((edge-.4f)*17),rib=Sin(ph*Tau2);
 float w=.56f+.21f*rib*.55f+.22f*noise(x*8,y*7)+.14f*noise(x*23,v*12)+.04f*Sin(ph*36);
 V col=mix(rgb(0x01273a),rgb(0x12a679),w*.89f+.23f*x);
 col=mix(col,rgb(0xb9ed51),.65f*sq(v)+.09f*x+.27f*main*(1-a)+.09f*Sin(ph*6));
 col*=1-.26f*bell((x-.044f)*20);
 col=mix(col,rgb(0xe6f582),.8f*bell(x*(30+85*v)));
 col+=rgb(0xffee7c)*(.54f*S(.91f,1,a)*(.4f+.6f*v));
 float cut=(split?.45f:.04f)*(.5f+noise(4,Floor(ph)*4));
 float alpha=split&&v>.12f&&v<.93f&&edge<(.04f+.12f*a)*S(1-cut,1,a)?0:1;
 return new Q(col*(.93f+.1f*hash((int)(u*512),(int)(v*512))),alpha);
 }
 static Q silk(float u,float v,bool ultraviolet){
 float x=u*2-1,a=Abs(x),n=noise(x*8,v*4);
 float k=x*(.75f+.25f*v)+.028f*Sin(v*8+x*5)+.011f*n;
 float folds=Sin(k*17+v*4)+.56f*Sin(k*30-3*v)+.17f*Sin(k*73+v*6);
 float fine=noise(k*160,v*9)*.15f+noise(k*57,v*7)*.12f-.13f;
 float line=Pow(.5f+.5f*Cos(26*k+v*2),12);
 float q=v+.08f*folds+.21f*a+.1f*n;
 V deep=rgb(0x4c0735),saffron=rgb(0xffac1e),red=rgb(0xe61147),pink=rgb(0xff6480);
 if(ultraviolet){saffron=rgb(0x47ffe8);deep=rgb(0x1e0351);red=rgb(0x8325d9);pink=rgb(0xff3691);}
 V col=mix(deep,saffron,S(.06f,.43f,q));
 col=mix(col,red,S(.39f,.7f,q));col=mix(col,pink,S(.68f,1.1f,q));
 col+=rgb(ultraviolet?0x59fffa:0xffdc53)*(line*(.4f+.3f*n)*(1-S(.52f,.85f,v))+.26f*bell(x*4)*bell((v-.46f)*6));
 col*=.93f+.126f*folds+fine+.085f*n;
 col=mix(col,rgb(0xffdcaa),.55f*S(.967f,1,v+.013f*Sin(46*x))+.31f*S(.94f,1,a));
 float xx=k*14,yy=v*24;
 float i=Floor(xx),j=Floor(yy),r=hash((int)i,(int)j);
 float dot=sq((xx-i-.24f-r*.5f)*1.4f)+sq(yy-j-.25f-.5f*hash((int)j+33,(int)i));
 if(r>.43f&&v>.28f&&v<.72f-.19f*a)col=mix(col,ultraviolet?rgb(0x95fff4)*1.05f:rgb(0x9f0538),S( .107f*r,.025f*r,dot));
 col*=.96f+.08f*hash((int)(1024*u),(int)(1024*v));
 return new Q(col,1);
 }
 static Q morpho(float u,float v){
 float x=u,y=v*2-1;
 float a=Atan2(y,x),r=Sqrt(x*x+y*y);
 float bound=y<0?1.23f-.28f*sq(a+.65f):.9f-.33f*sq(a-.62f);
 float p=x+.56f*y;
 float edge=Max(r-bound,Max(-p-.04f,-x+.36f*y));
 float lobe=.06f*Sin(a*13)+.02f*Cos(a*44);
 edge=Max(edge,Max((Abs(y)-.91f)+.04f*Sin(22*x),x-.95f+.15f*y)+lobe*.39f);
 edge=Max(edge,-Abs(y+.04f)+.52f*(x-.64f));
 if(edge>0)return new Q(10,14,23,0);
 float vein=Pow(.5f+.5f*Cos(42*a+2*Sin(5*r)),15);
 V col=mix(rgb(0x232391),rgb(0x12f9ff),.52f+.46f*Sin(7*r+2*a)+.2f*noise(u*90,v*60));
 col*=1-.64f*vein;
 col=mix(col,rgb(0x0b1029),Max(S(-.16f,-.11f,edge),S(.25f,.05f,r)));
 if(edge>-.1f&&edge<-.04f&&Cos(38*a)>.6f)col+=rgb(0xffffff)*bell((edge+.069f)*53);
 return new Q(col,1);
 }
 static void palette(){
 leaf=new Tex(512,(u,v)=>green(u,v,false));palm=new Tex(512,(u,v)=>green(u,v,true));
 petal=new Tex(1024,(u,v)=>silk(u,v,false));guide=new Tex(1024,(u,v)=>silk(u,v,true));
 wing=new Tex(512,morpho);
 gold=new Tex(128,(u,v)=>new Q(mix(rgb(0xff7412),rgb(0xffed63),.87f-.6f*sq(2*u-1))*(.8f+.65f*hash((int)(128*u),(int)(128*v))),1));
 stem=new Tex(64,(u,v)=>new Q(mix(rgb(0x032e30),rgb(0xbad63d),.35f+.31f*Sin(6*u)+.18f*v),1));
 body=new Tex(32,(u,v)=>new Q(rgb(0x130e26),1));
 beak=new Tex(512,(u,v)=>{
 float x=2*u-1;
 V c=mix(rgb(0x08091b),rgb(0x264655),.35f+.22f*Sin(x*4)+.24f*(1-v));
 c+=rgb(0xabc8cc)*(.62f*bell((x-.28f)*9)+.3f*bell((x-.27f)*3))*S(1,.3f,v);
 c+=rgb(0xffbe68)*(.98f*bell((x-.91f)*21)+.25f*bell((x+.93f)*22));
 c*=.87f+.15f*noise(x*120,v*11);
 return new Q(c,1);});
 bark=new Tex(512,(u,v)=>{float s=u+.04f*Sin(7*v)+.022f*noise(u*6,v*9);
 float b=noise(s*34,v*2)*.45f+.3f*noise(s*90,v*9)+.25f*noise(s*8,v*4);
 return new Q(mix(rgb(0x0f1930),rgb(0x83613b),b*b)+rgb(0x789d26)*S(.45f,.85f,noise(s*13,v*8))*.58f,1);});
 }
}
