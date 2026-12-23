partial class Film {
 // seconds, x y z, heading, elevation and bank (radians)
 static float[][] track={
 [0,-.1f,.42f,0,.065f,.08f,0],[1.85f,.27f,.63f,1.74f,.03f,.022f,-.04f],
 [3.7f,.17f,.18f,4.46f,-.20f,-.08f,.14f],[5.2f,-.62f,-.14f,7.4f,-.015f,.015f,-.1f],
 [6.8f,-.29f,.37f,10.73f,.267f,-.034f,-.118f],
 [8.35f,.32f,.24f,12.94f,.179f,.012f,.062f],
 [9.7f,.74f,.14f,13.62f,-.01f,.057f,.01f],
 [10.75f,.72f,.121f,13.67f,0,.08f,-.016f],
 [11.65f,.72f,.142f,14.17f,0,.053f,0],
 [12.3f,.72f,.134f,14.11f,0,.06f,.018f],
 [13.12f,.72f,.146f,14.22f,0,.05f,0],
 [13.74f,.72f,.15f,14.19f,0,.055f,-.01f],
 [15.05f,.43f,.26f,13.12f,.113f,-.02f,.075f],
 [16.04f,-.97f,.38f,13.29f,.21f,-.044f,.17f],
 [17.24f,-1.3f,.06f,15.92f,.028f,-.08f,.05f],
 [18.8f,-.88f,-.17f,19.65f,.36f,.015f,-.19f],
 [20.35f,.27f,.17f,22.8f,.23f,.065f,-.064f],
 [21.6f,.71f,.48f,25.06f,-.13f,.014f,.22f],
 [23.31f,-.49f,.16f,28.7f,-.38f,-.02f,.106f],
 [24.58f,-1.05f,.36f,31.31f,.028f,.121f,-.189f],
 [26.2f,-.07f,1.03f,35.65f,.237f,.11f,-.075f],
 [27.97f,.97f,2.87f,39.83f,.248f,-.08f,.038f],
 [30,1.35f,3.83f,42.5f,.159f,-.044f,0]};
 static float channel(float time,int j){
 int i=0;while(i<track.Length-2&&track[i+1][0]<time)i++;
 var a=track[MaxI(0,i-1)];var b=track[i];var c=track[i+1];var d=track[Math.Min(i+2,track.Length-1)];
 float dt=c[0]-b[0],u=sat((time-b[0])/dt);
 float m=(c[j]-a[j])/(c[0]-a[0])*dt,n=(d[j]-b[j])/(d[0]-b[0])*dt;
 return b[j]+(c[j]-b[j])*smooth(u)+u*(1-u)*(m*(1-u)-n*u);
 }
 static int MaxI(int a,int b)=>Math.Max(a,b);
 static V path(float t)=>new(channel(t,1),channel(t,2),channel(t,3));
 void camera(){
 sip=S(9,11,t)*S(15,13.7f,t);uv=S(8.3f,9.85f,t)*S(14.65f,13.33f,t);
 if(Environment.GetEnvironmentVariable("FLIGHT_PIGMENT")=="base")uv=0;
 eye=path(t)+new V(.017f*Sin(4*t),.012f*Sin(5.7f*t)+.004f*Sin(14*t),.012f*Sin(5*t))*(1-.75f*sip);
 float yaw=channel(t,4)+.006f*Sin(t*3.8f),pitch=channel(t,5)+.004f*Cos(6*t);
 roll=channel(t,6)+.006f*Sin(t*6);
 front=new V(Sin(yaw)*Cos(pitch),Sin(pitch),Cos(yaw)*Cos(pitch));
 V w=unit(V.Cross(Y,front));right=w*Cos(roll)+V.Cross(front,w)*Sin(roll);up=V.Cross(front,right);
 f=W*(.626f+.033f*Sin(t*1.07f)-.089f*sip+.046f*S(24,30,t));
 focus=(1-S(7,9,t)*S(16,14,t))*3.6f+S(7,9,t)*S(16,14,t)*(bloom-eye).Length()+S(25,28,t)*80;
 sun=screen(view(new V(.39f,.292f,1)));
 }
 void insects(){
 for(int j=0;j<5;j++){
 float start=j==0?-.2f:15.18f+j*.42f,end=j==0?7.72f:23.8f+j*.49f;
 if(t<start||t>end)continue;
 float age=t-start,p=age*2.7f+j*3.7f;
 float scale=j==0?.203f:(j==1?.219f:.125f);
 float x=.62f*Sin(p*1.19f)+.2f*Sin(p*.57f)+2.91f*S(end-1.32f,end,t)-2.4f*S(start+.88f,start,t);
 V center=path(t)+(j==0?.84f:1.21f)*front*2+right*x+up*(.29f*Cos(p*1.4f)+.27f+.58f*S(end-1,end,t))+Z*(.43f*Cos(p*.64f)+(j>1?j*.51f:0));
 V axis=unit(front+Y*(.47f*Sin(p*2)-.18f)+X*.26f*Cos(p));
 V horiz=unit(V.Cross(Y,axis));V back=unit(V.Cross(axis,horiz));
 draw(tube(center-axis*.44f*scale,center+axis*.34f*scale,back*.045f*scale,.018f*scale,.05f*scale,body,white),true);
 foreach(float s in new[]{-1f,1f}){
 float th=.34f+1.04f*Sin(31*t+2.9f*Sin(4*t)+j)+s*.38f*Sin(p);
 V span=horiz*Cos(th)*s+back*Sin(th);
 draw(new Mesh(wing,white,9,8,(u,v)=>{
 float q=v*2-1;
 V pos=center+scale*(span*u+(axis*.64f+back*.39f)*(-q)+back*.11f*sq(q));
 return new(pos,u,v,1.06f+.38f*Cos(th+.28f*s));}),true);
 draw(tube(center+axis*.31f*scale,center+(axis*.65f+horiz*s*.14f+back*.24f)*scale,back*.04f*scale,.009f*scale,.005f*scale,body,white,3,3),true);
 }
 }
 }
 void bill(){
 float offset=.008f*Sin(5*t)*(1-sip*.85f);
 float incline=.193f-.14f*S(8,11.7f,t)*S(15,13.8f,t)+.009f*Sin(6.1f*t)*(1-sip);
 float tip=.35f+.48f*sip;
 V point=eye+front*tip+right*offset-up*incline*tip;
 draw(new Mesh(beak,white,16,22,(u,v)=>{
 float x=2*u-1;
 V a=V.Lerp(eye+front*.073f-up*.118f,point,v);
 a+=up*(.019f*4*v*(1-v)+.004f*(1-x*x)*(1-v));
 return new(a+right*((.013f*(1-v)*(.94f-.22f*v)+.00052f)*x),u,v);
 }),true);
 }
}

