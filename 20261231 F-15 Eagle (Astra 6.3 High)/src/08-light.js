// Shared shader code: noise, sky, haze, clouds and their shadow, jet shadows.
const f = v => { const s = String(v), q = /[.e]/.test(s) ? s : s + '.'; return v < 0 ? `(${q})` : q; }, v3 = a => `vec3(${a.map(f).join(',')})`;
// three kinds of light: under the storm, high sun above it, last sun of the day. dir = towards the sun; sun, sky = colours; bake = how the sky picture is made
const LIGHTS = {
  storm: { dir: nrm([.45, .62, .64]), sun: [1.55, 1.62, 1.70], sky: [1.18, 1.30, 1.42], mist: 1.7e-4, amp: 1.75, foam: .62, split: .35 },
  day: { dir: nrm([-.52, .60, .61]), sun: [20.5, 18.6, 16.0], sky: [.66, 1.10, 2.0], mist: 0, amp: 1, foam: 0, split: .25 },
  gold: { dir: nrm([.20, .125, .972]), sun: [17.5, 9.6, 4.1], sky: [.62, .76, 1.18], mist: 0, amp: .8, foam: 0, split: .7 },
};
let SUN = LIGHTS.day.dir;
const G_NOISE = `
uniform vec3 SUN,SUNC,SKYC;
float sat(float x){return clamp(x,0.,1.);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
`;
const G_LIGHT = `
uniform sampler2D tSky;uniform vec3 uLow;uniform float uMist;
vec2 domeUV(vec3 d){return vec2(atan(d.x,d.z)*.159154943+.5,.5+.5*sign(d.y)*sqrt(abs(d.y)));}
vec3 skyAt(vec3 d){return textureLod(tSky,domeUV(d),0.).rgb;}
vec3 skyBlur(vec3 d,float l){return textureLod(tSky,domeUV(d),l).rgb;}
// haze: thin blue air plus a warm layer near the sea; what is lost is replaced by the sky just above the horizon in that direction
vec3 airT(vec3 ro,vec3 p){vec3 v=p-ro;float t=length(v),dy=v.y,H=1100.,a=max(ro.y,0.),e=max(p.y,0.);float o=abs(dy)<1.?exp(-a/H)*t:H*(exp(-a/H)-exp(-e/H))/dy*t;return exp(-(vec3(.4e-5,.8e-5,1.9e-5)*t+vec3(2.0e-5,2.3e-5,2.9e-5)*o)-uMist*t);}
vec3 hazeC(vec3 d){return skyBlur(normalize(vec3(d.x,max(d.y,0.)*.4+.035,d.z)),3.)*.92;}
vec3 air(vec3 c,vec3 ro,vec3 p){vec3 T=airT(ro,p);return c*T+hazeC(normalize(p-ro))*(1.-T);}
// light from everything that is not the sun, for a surface facing n; uLow is what lies below (sea or cloud tops)
vec3 openSky(vec3 n){float u=n.y*.5+.5;return mix(uLow,SKYC,smoothstep(.15,.85,u))*(.80+.25*n.z)+SUNC*vec3(.075,.070,.066)*pow(sat(dot(n,normalize(SUN*vec3(1.,.3,1.)))*.5+.5),2.5)*.55;}
vec3 envAt(vec3 R,float l){vec3 up=skyBlur(normalize(vec3(R.x,max(R.y,.012),R.z)),l),lo=mix(uLow*(1.05+.5*pow(sat(dot(normalize(vec3(R.x,-R.y,R.z)),SUN)),6.)),hazeC(R),smoothstep(-.22,-.0,R.y));float w=.015+.05*l*.4;return mix(lo,up,smoothstep(-w,w,R.y));}
`;
const G_SHADOW = `
uniform highp sampler2DShadow tS0,tS1;uniform mat4 uS[2];uniform vec4 uSB;
float sTap(sampler2DShadow t,vec4 q4,float b,float r,vec2 j){vec3 q=q4.xyz*.5+.5;if(any(greaterThan(abs(q-.5),vec3(.495))))return 1.;return texture(t,vec3(q.xy+j*r,q.z-b));}
float sunVis(vec3 p,vec2 j){float s=1.;if(uSB.x>0.)s*=sTap(tS0,uS[0]*vec4(p,1.),.0011,.0011,j);if(uSB.y>0.)s*=sTap(tS1,uS[1]*vec4(p,1.),.0013,.0013,j);return s;}
`;
// ---- clouds. uCl: towers threshold, base, height scale, deck strength; uCan: corridor amplitude, wavelength, half width, height; uOff: offset of the sky map
const G_CLOUD = `
uniform highp sampler3D tV;uniform float uT;uniform vec4 uCl,uCan,uDeck;uniform vec2 uOff;uniform vec4 uHole;
float canX(float z){return uCan.x*sin(z/uCan.y);}
float cShape(vec3 p){vec2 q=p.xz+uOff+uT*vec2(4.,2.);
 if(uCl.y>850.){vec3 dv=textureLod(tV,vec3(q.x,p.y,q.y)/2700.,0.).xyz;q=(q+vec2(.13,-.10)*(p.y-uCl.y)+235.*(dv.xy-.48))*.77;}vec4 a=textureLod(tV,vec3(q.x,300.,q.y)/7400.,0.),a2=textureLod(tV,vec3(q.y,900.,q.x)/2900.,0.),b=textureLod(tV,(vec3(q.x,p.y,q.y))/1250.,0.);
 float cov=a.w*.62+a2.w*.38-uCl.x,s=-9.;
 if(uCl.x<.9){float top=uCl.y+cov*uCl.z;s=min(min((top-p.y)/170.,(p.y-uCl.y)/60.),cov*22.)+(b.y-.52)*2.3*smoothstep(-60.,260.,p.y-uCl.y);}
 if(uDeck.w>0.){float top=uDeck.x+(a.w-.5)*uDeck.y+(b.y-.55)*uDeck.z+(a2.w-.5)*uDeck.y*.6;s=max(s,(top-p.y)/95.);s=min(s,(p.y-uDeck.x+900.)/90.);}
 if(uCan.z>0.){float d=length(vec2(p.x-canX(p.z),(p.y-uCan.w)*.55));s-=2.4*smoothstep(uCan.z*1.7,uCan.z*.75,d+(b.y-.5)*uCan.z*.7);}
 if(uHole.w>0.){float d=length(p-uHole.xyz);s-=2.2*smoothstep(uHole.w*1.4,uHole.w*.6,d);}
 return s;}
float cDens(vec3 p,float t,bool fine){float s=cShape(p);if(s<-1.1)return s;s=min(s,1.2);vec3 w=vec3(uT*5.,-uT*2.,uT*3.);
 vec4 m=textureLod(tV,(p+w)/430.,0.);float d=s*1.1+(m.y-.60)*2.0+(m.z-.55)*.8;
 if(fine&&d<1.4){vec4 q=textureLod(tV,(p+w*2.)/118.,0.);d-=(1.-sat(d*.7))*(1.-q.z)*1.15*smoothstep(5200.,900.,t)-.24;if(t<700.){q=textureLod(tV,(p-w*2.)/31.,0.);d-=(1.-sat(d))*(1.-q.y)*.8*smoothstep(700.,150.,t);if(t<150.){q=textureLod(tV,(p-w*2.)/9.7,0.);d-=(1.-sat(d*.8))*(1.-q.y)*.7*smoothstep(150.,40.,t)-.1;}}}
 return d;}
float cloudShade(vec3 p){float o=0.;for(int i=0;i<4;i++){float h=900.+float(i)*420.;if(h<p.y)continue;vec3 q=p+SUN*((h-p.y)/SUN.y);o+=max(cShape(q),0.);}return exp(-o*1.6);}
`;
