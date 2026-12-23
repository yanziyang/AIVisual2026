partial class Film {
 static Tex feathers,quill,eyeTex;
 static void plumage(){
 feathers=new Tex(512,(u,v)=>{
 float x=u*23,y=v*15;
 float row=Floor(y);x+=row*.5f;
 float k=y-row+.78f*sq(2*(x-Floor(x))-1);
 float l=.69f+.21f*Cos(k*4)+.21f*hash((int)x,(int)row)+.06f*Sin(300*u+92*v);
 return new Q(new V(246,251,251)*l,1);});
 quill=new Tex(128,(u,v)=>new Q(mix(rgb(0x151836),rgb(0x746785),u+.18f*Sin(u*PI*13))*(.88f+.7f*bell((u-.5f)*29)+.22f*v),1));
 eyeTex=new Tex(128,(u,v)=>new Q(rgb(0x050615)+rgb(0x254848)*bell((v-.22f)*7),1));
 }
 void visitor(){
 if(t<24.53f||t>29.25f)return;
 float a=t-24.53f;
 float x=1.26f-.94f*S(0,1.38f,a)-.11f*S(1.48f,2.36f,a)+.043f*Sin(5*a)-1.53f*S(2.83f,4.7f,a);
 float y=.061f+.07f*Sin(2.69f*a)+.012f*Sin(7*a)+.009f*Sin(15*a)+.15f*S(2.75f,4.58f,a);
 float size=(.77f+.3f*S(.21f,1.49f,a))*(1-.57f*S(2.86f,4.67f,a));
 V o=eye+front*2+right*x*2+up*y*2;
 float tilt=.42f+.54f*S(.38f,1.43f,a)-.73f*S(2.78f,3.64f,a)+.042f*Sin(10*a);
 V toward=-right*Cos(tilt)+up*Sin(tilt),dorsal=up*Cos(tilt)+right*Sin(tilt);
 V head=o+.147f*size*toward;
 V cast(V p)=>p*size;
 void oval(V p,V length,V width,V across,Tex tex,int dye,int n=24){
 draw(new Mesh(tex,rgb(dye)/255,n,n/2,(u,v)=>{
 V normal=unit(length)*Cos(PI*v)+(unit(width)*Cos(u*Tau2)+unit(across)*Sin(u*Tau2))*Sin(PI*v);
 V pt=p+cast(length*Cos(PI*v)+(width*Cos(u*Tau2)+across*Sin(u*Tau2))*Sin(PI*v));
 float l=.78f+.32f*V.Dot(normal,up)+.21f*V.Dot(normal,right)-.19f*V.Dot(normal,front)+.54f*Pow(1-Abs(V.Dot(normal,front)),5);
 return new(pt,u,v,l);
 }),true);}
 // Long rectrices spread behind the rump.
 for(int i=-3;i<=3;i++){
 V dir=-toward+dorsal*i*.079f;
 oval(o+cast(dir*.244f),dir*(.155f+.012f*Abs(i)),dorsal*.018f,front*.013f,quill,0x89edff,14);}
 void wings(int sign){
 V pivot=o+cast(dorsal*.058f+toward*.055f+front*sign*.038f);
 translucent=true;float phase=Tau2*42.7f*t;
 for(int sample=-3;sample<=3;sample++){
 float ang=phase+sample*.312f;
 float h=.71f+Sin(ang)*.97f;
 V dir=dorsal*Sin(h)-toward*Cos(h)+front*(sign*(.62f+.24f*Cos(ang)));
 V ortho=dorsal*Cos(h)+toward*Sin(h);
 for(int j=0;j<10;j++){
 float r=j/9f;
 V d=dir-ortho*(r*.57f)+front*(sign*.17f*r);
 float length=.438f-.16f*r*r;
 V tip=d*length;
 draw(new Mesh(quill,new V(1.15f,1.3f,1.41f),3,7,(u,v)=>{
 float w=(u-.5f)*.049f*Pow(Max(.001f,Sin(PI*v)),.43f);
 V p=tip*v+ortho*(w+.05f*Sin(PI*v))+front*(sign*.044f*Sin(PI*v));
 return new(pivot+cast(p),u,v,.68f+.44f*v);
 }),true);
 }}translucent=false;
 }
 wings(1);
 oval(o,toward*.196f,dorsal*.092f,front*.083f,feathers,0x087b69,46);
 oval(o-cast(dorsal*.041f),toward*.134f,dorsal*.061f,front*.074f,feathers,0xbfdfad);
 oval(head,toward*.105f,dorsal*.089f,front*.085f,feathers,0x12a082,38);
 oval(head-cast(dorsal*.061f+toward*.036f),toward*.098f,dorsal*.052f,front*.072f,feathers,0xfa205a,36);
 oval(head+cast(dorsal*.021f-front*.066f-toward*.038f),toward*.041f,dorsal*.014f,front*.013f,feathers,0xf4ffd8);
 V gaze=head+cast(-front*.082f+toward*.027f);
 oval(gaze,up*.02f,right*.02f,front*.009f,eyeTex,0xffffff);
 oval(gaze+cast(-front*.009f+up*.006f+right*.004f),up*.005f,right*.005f,front*.003f,gold,0xffffff,10);
 V basePoint=head+cast(-right*.053f+up*.023f);
 draw(tube(basePoint,basePoint+cast(-right*.273f+up*(.018f*Sin(6.4f*a)-.021f)),up*.006f,.012f*size,.0009f*size,body,white,10,7),true);
 wings(-1);
 }
}

