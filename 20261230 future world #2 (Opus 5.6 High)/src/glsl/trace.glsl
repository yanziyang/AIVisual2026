in vec2 uv;layout(location=0) out vec4 oD;layout(location=1) out vec4 oS;uniform sampler2D uG0,uG1,uG3,uZ;uniform mat4 uInv;uniform vec3 uEye;uniform ivec2 uOff;uniform int uScl;uniform uint uFr;uniform vec3 uMix;
// Up to eight rays per point, sent one after the other through a single loop, so that the long tracing code is in the program only once (Direct3D's compiler gives up otherwise):
// 0 lamp, 1 sun, 2 bounce, 3 + 4 lamp and sun where the bounce landed, 5 mirror, 6 + 7 lamp and sun where the mirror ray landed
void main(){ivec2 P=ivec2(gl_FragCoord.xy)*uScl+uOff;float z=texelFetch(uZ,P,0).r;oD=vec4(0);oS=vec4(0,0,0,1);if(z<1.){vec2 q=(vec2(P)+.5)/vec2(textureSize(uZ,0));vec4 w=uInv*vec4(vec3(q,z)*2.-1.,1.);vec3 p=w.xyz/w.w;vec4 g0=texelFetch(uG0,P,0),g1=texelFetch(uG1,P,0);vec3 N=normalize(g1.xyz),V=normalize(uEye-p);float ro=g1.w,me=g0.a,D=length(uEye-p);seed(uvec2(P),uFr);
 vec3 O=p+N*(.010+D*.0006);float a=max(ro*ro,.0012);bool dif=me<.95,mir=ro<.62||me>.3,sun=uSunC.x>.01;
 vec3 cd=vec3(0),res=vec3(0),hp=O,hn=N,hd=N,al=vec3(0),em=vec3(0),E2=vec3(0);int hk=0;float in_=0.,mt=0.;bool own=false,mon=false;
 for(int s=0;s<8;s++){bool second=s==3||s==4||s>5,on=s<5?dif:mir;if(second)on=on&&hk>0;vec3 o=second?hp:O,n=second?hn:N,d=n,e=vec3(0);float tm=900.;bool sh=s!=2&&s!=5;
  if(on){
   if(s==0||s==3||s==6){vec3 L=n;float dist=1.;on=uNL>0;if(on)on=pick(o,n,0.,s==0?8:3,L,dist,e);d=L;tm=dist;}
   else if(s==1){on=sun;if(sun){d=sunDir();on=dot(N,d)>0.;}}
   else if(s==4||s==7){d=uSunD;on=sun&&dot(n,d)>0.;}
   else if(s==2){d=cosDir(N);tm=400.;}
   else{ // mirror ray, spread by the roughness (visible normals)
    vec3 T=normalize(abs(N.y)<.99?cross(vec3(0,1,0),N):vec3(1,0,0)),B=cross(N,T),v=vec3(dot(V,T),dot(V,B),max(dot(V,N),.02));vec3 Vh=normalize(vec3(a*v.xy,v.z));float u=rnd()*6.2831853,zz=(1.-rnd())*(1.+Vh.z)-Vh.z,st=sqrt(sat(1.-zz*zz));vec3 Hh=vec3(st*cos(u),st*sin(u),zz)+Vh,H=normalize(vec3(a*Hh.xy,max(1e-5,Hh.z)));H=T*H.x+B*H.y+N*H.z;d=reflect(-V,H);on=dot(d,N)>0.;mon=on;}}
  Hit h;h.t=0.;h.k=-1;h.id=-1.;h.n=vec3(0,1,0);h.lp=vec3(0);if(on)h=trace(o,d,tm,sh);
  if(on&&h.k==0&&s<2){ // first light on the visible point, with its highlight
   vec3 H=normalize(d+V);float nl=dot(N,d),nh=sat(dot(N,H)),d2=nh*nh*(a*a-1.)+1.,gg=a*a/(PI*d2*d2)*.25;
   if(s==0){cd+=e/PI;nl=max(nl,.02);if(ro>=.35)oS.rgb+=e*gg/max(max(dot(N,V),.1)*nl,.05)*nl*2.;}
   else{cd+=uSunC*nl/PI;if(ro>=.12)oS.rgb+=uSunC*nl*gg/max(max(dot(N,V),.1)*nl,.05);}}
  if(s==2||s==5){res=vec3(0);hk=0;own=s==2||ro>=.35;if(on){mt=h.t;if(h.k==0)res=min(sky(d,own?2.5:0.),vec3(own?6.:40.))*uSkyK;else{Srf q=surf(h,o,d);em=(own&&q.own)?vec3(0):q.e;al=q.a;hd=d;hn=h.n;hk=h.k;hp=o+d*h.t+h.n*.012;in_=ins(hp);E2=uAmb*mix(1.,.06,in_)*(.55+.45*hn.y);}}}
  if(on&&h.k==0){if(s==3||s==6)E2+=e/PI;if(s==4||s==7)E2+=uSunC*dot(hn,uSunD)/PI;}
  if((s==4||s==7)&&hk>0){ // light sent back from where the ray landed
   if(hk==4){vec3 r=reflect(hd,normalize(vec3((nz(hp.xz*.05).rg-.5)*.12,1.).xzy));res=sky(r,1.)*uSkyK*(.04+.96*pow(1.-abs(r.y),5.));}
   else{res=em+al*E2;if(hk==1&&!own)res+=.05*uAmb*mix(1.,.06,in_)*(1.+3.*pow(1.-abs(dot(hd,hn)),4.));}}
  if(s==4&&dif)oD=vec4(cd+min(res,vec3(uMix.x)),1.);
  if(s==7&&mir&&mon)oS=vec4(oS.rgb+min(res,vec3(mix(uMix.y,uMix.z,sat(ro*3.)))),mt);}
 if(!mir)oS.rgb+=(sky(reflect(-V,N),6.)*uSkyK*(1.-ins(p))+oD.rgb*.6)*.5;
 oS.rgb=min(oS.rgb,vec3(uMix.y));}}
