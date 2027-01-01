#include <windows.h>
#include <stdio.h>
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <io.h>
#include <fcntl.h>
typedef float V __attribute__((ext_vector_type(3)));
#define v(a,b,c) ((V){a,b,c})
#define F(i,n) for(int i=0;i<(n);i++)
#define pi 3.14159265f
#define tau (2*pi)
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline V cross(V a,V b){return a.yzx*b.zxy-a.zxy*b.yzx;}
static inline float len(V a){return sqrtf(dot(a,a));}
static inline V unit(V a){return a/sqrtf(dot(a,a)+1e-22f);}
static inline float sat(float x){return fminf(1,fmaxf(0,x));}
static inline float sq(float x){return x*x;}
static inline float smooth(float x){x=sat(x);return x*x*(3-2*x);}
static inline V low(V a,V b){return __builtin_elementwise_min(a,b);}
static inline V high(V a,V b){return __builtin_elementwise_max(a,b);}
static inline uint32_t hash(uint32_t n){n^=n>>16;n*=0x7feb352d;n^=n>>15;n*=0x846ca68b;return n^(n>>16);}
static int seed=100;
float rnd(){return (hash(++seed)>>8)*5.96046448e-8f;}
float table[512][512];
static inline float noise(float x,float y){
 int i=floorf(x),j=floorf(y);x=smooth(x-i);y=smooth(y-j);
 float *a=table[j&511],*b=table[(j+1)&511];
 return (a[i&511]*(1-x)+a[(i+1)&511]*x)*(1-y)+(b[i&511]*(1-x)+b[(i+1)&511]*x)*y;
}
float fb(float x,float y){return .48f*noise(x,y)+.26f*noise(x*2.4f,y*2.4f)+.15f*noise(x*6,y*6)+.08f*noise(x*15,y*15)+.03f*noise(x*40,y*40);}
enum {MAT,CONC,WALL,CAR,CHROME,GLASS,LEAF,RUST,LAMP,TAIL,ROAD,IRON,BEAM};
typedef struct {V a,e,f,n,col,mid;int m;} Tri;
typedef struct {V lo,hi;int start,count,right,split;} Node;
Tri tris[500000];Node nodes[500000];int nt,nn,axis;
V white={1,1,1},up={0,1,0},X={1,0,0},Z={0,0,1},black={.024,.023,.021},steel={.37,.39,.4},rust={.29,.085,.025};
void tri(V a,V b,V c,V col,int m){
 V n=cross(b-a,c-a);if(dot(n,n)<1e-18f)return;
 tris[nt++]=(Tri){a,b-a,c-a,unit(n),col,(a+b+c)/3.f,m};
}
void q(V a,V b,V c,V d,V col,int m){tri(a,b,c,col,m);tri(a,c,d,col,m);}
void block(V p,V a,V b,V c,V col,int m){
 a*=.5f;b*=.5f;c*=.5f;
 F(i,3){for(int s=-1;s<=1;s+=2)q(p-a-b+c*s,p+a-b+c*s,p+a+b+c*s,p-a+b+c*s,col,m);
 V tmp=a;a=b;b=c;c=tmp;}
}
void box(V p,float x,float y,float z,V col,int m){block(p,X*x,up*y,Z*z,col,m);}
void rod(V a,V b,float r,V col,int m,int n){
 V w=unit(b-a),u=unit(cross(w,fabsf(w.y)<.8f?up:X))*r,t=cross(w,u),prev=u;
 for(int i=1;i<=n;i++){float h=tau*i/n;V d=u*cosf(h)+t*sinf(h);
 q(a+prev,b+prev,b+d,a+d,col,m);tri(a,a+prev,a+d,col,m);tri(b,b+prev,b+d,col,m);prev=d;}
}
int compare(const void*a,const void*b){float x=((Tri*)a)->mid[axis]-((Tri*)b)->mid[axis];return (x>0)-(x<0);}
int build(int l,int r){
 int id=nn++;Node *n=nodes+id;V lo=white*1e6f,hi=-lo;
 for(int i=l;i<r;i++){Tri t=tris[i];lo=low(lo,t.a+low(white*0,low(t.e,t.f)));hi=high(hi,t.a+high(white*0,high(t.e,t.f)));}
 n->lo=lo-.00005f;n->hi=hi+.00005f;n->start=l;
 if(r-l<=5)n->count=r-l;else{
 V d=hi-lo;axis=d.x>d.y?0:1;if(d.z>d[axis])axis=2;
 n->split=axis;
 float cut=(hi[axis]+lo[axis])*.5f;
 int mid=l;
 for(int j=l;j<r;j++)if(tris[j].mid[axis]<cut){
 Tri tmp=tris[j];tris[j]=tris[mid];tris[mid++]=tmp;}
 if(mid==l||mid==r){qsort(tris+l,r-l,sizeof(Tri),compare);mid=(l+r)/2;}build(l,mid);n->right=build(mid,r);}
 return id;
}
int hit(V o,V d,float *dist){
 V inv=1.f/(d+1e-18f);int stack[128],sp=0,id=-1;stack[sp++]=0;float best=*dist;
 while(sp){int k=stack[--sp];Node *n=nodes+k;
 V a=(n->lo-o)*inv,b=(n->hi-o)*inv,l=low(a,b),h=high(a,b);
 if(fmaxf(fmaxf(l.x,l.y),fmaxf(l.z,0))>fminf(fminf(h.x,h.y),fminf(h.z,best)))continue;
 if(!n->count){if(d[n->split]>0){stack[sp++]=n->right;stack[sp++]=k+1;}else{stack[sp++]=k+1;stack[sp++]=n->right;}continue;}
 for(int i=n->start;i<n->start+n->count;i++){
 Tri *t=tris+i;V p=cross(d,t->f),s=o-t->a;float det=dot(t->e,p);if(fabsf(det)<1e-11f)continue;
 float f=1.f/det,u=dot(s,p)*f;if(u<0||u>1)continue;
 V r=cross(s,t->e);float w=dot(d,r)*f;if(w<0||u+w>1)continue;
 float z=dot(t->f,r)*f;if(z>.0004f&&z<best){best=z;id=i;}
 }}
 *dist=best;return id;
}
// The coupe. Coordinates in metres, waterline y=0.
void coupe(V paint){
 V amber=v(.63,.114,.006);
 // hood seams, wiper arms and plate
 F(i,2){
 V p=v(-.64f+.69f*i,.71,.916);
 rod(p,p+v(.25,.049,-.061),.009,black,MAT,6);
 rod(p+v(-.048,.052,-.065),p+v(.54,.052,-.065),.012,black,MAT,6);
 }
 box(v(0,.149,2.395),.456,.128,.014,black,MAT);
 box(v(0,.149,2.404),.441,.114,.007,v(.61,.52,.34),IRON);
 int glyph[]={0b011101011101011,0b111100111001111,0b010011010010111,0b111101111100111,0b111100100010010,0b111100111100111};
 F(i,6)F(j,15)if((glyph[i]>>(12-3*(j/3)+j%3))&1)
 box(v(-.183f+.063f*i+.019f*(i>1)+.016f*(j%3),.185f-.018f*(j/3),2.411),.015,.018,.003,black,MAT);
 F(i,2)rod(v(.402f*i-.201f,.181,2.408),v(.402f*i-.201f,.181,2.414),.005,steel,CHROME,8);
 F(i,32)box(v((i-15.5f)*.038f,.696f-.024f*fabsf((i-15.5f)/16),1.024),.017,.012,.095,black,MAT);
 
 float profile[][3]={{-2.32,.82,.61},{-2.2,.94,.67},{-1.63,.98,.69},{-.25,.975,.665},{.93,.96,.65},{1.62,.95,.61},{2.14,.91,.54},{2.28,.83,.49}};
 F(i,7){
 float *a=profile[i],*b=profile[i+1];
 for(int s=-1;s<=1;s+=2){
 V A=v(0,a[2]+.04f,a[0]),B=v(0,b[2]+.04f,b[0]),C=v(s*b[1],b[2],b[0]),D=v(s*a[1],a[2],a[0]);
 q(A,B,B+(C-B)*.82f,A+(D-A)*.82f,paint,CAR);
 q(A+(D-A)*.82f,B+(C-B)*.82f,C,D,paint,CAR);
 V E=D+v(.012f*s,-.07,0),G=C+v(.012f*s,-.07,0);
 q(C,D,E,G,paint,CAR);
 q(E,G,v(C.x*.94f,.035,C.z),v(D.x*.94f,.035,D.z),paint,CAR);
 rod(E,G,.012,steel,CHROME,6);
 rod(v(D.x,.185,D.z),v(C.x,.185,C.z),.022,black,MAT,6);
 }}
 box(v(0,.25,0),1.73,.48,4.49,paint,CAR);
 box(v(0,.315,2.264),1.69,.37,.06,black,MAT);
 box(v(0,.18,2.299),1.78,.091,.12,steel,CHROME);
 box(v(0,.119,2.31),1.73,.052,.12,black,MAT);
 box(v(0,.365,2.307),.83,.235,.03,steel,CHROME);
 box(v(0,.365,2.328),.78,.212,.02,v(.003,.003,.003),MAT);
 F(i,4)box(v(0,.29+i*.051,2.34),.783,.005,.009,black,MAT);
 F(i,29)box(v((i-14)*.026,.365,2.345),.006,.207,.014,steel,CHROME);
 box(v(0,.366,2.36),.119,.08,.025,steel,CHROME);
 box(v(0,.366,2.376),.098,.06,.01,v(.23,.009,.002),CAR);
 for(int s=-1;s<=1;s+=2)rod(v(0,.35,2.383),v(.039f*s,.381,2.383),.006,steel,CHROME,6);
 box(v(0,.37,-2.299),1.67,.49,.04,paint,CAR);
 box(v(0,.164,-2.32),1.82,.105,.11,steel,CHROME);
 for(int s=-1;s<=1;s+=2){
 box(v(s*.588,.381,2.302),.335,.193,.03,steel,CHROME);
 F(i,2){
 V p=v(s*(.506f+i*.162f),.38,2.327);
 rod(p,p+Z*.04f,.081,black,MAT,24);rod(p+.04f*Z,p+.047f*Z,.072,steel,CHROME,24);
 rod(p+.047f*Z,p+.05f*Z,.061,v(.9,.79,.53),LAMP,24);}
 box(v(s*.799,.38,2.309),.079,.18,.041,amber,TAIL);
 F(i,9)box(v(s*.799,.301+i*.019,2.331),.074,.006,.008,amber*.52f,TAIL);
 box(v(s*.885,.303,2.222),.072,.311,.094,paint,CAR);
 box(v(s*.852,.115,2.293),.091,.143,.164,black,MAT);
 box(v(s*.865,.19,2.289),.067,.035,.184,steel,CHROME);
 box(v(s*.56,.427,-2.335),.46,.135,.025,v(.65,.015,.004),TAIL);
 F(i,3)box(v(s*.56,.38+i*.042,-2.351),.47,.007,.016,steel,CHROME);
 rod(v(s*.549,.561,2.099),v(s*.64,.684,.92),.009,paint,CAR,6);
 V a=v(s*.89,.658,.933),b=v(s*.718,1.124,.188),c=v(s*.72,1.155,-.89),d=v(s*.894,.695,-1.74);
 q(a,b,c,d,v(.038,.062,.065),GLASS);
 q(a,b,b-2*b.x*X,a-2*a.x*X,v(.042,.066,.07),GLASS);
 q(c,d,d-2*d.x*X,c-2*c.x*X,v(.038,.06,.072),GLASS);
 q(c,d,d+Z*.34f,c+Z*.116f,paint,CAR);
 rod(a,b,.027,steel,CHROME,8);rod(b,c,.033,paint,CAR,8);rod(c,d,.036,paint,CAR,8);rod(d,a,.019,steel,CHROME,8);
 rod(a,a-2*a.x*X,.016,black,MAT,8);
 rod(b,b-2*b.x*X,.027,steel,CHROME,8);
 rod(a*.49f+d*.51f,b*.42f+c*.58f,.027,black,MAT,6);
 q(b,c,v(0,1.192,-.89),v(0,1.161,.188),paint,CAR);
 box(v(s*.995,.55,-.574),.046,.03,.192,steel,CHROME);
 rod(v(s*.9,.686,.68),v(s*1.06,.738,.68),.022,steel,CHROME,8);
 box(v(s*1.076,.763,.687),.163,.09,.11,paint,CAR);
 for(int w=-1;w<=1;w+=2){
 V p=v(s*.91,.139,w*1.423),u=X*s;
 rod(p-u*.135f,p+u*.113f,.365,black,MAT,48);
 rod(p+u*.114f,p+u*.12f,.263,steel,CHROME,48);
 rod(p+u*.121f,p+u*.122f,.218,black,MAT,48);
 F(i,18){float h=i*tau/18;V t=up*cosf(h)+Z*sinf(h);
 rod(p+u*.13f,p+u*.125f+t*.222f,.013,steel,CHROME,5);}
 rod(p+u*.128f,p+u*.155f,.091,steel,CHROME,24);
 F(i,24){float h=i*pi/24,g=(i+1)*pi/24;
 rod(p+u*.086f+.379f*(Z*cosf(h)+up*sinf(h)),p+u*.086f+.379f*(Z*cosf(g)+up*sinf(g)),.019,paint,CAR,6);}
 }}
}
void vine(V p,float size){
 V wood=v(.093,.075,.024);
 F(i,17){
 V a=p;p+=size*v(.139f*(rnd()-.5f),-.064f,.136f*(rnd()-.5f));
 rod(a,p,.007*size,wood,MAT,4);
 F(j,2){
 float h=rnd()*tau;V d=v(cosf(h),rnd()-.78f,sinf(h)),b=cross(d,up);
 float r=size*(.045f+.096f*rnd());V m=p+d*r*.57f;
 V c=v(.14,.28,.019)*(.38f+1.6f*rnd());
 q(p,m+b*r*.36f,p+d*r-up*r*.32f,m+.017f*up,c,LEAF);
 q(p,m+.017f*up,p+d*r-up*r*.32f,m-b*r*.36f,c*.79f,LEAF);
 }}
}
void scene(){
 F(i,512)F(j,512)table[i][j]=rnd();
 coupe(v(.29,.032,.008));
 V cement=v(.48,.455,.41),blue=v(.012,.175,.19);
 box(v(0,-.47,0),32,.24,32,cement,ROAD);
 for(int s=-1;s<=1;s+=2){
 box(v(0,2,s*11),24,5,.3,cement,WALL);
 box(v(s*11,2,0),.3,5,24,cement,WALL);
 for(int j=-1;j<=1;j++){
 V p=v((j==1?8.9f:5.4f)*s,2,j*5.8f);
 box(p,.83,4.8,.86,cement,WALL);
 box(p+up*1.84f,1.32,.32,1.29,cement,CONC);
 for(int k=-1;k<=1;k+=2)rod(p+v(.424f*k,-2,.44),p+v(.424f*k,1.7,.44),.026,rust,RUST,7);}
 box(v(5.4f*s,4,0),1,.62,22,cement,CONC);
 box(v(0,4,s*5.8f),22,.64,.88,cement,CONC);
 F(i,4){
 float x=s*(4.1f+i*.225f);rod(v(x,3.48,11),v(x,3.48,-11),i==0?.103:.044,rust,RUST,12);
 F(j,9)rod(v(x,3.48,j*2.5f-10),v(x,3.48,j*2.5f-9.931f),i==0?.13:.063,steel,IRON,12);}
 F(i,6)rod(v(-11,2.73+i*.115,s*10.72),v(11,2.73+i*.115,s*10.72),.037,rust,RUST,8);
 F(i,8)box(v(s*7.86,3.88,2.8*i-10),1.72,.092,.25,steel,IRON);
 }
 V last,outer,first,begin;
 F(i,121){
 float a=tau*i/120;V d=v(cosf(a),0,sinf(a));
 V p=v(.26,4.23,-.77)+d*(3.14f+.22f*sinf(a*7)+.35f*rnd()),b=v(0,4.23,0)+d*18;
 if(i==0){first=p;begin=b;}if(i==120){p=first;b=begin;}
 if(i){
 q(last,p,b,outer,cement,CONC);q(last,p,p+.42f*up,last+.42f*up,cement*.71f,CONC);
 if(rnd()<.46)rod(p+.2f*up,p-d*rnd()+.16f*up,.013,rust,RUST,5);
 if(rnd()<.72)vine(p-.11f*d+.12f*up,.24f+1.48f*rnd());
 F(k,2)vine(p-d*.19f+up*.54f,.58f);}
 last=p;outer=b;}
 // Fractured concrete lintels, wire and vegetation above the aperture.
 F(i,8){
 float z=-3.7f+.73f*i;
 float x=.97f*sinf(i*9.83f);
 block(v(x,4.91,z),v(5.8,0,1.42f*sinf(i*5.37f)),up*.09f,Z*(.062f+.17f*rnd()),cement,CONC);
 F(j,7)vine(v(5*rnd()-2.5f,4.93,z),.47f+.29f*rnd());
 }
 F(i,9){
 float h=pi*i*.25f;
 V a=v(4*cosf(h),3.97,4*sinf(h));
 V b=a+v(3.12f*sinf(h),0,-3.12f*cosf(h));
 V prev=a;
 F(j,26){float t=(j+1)/26.f;
 V p=a+(b-a)*t-up*(t*(1-t)*(1.52f+2.1f*(i%3)));
 rod(prev,p,.012,black,MAT,5);prev=p;}
 }
 F(i,220){
 float h=rnd()*tau,r=2.65f+7*rnd(),s=.03f+.43f*sq(rnd());
 V p=v(r*cosf(h),-.04,r*sinf(h));
 block(p,v(s,.27f*s,0),v(-.08f*s,.38f*s,.1f*s),v(0,-.15f*s,s*1.27f),cement*rnd(),CONC);
 if(i%5==0)vine(p+up*.29f,.31f);}
 F(i,360){
 float h=rnd()*tau,r=1.5f+7*rnd();V p=v(r*cosf(h),.003f+.006f*rnd(),r*sinf(h));
 V d=v(sinf(i),0,cosf(i))*(.023f+.069f*rnd()),b=cross(up,d)*.45f;
 q(p-d,p+b,p+d,p-b,v(.53,.26,.026)*rnd(),LEAF);}
 // flooded bays
 F(i,4){int start=nt;coupe(i%2?blue:cement);
 float a=i*1.46f+.45f;
 for(int j=start;j<nt;j++){Tri *t=tris+j;V *p=(V*)t;
 F(k,6)if(k!=4){V u=p[k];p[k]=v(u.x*cosf(a)+u.z*sinf(a),u.y,u.z*cosf(a)-u.x*sinf(a));
 if(k==0||k==5)p[k]+=v((i%2?1:-1)*(i<2?4:7),-.14,i<2?-6.1:1.6);}
 if(t->m==LAMP)t->m=GLASS;}}
 F(i,14){
 V p=v(3.9f,0,-4+i*.53f);
 rod(p,p+up*.89f,.023,rust,RUST,8);
 if(i)F(k,2)rod(p+up*(.52f+.36f*k),p+up*(.52f+.36f*k)-.53f*Z,.025,rust,RUST,8);}
 build(0,nt);
}

#define S 2048
float shadow[S][S],T,lights;
V sun={.34,1,-.4},gold={1,.765,.438};
void depthmap(){
 F(i,nt){
 Tri t=tris[i];V a=t.a,b=a+t.e,c=a+t.f;
 #define proj(p) ((p-sun*p.y)*(S/12.f)+S*.5f)
 V u=proj(a),e=proj(b)-u,f=proj(c)-u;
 float det=e.x*f.z-e.z*f.x;if(fabsf(det)<.00001f)continue;
 V l=high(white*0,u+low(white*0,low(e,f))),r=low(white*(S-1),u+high(white*0,high(e,f)));
 for(int y=l.z;y<=r.z;y++)for(int x=l.x;x<=r.x;x++){
 float h=((x-u.x)*f.z-(y-u.z)*f.x)/det,j=((y-u.z)*e.x-(x-u.x)*e.z)/det;
 if(h>=0&&j>=0&&h+j<=1)shadow[y][x]=fmaxf(shadow[y][x],a.y+h*t.e.y+j*t.f.y);}
 }
}
static inline float lit(V p){
 V a=proj(p);int x=a.x,z=a.z;if((unsigned)x>=S-1||(unsigned)z>=S-1)return 0;
 float h=p.y+.019f,u=a.x-x,w=a.z-z;
 return (1-w)*((1-u)*(shadow[z][x]<h)+u*(shadow[z][x+1]<h))+w*((1-u)*(shadow[z+1][x]<h)+u*(shadow[z+1][x+1]<h));
}
float caustic(float x,float y){
 float a=fb(x*1.45f+T*.22f,y*1.45f),b=fb(y*1.7f-T*.18f,x*1.7f+T*.097f);
 return 1.f/(1+sq((a-.48f)*58))+ .69f/(1+sq((b-.51f)*75));
}
V wave(V p){
 float a=p.x,b=p.z;
 float x=noise(4*a+T*.42f,7*b)+.38f*noise(13*a,17*b-T);
 float z=noise(5*a,6*b-T*.65f)+.39f*noise(17*a+T,18*b);
 V n=v((x-.69f)*.067f+.014f*sinf(7*a+3*b+T),1,(z-.69f)*.084f+.023f*sinf(13*b+3*x-T*1.35f)+.011f*sinf(23*b-4*a+2*T));
 F(i,7){
 V d=p-v(2.44f*cosf(i*7.27f),0,2.83f*sinf(i*7.27f));float r=len(d),t=fmodf(T+i*.719f,2.57f);
 float k=r-t*.92f;
 if(k<.14f&&k>-.67f)n+=unit(d)*(.072f*sinf(k*52)*expf(-sq((k+.12f)*5)-t));}
 return unit(n);
}
V air(V o,V d,float dist,float jitter){
 float limit=fminf(dist,18.f),a=0,b=limit;
 if(fabsf(d.y)>.0001f){float x=(4.23f-o.y)/d.y;
 if(d.y>0)b=fminf(x,b);else a=fmaxf(x,a);}
 V sum=0;
 if(b>a){
 int count=22+(int)((b-a)*10);
 float step=(b-a)/count,light=0;
 V p=o+d*(a+step*jitter);
 F(i,count){
 light+=lit(p)*(.22f+sat(p.y*.58f));p+=d*step;}
 sum=gold*(light*step*.081f*(.38f+sq(sat(dot(d,unit(sun))))*1.32f));}
 return sum+v(.017,.032,.045)*(1-expf(-limit*.098f));
}
V trace(V o,V d,int level,float jitter,float *depth){
 float dist=55;int water=0;
 if(o.y>0&&d.y<-.00001f&&-o.y/d.y<dist){dist=-o.y/d.y;water=1;}
 int id=hit(o,d,&dist);V p=o+d*dist,c;
 if(!level)*depth=dist;
 if(id<0&&water){
 V n=wave(p),r=d-2*dot(d,n)*n;r.y=fmaxf(r.y,.003f);
 float fres=.21f+.75f*powf(1-sat(-dot(n,d)),4);
 V refl=level<2?trace(p+up*.001f,r,level+1,jitter,depth):v(.13,.19,.19);
 float light=lit(p+up*.018f),ca=caustic(p.x,p.z);
 c=refl*fres+v(.008,.033,.032)*(.25f+light*(1+ca*4))*(1-fres);
 c+=gold*(27*light*powf(sat(dot(r,unit(sun))),560));
 if(lights>0&&p.z>2.34f){float k=(p.z-2.34f);
 c+=gold*(lights*sq(sat(1-fabsf(fabsf(p.x)-.59f+n.x*5)/(.15f+k*.09f)))*.38f*expf(-k*.37f));}
 }else if(id<0){c=v(5.5,6.3,6.4)+gold*31.f*powf(sat(dot(d,unit(sun))),11);}
 else{
 Tri *t=tris+id;V n=t->n;if(dot(d,n)>0)n=-n;
 V al=t->col;int m=t->m;
 float x=p.x+.51f*p.z,y=p.y+.66f*p.z;
 if(fabsf(n.y)>.7f){x=p.x;y=p.z;}else if(fabsf(n.x)>.7f)x=p.z;
 float gr=fb(x*2.7f,y*2.7f),fine=noise(x*167,y*167),dirt=fb(x*8,y*.75f);
 float rad=sq(p.x-.26f)+sq(p.z+.77f);
 float sky=1/(1+.085f*rad);
 float direct=lit(p+n*.015f)*sat(dot(n,unit(sun)));
 float shine=0,ca=0;
 if(m==CONC||m==WALL||m==ROAD){
 if(m==WALL){
 x=fabsf(n.x)>.7f?p.z:p.x;
 if(p.y>.8&&p.y<1.77&&gr+fine*.12f>.29f)al=v(.018,.223,.246);
 if(fabsf(p.y-1.86f)<.026)al=v(.81,.51,.16);
 if(p.y<.24+.21f*dirt)al*=.41f;
 if(fmodf(fabsf(x+.2f),2.61f)<.018f||fmodf(p.y+.37f,1.31f)<.012f)al*=.38f;
 }
 al*=.11f+sq(gr)*2.15f+fine*.48f;
 al*=1-.82f*smooth((dirt+gr*.33f-.71f)*7);
 if(dirt+fine*.15f>.74f)al*=v(.51,.31,.17);
 ca=caustic(x,y)*sky*(.69f+1.5f*sat(-n.y));
 }
 if(m==CAR||m==CHROME||m==GLASS||m==RUST||m==IRON){
 shine=m==GLASS?.29f:m==CAR?.26f:m==CHROME?.66f:.063f;
 float decay=smooth((gr*.62f+dirt*.38f+fine*.138f-(m==GLASS?.77f:m==RUST?.41f:m==CHROME?.648f:.677f))*12);
 al=al*(1-decay)+rust*(.14f+.61f*fine)*decay;
 shine*=1-.94f*decay;al*=.62f+gr*.57f;
 if(m==GLASS){al*=.39f;shine*=.51f+.29f*gr;}
 }
 if(m==WALL&&p.y>.85&&p.y<1.73){
 float u=fmodf(fabsf(x+14.3f),5.4f);
 int col=(int)(u*10),row=(int)((1.65f-p.y)*9);
 int bitmap[]={30,17,17,30,17,17,30,14,17,1,2,4,8,31};
 if(row>=0&&row<7&&col<12&&col%6<5&&(bitmap[row+7*(col/6)]&(16>>(col%6)))&&gr+.17f*fine>.39f)al=v(.98,.81,.49);
 }
 if(m==LEAF)direct=lit(p+up*.03f)*.84f;
 V ambient=v(.145,.228,.298)*(.39f+sky*1.33f)*(.55f+.44f*n.y);
 ambient+=v(.048,.061,.06)*sky;
 c=al*(ambient+gold*(direct*3.6f+ca*1.59f));
 if((m==CHROME||m==CAR||m==GLASS)&&p.z>-.9f){
 float dirt2=fb(x*29,y*3);
 float stain=smooth((dirt2+.67f*gr+fine*.27f-1.08f)*7);
 c*=1-stain*v(.43,.56,.65);shine*=1-.82f*stain;
 c+=v(.009,.008,.005)*fine;
 }
 if(m==CAR&&fabsf(p.x)>.87f&&fabsf(p.z)<1.1f){
 float edge=fminf(fabsf(p.z+.74f-.09f*p.y),fabsf(p.z-.89f+.041f*p.y));
 c*=.15f+.85f*smooth(edge*104);shine*=smooth(edge*134);}
 if(shine>0){
 V r=d-2*dot(n,d)*n;
 float f=shine*(.24f+1.03f*powf(1+dot(n,d),3));
 if(level<2)c+=trace(p+n*.002f,r,level+1,jitter,depth)*f;
 c+=gold*(shine*29*direct*powf(sat(dot(r,unit(sun))),110));
 }
 if(m==LAMP){
 float radius=sqrtf(sq(fabsf(p.x)-((fabsf(p.x)<.587f)?.506f:.668f))+sq(p.y-.38f));
 c=gold*(.02f+lights*21+.066f*sq(cosf(radius*396))+.48f*sat((p.y-.38f)*24)+.11f*sat((.35f-p.y)*71)+.53f*sat(1-radius*69))*(.36f+.64f*sq(sinf(x*563)));
 }
 if(m==TAIL)c+=al*.119f;
 }
 if(lights>0&&level==0&&o.z>2.38f&&d.z<-.01f){
 float end=fminf(dist,(2.38f-o.z)/d.z),beam=0;
 F(i,18){
 V b=o+d*(end*(i+jitter)/18);
 float s=.119f+.153f*(b.z-2.38f);
 float rr=(sq(fabsf(b.x)-.585f)+sq(b.y-.38f+.033f*(b.z-2.38f)))/(s*s);
 beam+=sq(sat(1-rr))/(s+.075f);}
 c+=gold*(lights*beam*end*.004f);}
 if(level<2)c=c*expf(-.039f*dist)+air(o,d,dist,jitter);
 return c;
}
#define W 1920
#define H 1080
V pixels[H][W],blur[H][W],tmp[H][W],eye,forward,rightward,vertical;
float depths[H][W],lens;
unsigned char rgb[H][W][3];
int width,height,spp;volatile LONG row;
void camera(){
 float a=.858f-.115f*T,r=8.83f-.38f*T;
 eye=v(r*sinf(a),1.63f+.72f*cosf(.42f*T),r*cosf(a));
 V target=v(0,1.37f-.075f*T,0);
 lens=1.54f;
 if(T>=6){
 float t=T-6;
 eye=v(-2.7f+.42f*t,.155f+.068f*t,4.58f-.21f*t);
 target=v(-.41f,.36f+.044f*t,1.88f);lens=1.02f;}
 if(T>=10){
 float t=T-10;
 eye=v(-1.87f+.98f*t,2.67f-.49f*t,-4.32f-.32f*t);
 target=v(.02,.57,-.42);lens=1.37f;}
 if(T>=14){
 float t=T-14;
 eye=v(1.34f-.51f*t,.63f-.092f*t,3.75f+.19f*t);
 target=v(.27f-.081f*t,.368,2.25);lens=1.029f;}
 if(T>=17){
 float t=T-17;
 eye=v(-1.16f-.91f*t,.34f+.43f*t,5.09f+.22f*t);
 target=v(0,.6f+.184f*t,0);lens=1.39f+.04f*t;}
 forward=unit(target-eye);rightward=unit(cross(forward,up));vertical=cross(rightward,forward);
 lights=.55f*(smooth((T-15.18f)*28)-smooth((T-15.31f)*18))+.2f*(smooth((T-15.55f)*32)-smooth((T-15.61f)*27))+smooth((T-16)*8);
}
DWORD WINAPI worker(void *arg){
 for(;;){
 int j=InterlockedIncrement(&row)-1;if(j>=height)return 0;
 F(i,width){
 V sum=0;float z=0;
 F(k,spp){
 int h=hash((j*width+i)*57+k)&65535;
 float u=(i+((h&255)+.5f)/256.f)/width-.5f,w=(height*.5f-j-(h>>8)/256.f)/width;
 if(spp==4){u=(i+.125f+.25f*((k*3+1)%4))/width-.5f;w=(height*.5f-j-.125f-.25f*((k*2+k/2)%4))/width;}
 V d=unit(forward+lens*(rightward*u+vertical*w));
 sum+=trace(eye,d,0,(k+h/65536.f)/spp,&z);}
 pixels[j][i]=sum/(float)spp;depths[j][i]=z;
 blur[j][i]=low(high(pixels[j][i]-.47f,white*0),white*6);}
 }}
void glow(int r){
 F(j,height){V sum=0;F(i,width+r){
 if(i<width)sum+=blur[j][i];if(i>2*r)sum-=blur[j][i-2*r-1];
 if(i>=r)tmp[j][i-r]=sum/(2*r+1.f);}}
 F(i,width){V sum=0;F(j,height+r){
 if(j<height)sum+=tmp[j][i];if(j>2*r)sum-=tmp[j-2*r-1][i];
 if(j>=r)blur[j-r][i]=sum/(2*r+1.f);}}
}
// Occluded motes and droplets, drawn in camera space before bloom.
void sprite(V p,V c,float r,float stretch){
 V a=p-eye;float z=dot(a,forward);if(z<.14f)return;
 float scale=width/(lens*z),x=width*.5f+scale*dot(a,rightward),y=height*.5f-scale*dot(a,vertical);
 r=fminf(21,fmaxf(.78f,r*scale));float h=r*stretch;
 if(x< -r||x>=width+r||y< -h||y>=height+h)return;
 float d=len(a);
 for(int j=fmaxf(0,y-h);j<=y+h&&j<height;j++)for(int i=fmaxf(0,x-r);i<=x+r&&i<width;i++){
 if(depths[j][i]+.01f<d)continue;
 float k=sat(1-sq((x-i)/r)-sq((y-j)/h));
 pixels[j][i]+=c*(k*k);}
}
void atmosphere(){
 seed=112;
 F(i,2600){
 V p=v(9*rnd()-4.5f,4.15f*rnd(),9*rnd()-4.5f);
 p+=v(.23f*sinf(i+T*.49f),.19f*cosf(i*.07f+T*.61f),.18f*sinf(T*.37f+i*.52f));
 float r=.002f+sq(rnd())*.009f;
 if(p.y>.05f)sprite(p,gold*(.037f+lit(p)*(.16f+.86f*sq(sinf(T*.97f+i)))),r,1);}
 F(i,7){
 V a=v(2.44f*cosf(i*7.27f),0,2.83f*sinf(i*7.27f));
 float t=fmodf(T+i*.719f,2.57f);
 if(t>1.655f){float h=4.9f*(t-1.655f)*(t-1.655f);
 sprite(a+up*(4.103f-h),white*.91f,.006f,2+h*2);}
 F(j,15){
 float h=t*(.64f+rnd()*1.13f-4.9f*t);
 V off=v(cosf(j*7.1f),0,sinf(j*7.1f))*t*(.32f+rnd()*.65f);
 if(h>0)sprite(a+off+h*up,white*1.23f,.008f,1.6f);}
 }
 // Depth-dependent lens diffusion
 F(j,height)F(i,width){
 float focus=len(eye-v(0,.55f,(T>=6&&T<10)||(T>=14&&T<17)?2.28f:T>=10&&T<14?-1.f:0));
 float r=fminf(12,width*.0058f*fabsf(1.f/focus-1.f/depths[j][i]));
 V c=pixels[j][i];float w=1;
 if(r>.65f){
 F(k,24){
 float h=k*2.4f,rr=r*sqrtf((k+.4f)/24);
 int x=roundf(i+rr*cosf(h)),y=roundf(j+rr*sinf(h));
 if((unsigned)x<width&&(unsigned)y<height&&depths[y][x]>depths[j][i]*.75f){c+=pixels[y][x];w++;}}}
 tmp[j][i]=c/w;}
 F(j,height)F(i,width){pixels[j][i]=tmp[j][i];blur[j][i]=low(high(tmp[j][i]-.49f,white*0),white*8);}
 if(lights>0)F(j,height){
 V s=0;
 F(i,width){
 s=s*.985f+high(blur[j][i]-2,white*0);pixels[j][i]+=s*.00074f;}
 s=white*0;for(int i=width-1;i>=0;i--){
 s=s*.985f+high(blur[j][i]-2,white*0);pixels[j][i]+=s*.00074f;}}
}
void frame(){
 camera();row=0;HANDLE threads[8];F(i,8)threads[i]=CreateThread(0,0,worker,0,0,0);
 WaitForMultipleObjects(8,threads,TRUE,INFINITE);F(i,8)CloseHandle(threads[i]);
 atmosphere();
 F(k,3){glow(width/(k==0?240:k==1?79:32));
 F(j,height)F(i,width)pixels[j][i]+=blur[j][i]*(.089f+.023f*k);}
 F(j,height)F(i,width){
 float u=i/(float)width-.5f,w=(j-height*.5f)/width;
 V c=pixels[j][i]*(1.28f-1.81f*(u*u+w*w));
 c=c*(2.51f*c+.03f)/(c*(2.43f*c+.59f)+.14f);
 float grain=((hash(j*width+i+(int)(T*24)*977)&255)/255.f-.5f)*3;
 float fade=smooth(T*2.7f)*smooth((22-T)*1.14f);
 F(k,3)rgb[j][i][k]=255*fade*sat(sqrtf(sat(c[k]))+grain/255.f);
 }}
int main(int argc,char**argv){
 width=atoi(argv[1]);height=width*9/16;spp=atoi(argv[2]);
 scene();depthmap();fprintf(stderr,"%d triangles\n",nt);
 _setmode(_fileno(stdout),_O_BINARY);
 for(int f=atoi(argv[3]);f<=atoi(argv[4]);f+=argc>5?atoi(argv[5]):1){
 double tick=GetTickCount64();T=f/24.f;frame();
 F(j,height)if(fwrite(rgb[j],3,width,stdout)!=width)return 1;
 fprintf(stderr,"frame %d %.3fs\n",f,(GetTickCount64()-tick)*.001);}
}





