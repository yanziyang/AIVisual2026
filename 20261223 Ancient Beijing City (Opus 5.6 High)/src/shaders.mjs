export const noise = `
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p,int n){float a=.5,s=0.,w=0.;for(int i=0;i<n;i++){s+=a*vn(p);w+=a;p=mat2(.8,.6,-.6,.8)*p*2.03+17.3;a*=.5;}return s/w;}
`;
export const quad = `#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p;gl_Position=vec4(p*2.-1.,0,1);}`;

// Pass 1: the still picture, with drifting cloud, smoke behind the rooflines and snow sliding low over the pavement.
// uv.y runs upwards; px is in picture pixels, measured from the top left.
export const plate = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;
uniform sampler2D palace,sky,mask,crows;uniform float t,trav,gustNow,horizon,still;uniform vec4 smoke[4];uniform vec4 smokeB[4];
${noise}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec2 flow(vec2 p){float e=.01;vec2 q=p*3.;float a=fbm(q,3),b=fbm(q+vec2(e,0),3),c=fbm(q+vec2(0,e),3);return vec2(.030,.0)+vec2(c-a,a-b)/e*.0055;}
// One column of smoke. s = base x, base y, width, height reached; b = seed, lean, density, rise speed (px/s)
float column(vec2 px,vec4 s,vec4 b,out float lit){
  float h=(s.y-px.y)/s.w;lit=0.;if(h<-.03||h>1.5)return 0.;float H=max(h,0.);
  float cx=s.x+b.y*s.w*pow(H,1.45)+sin(H*5.+b.x-t*.12)*s.z*.25*H,w=s.z*(.26+1.25*pow(H,.75));
  vec2 q=vec2((px.x-cx)/s.z,(px.y+b.w*t)/s.z);q.x-=b.y*.0;
  float k=mix(3.4,1.9,smoothstep(0.,.8,H));vec2 r=q*k+b.x*7.;
  vec2 wv=vec2(fbm(r*.9+vec2(0,t*.05),4),fbm(r*.9+vec2(5.2,1.3-t*.04),4))-.5;
  float n=fbm(r+wv*1.7,7),n2=fbm(r+wv*1.7+vec2(-.16,-.2),6);
  float x=abs(px.x-cx)/w,body=1.-smoothstep(.25,1.12,x+(n-.5)*1.25);
  float d=body*smoothstep(.20,.50,n+.42*(1.-x)-.20*H)*(1.-smoothstep(.62,1.35,h+(n-.5)*.7))*smoothstep(-.03,.03,h);
  lit=clamp((n-n2)*3.2+.35,0.,1.);return clamp(d*b.z,0.,1.);
}
void main(){
  vec2 px=vec2(uv.x,1.-uv.y)*vec2(1920,1080),tc=vec2(uv.x,1.-uv.y);
  float m=texture(mask,tc).r;vec3 col=lin(texture(palace,tc).rgb);
  float gr=smoothstep(640.,700.,px.y);col*=mix(1.,mix(.60,.50,smoothstep(700.,1080.,px.y)),gr);col*=mix(vec3(1.),vec3(.95,1.0,.975),gr);                 // the open snow lies in storm shade
  if(m>.002){
    // cloud: two copies pushed along a slow swirling flow and cross-faded, so the drift never ends or repeats visibly
    vec2 f=flow(tc*vec2(1.78,1.)+3.);const float T=9.;float a=fract(t/T+.25),b=fract(a+.5),wa=1.-abs(2.*a-1.);
    vec2 g=f*vec2(.62,1.1)*(.35+.65*(1.-tc.y))*(1.-still);
    vec3 c=mix(lin(texture(sky,clamp(tc-g*(b-.5)*1.5,.001,.999)).rgb),lin(texture(sky,clamp(tc-g*(a-.5)*1.5,.001,.999)).rgb),wa);
    for(int i=0;i<4;i++){float l;float d=column(px,smoke[i],smokeB[i],l);c=mix(c,mix(vec3(.0045,.0052,.0062),vec3(.040,.046,.055),l*l),d*.95);}
    vec4 cr=texture(crows,tc);c=mix(c,vec3(.0035,.004,.005),cr.a);
    col=mix(col,c,m);
    // crows also pass in front of the roofs
    col=mix(col,vec3(.004,.0045,.0055),cr.a*(1.-m));
  } else {vec4 cr=texture(crows,tc);col=mix(col,vec3(.004,.0045,.0055),cr.a);}
  // spindrift: thin ribbons of snow sliding over the ground, laid out in ground perspective
  float dy=px.y-horizon;
  if(dy>100.){float z=1650./dy;vec2 g=vec2((px.x-960.)/dy,z);
    float X=g.x*1.1-trav*3.4;
    float s=fbm(vec2(X*.55+z*.2,z*5.5+fbm(vec2(X*.5,z*2.),3)*1.6),5),big=fbm(vec2(X*.22+4.,z*1.1+9.),3);
    float v=smoothstep(.53,.80,s)*smoothstep(.36,.66,big+.22*(gustNow-.6));
    float edge=smoothstep(100.,135.,dy),fine=.45+.55*smoothstep(.3,.7,vn(vec2(X*7.,z*70.)))*(.5+vn(vec2(X*30.,z*160.)));col=mix(col,vec3(.52,.58,.68),clamp(v*edge*fine*(.10+.38*clamp(gustNow-.3,0.,1.)),0.,1.));}
  o=vec4(col,1.);
}`;

// Pass 2: the emperor, a flat cut-out picture. Above the waist its grid never moves.
export const figureV = `#version 300 es
in vec2 pos,tex;in float shade;out vec2 T;out float S;void main(){T=tex;S=shade;gl_Position=vec4(pos.x/960.-1.,1.-pos.y/540.,0,1);}`;
export const figureF = `#version 300 es
precision highp float;in vec2 T;in float S;out vec4 o;uniform sampler2D img;uniform vec3 tint;
void main(){vec4 c=texture(img,T);float a=c.a;vec3 k=pow(c.rgb/max(a,.004),vec3(2.2))*tint*S;o=vec4(k*a,a);}`;
export const shadowF = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform vec4 s;void main(){vec2 px=vec2(uv.x,1.-uv.y)*vec2(1920,1080);vec2 d=(px-s.xy)/s.zw;float a=exp(-dot(d,d)*1.6)*.62;o=vec4(vec3(.012,.015,.020)*a,a);}`;

// Pass 3: snow. Every flake has a fixed place in the air and is carried by the same gusts; its streak is its path during the exposure.
export const snowV = `#version 300 es
in vec2 p;in vec4 seed;in vec4 kind;uniform float t,trav,travB,gustNow,horizon,focal,camH;uniform vec2 range;out vec2 q;out float A;flat out float E;
vec3 where(float tt,float tr){
  float d=seed.z,span=2.*(1100./focal*d)+6.,top=camH+(horizon+60.)/focal*d+2.;
  float fall=mix(1.1,2.3,kind.x),X=seed.x*span+tr*11.5*(.85+.3*kind.y),Y=seed.y*top-tt*fall-tr*1.1*kind.z;
  X+=.35*sin(tt*(1.7+2.*kind.x)+kind.w*6.28)+.16*sin(tt*(4.3+3.*kind.y)+kind.z*6.28);Y+=.22*sin(tt*(2.1+2.*kind.z)+kind.x*6.28);
  float D=d+.3*sin(tt*(1.1+kind.y)+kind.w*9.);
  return vec3(X,Y,D);
}
void main(){
  float d=seed.z,span=2.*(1100./focal*d)+6.,top=camH+(horizon+60.)/focal*d+2.;
  vec3 a=where(t,trav),b=where(t-1./100.,travB);vec2 off=vec2(floor(a.x/span)*span,floor(a.y/top)*top);
  a.xy-=off;b.xy-=off;                                                       // same wrap for both ends, so no streak crosses the frame
  a.x-=span*.5;b.x-=span*.5;
  vec2 A2=vec2(960.+a.x*focal/a.z,horizon+(camH-a.y)*focal/a.z),B2=vec2(960.+b.x*focal/b.z,horizon+(camH-b.y)*focal/b.z);
  float size=(.0052+.0085*kind.w*kind.w)*focal/a.z,blur=abs(1./a.z-1./24.)*7.,rad=max(.62,sqrt(size*size+blur*blur));
  vec2 dir=A2-B2;float L=length(dir);dir=L>.001?dir/L:vec2(1,0);vec2 n=vec2(-dir.y,dir.x);
  float half_=L*.5+rad*1.6;vec2 c=(A2+B2)*.5+dir*p.x*half_+n*p.y*rad*1.6;q=vec2(p.x*half_,p.y*1.6);
  A=clamp(size*size/(rad*rad)*(rad*2.2)/(L+rad*2.2)*1.5,0.,.9);
  A*=step(range.x,d)*step(d,range.y)*(.72+.4*kind.z);
  q.x=p.x*half_/rad;E=L*.5/rad;
  gl_Position=vec4(c.x/960.-1.,1.-c.y/540.,0,1);
}`;
export const snowF = `#version 300 es
precision highp float;in vec2 q;in float A;flat in float E;out vec4 o;void main(){float e=max(abs(q.x)-E,0.);float a=A*exp(-(e*e+q.y*q.y)*1.5);o=vec4(vec3(1.02,1.10,1.20)*a,a);}`;

// Pass 4: grade. Cold blue-grey, low saturation, soft highlights, vignette and a trace of grain.
export const grade = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D img;uniform float frame,expo,plain;
${noise}
void main(){
  if(plain>.5){o=vec4(pow(clamp(texture(img,uv).rgb,0.,1.),vec3(1./2.2)),1.);return;}
  vec3 c=texture(img,uv).rgb*expo;float l=dot(c,vec3(.2126,.7152,.0722));
  float red=clamp((c.r-max(c.g,c.b))/(c.r+.004)*1.7,0.,1.);
  c=mix(vec3(l),c,mix(.30,.80,red));                                          // the crimson keeps more of its colour than the rest
  c*=mix(vec3(.93,.99,1.07),vec3(1.0),red*.8);
  vec2 v=(uv-vec2(.5,.47))*vec2(1.,.82);c*=1.-.62*smoothstep(.22,.78,length(v));
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14)*1.06;
  c=pow(clamp(c,0.,1.),vec3(1./2.2));
  vec2 g=gl_FragCoord.xy+vec2(frame*37.+.5,frame*17.);float n=h21(g)+h21(g+91.7)-1.;
  c+=n*.013*(1.-.5*l);
  o=vec4(c,1);
}`;
