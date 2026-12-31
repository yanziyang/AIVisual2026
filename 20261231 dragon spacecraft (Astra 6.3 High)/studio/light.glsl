#version 330
in vec3 P,N,localP;
in vec2 uv;
in vec3 base,props;
out vec4 color;
uniform vec3 eye,sun;
uniform sampler2D albedo, noiseMap;
uniform sampler2DShadow wideShadow,portShadow,shipShadow;
uniform mat4 wideMatrix,portMatrix,shipMatrix;
uniform float part,skyWeight,occSize,time;
uniform sampler2DShadow ambientMap;
uniform sampler2D cloudMap;
uniform vec3 skyDir;
uniform mat4 occMatrix;
vec3 globe(vec3 R){
 float mu=clamp(-R.y,.342,1.);
 float b=6781.*mu;
 float t=b-sqrt(max(0.,b*b-5392320.));
 vec3 q=normalize(R*t+vec3(0.,6781.,0.));
 q.xz=mat2(.72138,.69254,-.69254,.72138)*q.xz;
 vec2 uv=vec2(atan(q.x,q.y)/6.283185+.393+time*.00018,asin(q.z)/3.141593+.407);
 float f=textureLod(cloudMap,uv,1.8).r;
 vec3 surface=mix(vec3(.009,.057,.151),vec3(.68,.75,.84),smoothstep(.012,.82,f));
 return mix(surface,vec3(.22,.54,.91),exp(-abs(mu-.342)*33.));
}
float sat(float x){return clamp(x,0.,1.);}
float noise(vec2 q){return texture(noiseMap,q/512.).x;}
float pc(sampler2DShadow src,vec3 p,float width){
 vec2 v=vec2(width,0.);
 return .25*(texture(src,p+vec3(v,0.))+texture(src,p-vec3(v,0.))+texture(src,p+vec3(v.yx,0.))+texture(src,p-vec3(v.yx,0.)));
}
float lookup(sampler2DShadow src,mat4 m,vec3 w,float size,float bias){
 vec3 p=(m*vec4(w,1.)).xyz*.5+.5;
 p.z-=bias;
 if(any(greaterThan(abs(p-.5),vec3(.498))))return 1.;
 return pc(src,p,.76/size);
}
float grid(float v,float w){
 float f=max(fwidth(v),.0001);
 return mix(1.-smoothstep(w-f*.5,w+f*.5,abs(fract(v+.5)-.5)),min(1.,2.*w),smoothstep(.38,1.,f));
}
void main(){
 vec3 V=normalize(eye-P);
 vec3 n=normalize(N);
 if(dot(n,V)<0.)n=-n;
 vec3 H=normalize(V+sun);
 float m=props.x,r=props.y,k=props.z;
 vec3 c=base;
 vec2 st=localP.xy+vec2(.82,.59)*localP.z;
 float scratches=noise(st*101.)-.5;
 float grain=noise(st*432.)-.5;
 if(part>=0.){
  vec4 t=texture(albedo,uv);
  if(t.a<.22)discard;
  c=t.rgb;
  m=.32;r=.47;
  if(part==1.){k=3.;m=.39;}
  if(part==2.||part==24.){
   if(abs(P.z)>25. && abs(P.x+16.94)>4.){
    m=.49;r=.265;
    float cell=grid(P.x*3.72,.014)+grid(P.z*4.5,.013);
    c=mix(mix(vec3(.105,.134,.212),vec3(.427,.214,.092),smoothstep(.11,.45,c.r-c.b)),c,.46);
    c+=vec3(.25,.155,.045)*cell;
   }
  }
  if(part==23.)c=max(c,vec3(.103));
 }else if(k>.5&&k<1.5){
  c=texture(albedo,uv).rgb;
  c*=1.+scratches*.081+grain*.052+(noise(st*9.)-.5)*.084;
  float dust=(1.-smoothstep(.47,1.26,localP.x))*(.54+.46*noise(st*5.));
  c*=1.-vec3(.064,.082,.113)*dust;
  float bias=pow(abs(cos(uv.x*12.56637)),28.);
  c*=1.-.126*bias*smoothstep(2.9,3.55,localP.x);
  n=normalize(n+vec3(.005*grain,.005*scratches,.003*grain));
 }else if(k>1.5&&k<2.5){
  float f=uv.x*160.;
  float g=uv.y*38.;
  c*=.72+.23*noise(floor(vec2(f,g)));
  c+=vec3(.42,.36,.26)*(grid(f,.019)+grid(g,.021))+.15*grid(g*12.,.041);
  c+=vec3(.38,.32,.22)*grid(g/7.,.007);
  r+=.03*scratches;
 }
 if(k>2.5 && k<3.5){
  vec2 foil=texture(noiseMap,st*.073).rg-.5;
  n=normalize(n+.146*vec3(foil,scratches));
  c*=.94+.09*scratches+.075*grain;
 }
 if(k>4.5){color=vec4(5.3,8.,12.,1.);return;}
 float ndl=sat(dot(n,sun)),ndv=max(.002,dot(n,V)),ndh=sat(dot(n,H));
 float a=max(.015,r*r+.009*grain),a2=a*a;
 float t=ndh*ndh*(a2-1.)+1.;
 float D=a2/(3.14159*t*t);
 float k2=(r+1.)*(r+1.)*.125;
 float G=1./(4.*mix(ndv,1.,k2)*mix(ndl,1.,k2));
 vec3 al=pow(max(c,vec3(.002)),vec3(2.2));
 vec3 F0=mix(vec3(.042),al,m);
 vec3 F=mix(F0,vec3(1.),pow(1.-sat(dot(H,V)),5.));
 vec3 R=reflect(-V,n);
 float b=1.-ndl;
 float shadow=1.;
 if(ndl>0.){
  float shade=lookup(wideShadow,wideMatrix,P+.026*n,4096.,.00013+.00014*b);
  if(length(P)<6.4)shade=lookup(portShadow,portMatrix,P+.0038*n,4096.,.000077+.000081*b);
  float ship=lookup(shipShadow,shipMatrix,P+.0027*n,4096.,.00014+.00017*b);
  shadow=shade*ship;
 }
 vec3 spec=F*D*G;
 vec3 direct=(al*(1.-m*.88)+min(vec3(26.),spec*2.3))*ndl*shadow*vec3(1.49,1.367,1.172);
 float nadir=sat(.45-.55*n.y);
 vec3 bounce=mix(vec3(.014,.021,.032),vec3(.128,.218,.355),nadir);
 float ambientShade=1.;
 if(skyWeight>.5){
  float facing=dot(n,skyDir);
  float result=lookup(ambientMap,occMatrix,P+n*occSize*.00125,2048.,occSize*.000018);
  float cosine=max(0.,facing)*4.;
  float energy=mix(.39,1.61,smoothstep(.0,.86,-skyDir.y));
  float normFactor=.48+.6*nadir;
  ambientShade=1.-.855*(1.-result)*min(1.,cosine*energy/normFactor);
  ambientShade*=mix(1.,result*.21+.79,cosine*.23);
  ambientShade=mix(1.,ambientShade,smoothstep(0.,.1,facing));
 }
 float inner=part<0. && localP.x>3.81 && length(localP.yz)<1.744 ? .4+.47*smoothstep(4.,7.,localP.x) : 1.;
 bounce*=inner;
 vec3 reflected=mix(vec3(.006,.011,.022),vec3(.151,.32,.63),1.-smoothstep(-.38-.48*r,-.32+.48*r,R.y));
 reflected+=vec3(.27,.36,.42)*exp(-abs(R.y+.346)*12.);
 reflected+=vec3(.85,.75,.59)*pow(sat(dot(R,sun)),12.)*.35*shadow;
 reflected+=vec3(.11,.11,.12)*pow(sat(dot(R,vec3(-1.,0.,0.))),8.)*(1.-smoothstep(0.,7.,length(P)));
 if((k>3.5 && k<4.5)|| (m>.55 && r<.37)){
  vec3 reflectedEarth=globe(R);
  reflected=mix(reflected,reflectedEarth,(1.-smoothstep(-.39,-.312,R.y))*(1.-r*1.83));
 }
 vec3 fres=mix(F0,vec3(1.),pow(1.-ndv,5.));
 vec3 ambient=al*bounce*(1.-m*.62)+fres*reflected*(1.-.55*r);
 if(k>3.5&&k<4.5)ambient+=reflected*.32;
 ambient*=ambientShade;
 color=vec4(direct+ambient,1.);
}
