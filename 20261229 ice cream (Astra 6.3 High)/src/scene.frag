#version 430
in vec3 P,N,D;
uniform vec3 eye,lightdir;
uniform mat4 light;
uniform sampler2DShadow sm;
uniform sampler3D grain;
uniform sampler2D support;
uniform int mode;
out vec4 color;
const vec3 ivory=vec3(.924,.926,.844);
const vec3 key=vec3(.377,.282,.882);
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float pow5(float x){return sq(sq(x))*x;}
float noise(vec3 x){return textureLod(grain,x/96.,0.).r;}
vec3 rough(vec3 x){return textureLod(grain,x/96.,0.).rgb-.5;}
float rect(vec2 p,vec2 box,float b){
 vec2 d=abs(p)-box;
 return 1.-smoothstep(-b,b,max(d.x,d.y));
}
vec3 studio(vec3 p,vec3 r,float b){
 // Reflected solids and large luminous panels above the food counter.
 vec3 c=mix(vec3(.045,.03,.032),vec3(.23,.256,.286),smoothstep(-.14,.58,r.z));
 c+=vec3(.3,.27,.24)*(1.-smoothstep(-.8,-.24,r.z));
 if(r.z>0.04){
   vec2 q=r.xy/max(.04,r.z)+p.xy*.028;
   vec2 q1=mat2(.94,.342,-.342,.94)*q;
   c+=vec3(5.9,5.76,5.65)*rect(q1-vec2(.20,.54),vec2(.51,.19),b+.034);
   c+=vec3(3.3,3.55,4.2)*rect(q1-vec2(-.82,-.18),vec2(.086,.67),b+.024);
   c+=vec3(9.,8.2,6.9)*rect(q1-vec2(.88,-.51),vec2(.057,.33),b+.019);
   c+=vec3(2.05,1.86,1.76)*rect(q1-vec2(-.43,1.2),vec2(.65,.083),b+.027);
   c+=vec3(13.,11.85,9.55)*exp(-dot(q-vec2(.58,.16),q-vec2(.58,.16))/(.0046+b*b));
 }
 vec2 l=r.zy/max(.08,-r.x)+p.zy*.018;
 c+=vec3(.72,.76,.82)*rect(l-vec2(.43,-.36),vec2(.39,.34),b+.08)*smoothstep(.05,.4,-r.x);
 c+=vec3(.87,.765,.635)*rect(r.xz-vec2(-.36,.23),vec2(.134,.35),b+.06)*smoothstep(.55,.8,r.y);
 return c;
}
float shadow(vec3 p,vec3 n){
 vec3 q=(light*vec4(p+n*.012,1.)).xyz*.5+.5;
 return texture(sm,q-vec3(0,0,.000071));
}
vec3 steel(vec3 p,vec3 n,vec3 V,float table){
 vec3 cell=rough(p*.63)+.38*rough(p*3.1);
 vec3 micro=rough(p*32.);
 vec3 br=rough(vec3(p.xy*3.,p.z*132.));
 float hair=noise(vec3(.22*p.x,p.y*114.,p.z*.14));
 vec3 normal=normalize(n+cell*.085+micro*.026+br*.023);
 vec3 R=reflect(-V,normal);
 float f=pow5(1.-sat(dot(normal,V)));
 float rim=smoothstep(9.72,10.,p.z);
 float blur=.225-.14*rim+.08*table;
 vec3 env=studio(p,R,blur);
 vec3 w=abs(n);
 float sc=noise(vec3((p.x+p.y)*.085,p.z*190.,.5));
 vec3 reflection=vec3(.05,.055,.062);
 if(table>.5){
   float edge=length(max(vec2(0),abs(p.xy)-vec2(11.,4.2)))-2.1;
   float glow=smoothstep(.5,11.,edge);
   float spot=exp(-.015*dot(p.xy-vec2(-5,18),p.xy-vec2(-5,18)));
   reflection=(vec3(.131,.146,.149)+env*.146+spot*vec3(.62,.563,.45))*(.24+.76*glow);
   reflection+=.011*(hair-.5)+.014*cell.g+.02*micro.z;
   reflection*=.76+.24*smoothstep(-12.,9.,p.y);
   if(p.z>3.)reflection=reflection*1.36+.18*smoothstep(-24.,-11.,p.x);
 }else{
   vec2 local=abs(p.xy)-vec2(11.44,4.2);
   bool inside=dot(n.xy,p.xy)<-.5 && p.z<10.;
   if(inside){
     float h=p.z;
     vec3 q=p+R*(2.05+cell.x*.52);
     float top=textureLod(support,q.xy/32.+.5,5.).x;
     float food=(1.-smoothstep(top-1.,top+1.,q.z))*smoothstep(.13,.94,dot(n.xy,R.xy));
     vec3 wall=mix(vec3(.026,.03,.037),vec3(.49,.48,.46),smoothstep(-.18,.3,R.z));
     wall+=vec3(.143,.139,.135)*smoothstep(-.1,.31,cos(p.x*.93+p.y*1.11+p.z*.27+cell.z*1.86+sin(p.z+p.x)*.36));
     wall+=smoothstep(.28,.72,R.z)*env*.31;
     wall*=.7+.3*smoothstep(.02,.21,abs(.76*sin(p.x*.71+p.y*1.23+.25*sin(p.z*.65))+cell.x*.42));
     wall+=.34*vec3(.79,.72,.61)*(1.-smoothstep(0.,.28,abs(R.x+.22)));
     reflection=mix(wall,ivory*(.25+.36*sat(h/10.)),food)*(.35+.65*smoothstep(4.,10.,p.z));
   }else{
     reflection=env*.45+vec3(.045,.048,.05);
     reflection*=.65+.35*smoothstep(1.,11.,p.z);
     reflection*=mix(.36,1.,smoothstep(-.28,.20,R.z)+.0);
     reflection+=vec3(.045,.043,.042)*max(0.,-n.y);
     reflection+=.073*exp(-.3*sq(p.x-5.))*max(0.,-n.y);
     reflection*=1.-.65*rect(R.xy-vec2(-.25,-.76),vec2(.17,.45),.11);
   }
   reflection=mix(reflection,env*.33+vec3(.28,.276,.272),rim*sat(n.z*1.4));
   reflection+=vec3(.19)*f;
   float area=smoothstep(-.18,.25,.45*sin(p.x*.91+p.y*.47)+.32*sin(p.y*4.6)+.15*cell.g+.1*micro.r);
   reflection*=1.-rim*(.13*area+.065*hair);
   // Intermittent linear scratches and handling traces on the flange.
   float scratches=noise(vec3(p.x*.26,p.y*52.+.19*p.x,p.z*2.3));
   reflection+=rim*max(0.,scratches-.72)*.63;
   float smudge=smoothstep(.31,.48,cell.y+.21*micro.z);
   reflection*=1.-smudge*.116;
 }
 return max(vec3(0),reflection*(.94+.15*sc+.136*micro.y+.08*cell.x));
}
void main(){
 vec3 V=normalize(eye-P);
 vec3 n=normalize(N);
 if(dot(n,V)<0.) n=-n;
 int m=int(D.x+.5);
 vec3 result;
 if(m==1){
   float visibility=clamp(D.z,0.,1.),k=clamp(D.y,0.,1.);
   vec3 q=P*vec3(.66,1.,1.);
   float ice=noise(q*58.);
   vec3 fleck=rough(q*26.);
   vec3 norm=normalize(n+rough(q*8.)*.105+fleck*.139+rough(q*63.)*.092);
   float nl=dot(norm,key);
   float front=dot(norm,vec3(-.56,-.64,.47));
   float back=dot(norm,vec3(.69,.44,.52));
   float a=shadow(P,n);
   // Warmer diffusion through occluded folds, ivory frost and a damp sheen at glancing angles.
   vec3 ambient=mix(vec3(.17,.132,.086),vec3(.30,.28,.26),visibility);
   ambient+=vec3(.215,.21,.196)*visibility+vec3(.072,.087,.12)*(.5+.5*front);
   vec3 diffuse=ambient+vec3(.457,.454,.446)*max(0.,.28+.72*nl)*(.33+.67*k)+.064*max(0.,back);
   diffuse*=mix(vec3(.56,.46,.376),vec3(1.),visibility);
   diffuse*=mix(vec3(.29,.23,.19),vec3(1.),a);
   result=ivory*diffuse;
   result*=.973+ice*.046+fleck.g*.039;
   float seed=smoothstep(.87,.974,noise(q*14.4))*smoothstep(.51,.77,noise(q*3.7));
   result*=1.-seed*.69;
   float shine=pow5(max(0.,dot(norm,normalize(key+V))));
   result+=a*(.022*shine+.11*pow5(shine)*max(.0,ice-.28))*visibility;
   result+=vec3(.066,.057,.043)*pow5(1.-sat(dot(norm,V)))*visibility;
 }else if(m==2 || m==4){
   result=steel(P,n,V,m==4?1.:0.);
 }else if(m==3){
   result=ivory*(.24+.68*max(0.,.35+.65*dot(n,key)))*(.47+.53*D.z)+.027;
 }else if(m==5){
   result=vec3(.006,.01,.016)*(.55+sat(dot(n,key)))+.0035*(1.+sin(P.x*3.+P.y+sin(P.z*.4)));
 }else if(m==6 || m==7){
   vec3 norm=normalize(n+.029*rough(P*vec3(4.,4.,2.))+.009*rough(P*23.));
   vec3 R=reflect(-V,norm);
   float ndv=sat(dot(norm,V));
   float a=shadow(P,n);
   float ambient=.32+.68*a;
   float l=max(0.,dot(norm,key));
   float r=clamp(D.y,0.,1.);
   vec3 base=mix(vec3(.156,.048,.006),vec3(.057,.015,.005),smoothstep(.044,.259,r));
   base*=.66+.29*noise(P*1.7);
   if(m==7)base*=.59;
   result=base*(.22+.85*l+.09*norm.x)*ambient;
   vec3 env=studio(P,R,.021);
   float fres=.043+.41*pow5(1.-ndv);
   result+=env*fres*(.28+.72*smoothstep(-.5,.38,R.z))*(.37+.63*a);
   result+=vec3(.46,.43,.41)*pow(max(0.,dot(norm,normalize(V+key))),176.)*a;
   result+=vec3(1.15,.94,.71)*pow(max(0.,dot(norm,normalize(V+normalize(vec3(.83,-.17,1.))))),484.)*a;
   result+=vec3(1.14,1.21,1.31)*pow(max(0.,dot(norm,normalize(V+normalize(vec3(-.29,.25,.94))))),725.)*a;
 }else{
   result=vec3(.51,.136,.052)*(.45+.51*dot(n,key))+.058*studio(P,reflect(-V,n),.14);
 }
 if(mode==1) result=n*.5+.5;
 if(mode==2) result=vec3(D.z);
 if(mode==3) result=vec3(.16,.14,.12)+vec3(.63,.6,.55)*sat(dot(n,key))*.78;
 color=vec4(result,1.);
}
