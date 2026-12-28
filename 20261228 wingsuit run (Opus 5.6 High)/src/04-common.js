// Shared shader code: noise, the flight line, sky lookup, sunlight and shadow, the light volume inside the crack.
const f = v => { const s = String(v), q = /[.e]/.test(s) ? s : s + '.'; return v < 0 ? `(${q})` : q; }, v3 = a => `vec3(${a.map(f).join(',')})`;
const G_NOISE = `
const vec3 SUN=${v3(SUN.map(v => +v.toFixed(6)))};
float sat(float x){return clamp(x,0.,1.);}
uint uh(ivec3 p){uvec3 q=uvec3(p)*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;n^=n>>15;n*=2246822519u;return n^(n>>13);}
float h1(int i){return float(uh(ivec3(i,7,13)))/4294967295.;}
float h3(ivec3 p){return float(uh(p))/4294967295.;}
float gd(ivec3 i,vec3 d){uint n=uh(i);vec3 g=vec3(float(n&1023u),float((n>>10)&1023u),float((n>>20)&1023u))/511.5-1.;return dot(g,d);}
float gn(vec3 p){vec3 q=floor(p),d=p-q,u=d*d*d*(d*(d*6.-15.)+10.);ivec3 i=ivec3(q);
 return 1.1*mix(mix(mix(gd(i,d),gd(i+ivec3(1,0,0),d-vec3(1,0,0)),u.x),mix(gd(i+ivec3(0,1,0),d-vec3(0,1,0)),gd(i+ivec3(1,1,0),d-vec3(1,1,0)),u.x),u.y),
  mix(mix(gd(i+ivec3(0,0,1),d-vec3(0,0,1)),gd(i+ivec3(1,0,1),d-vec3(1,0,1)),u.x),mix(gd(i+ivec3(0,1,1),d-vec3(0,1,1)),gd(i+ivec3(1,1,1),d-vec3(1,1,1)),u.x),u.y),u.z);}
float rdg(vec3 p){return 1.-2.*abs(gn(p));}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
uniform sampler2D tPath;
vec4 path(float z){float u=clamp((z-${f(Z0)})/${f(ZS)},0.,${f(ZN - 1.01)});int i=int(u);float k=u-float(i);ivec2 a=ivec2(i&2047,i>>11),b=ivec2((i+1)&2047,(i+1)>>11);return mix(texelFetch(tPath,a,0),texelFetch(tPath,b,0),k);}
`;
// light arriving from the sun and the open sky (linear RGB), late golden light
const SUNC = [13.5, 9.6, 5.7], SKYC = [.80, 1.12, 1.75];
const G_LIGHT = `
const vec3 SUNC=${v3(SUNC)},SKYC=${v3(SKYC)};
uniform sampler2D tSky;
vec2 domeUV(vec3 d){return vec2(atan(d.x,d.z)*.159154943+.5,.5+.5*sign(d.y)*sqrt(abs(d.y)));}
vec3 skyAt(vec3 d){return textureLod(tSky,domeUV(d),0.).rgb;}
vec3 skyBlur(vec3 d,float l){return textureLod(tSky,domeUV(d),l).rgb;}
// air: thin blue haze plus a warm layer lying on the clouds; what is lost is replaced by the sky colour just above the horizon that way
vec3 airT(vec3 ro,vec3 p){vec3 v=p-ro;float t=length(v),dy=v.y,H=900.,a=ro.y,e=p.y;float o=abs(dy)<1.?exp(-a/H)*t:H*(exp(-a/H)-exp(-e/H))/dy*t;return exp(-(vec3(.9e-5,1.7e-5,3.4e-5)*t+vec3(4.6e-5,5.0e-5,5.6e-5)*o));}
vec3 air(vec3 c,vec3 ro,vec3 p){vec3 T=airT(ro,p),d=normalize(p-ro);return c*T+skyBlur(normalize(vec3(d.x,max(d.y,0.)*.4+.035,d.z)),3.)*(1.-T)*.92;}
`;
const G_SHADOW = `
uniform sampler2DShadow tS0,tS1,tS2,tS3;uniform mat4 uS[4];uniform vec4 uSB;uniform vec2 uJit;
float sTap(sampler2DShadow t,vec3 q,float b,float r,vec2 j){return texture(t,vec3(q.xy+j*r,q.z-b));}
float sunVis(vec3 p,vec2 j){
 vec3 q=(uS[0]*vec4(p,1.)).xyz*.5+.5;if(uSB.x>0.&&all(lessThan(abs(q-.5),vec3(.49)))){float s=sTap(tS0,q,.0012,.0016,j);if(s<=0.)return 0.;
  vec3 w=(uS[1]*vec4(p,1.)).xyz*.5+.5;if(all(lessThan(abs(w-.5),vec3(.49))))return s*sTap(tS1,w,.0006,.0012,j);return s*sTap(tS2,(uS[2]*vec4(p,1.)).xyz*.5+.5,.0008,.001,j);}
 q=(uS[1]*vec4(p,1.)).xyz*.5+.5;if(all(lessThan(abs(q-.5),vec3(.49))))return sTap(tS1,q,.0005,.0014,j);
 q=(uS[2]*vec4(p,1.)).xyz*.5+.5;if(all(lessThan(abs(q-.5),vec3(.49))))return sTap(tS2,q,.0007,.0010,j);
 q=(uS[3]*vec4(p,1.)).xyz*.5+.5;if(all(lessThan(abs(q-.5),vec3(.495))))return sTap(tS3,q,.0012,.0007,j);return 1.;}
`;
// Bounced light inside the crack: first-order spherical harmonics on a grid that follows the flight line.
const GI = { nx: 56, ny: 64, nz: 208, hx: 42, y0: -62, y1: 178, z0: 585, z1: 1115 };
const G_GI = `
uniform highp sampler3D tG0,tG1,tG2;
vec4 giUV(vec3 p){vec4 P=path(p.z);vec3 u=vec3((p.x-P.x)/${f(GI.hx * 2)}+.5,(p.y-P.y-${f(GI.y0)})/${f(GI.y1 - GI.y0)},(p.z-${f(GI.z0)})/${f(GI.z1 - GI.z0)});vec3 e=min(u,1.-u)*vec3(3.2,6.,9.);return vec4(u,smoothstep(0.,1.,e.x)*smoothstep(0.,1.,e.y)*smoothstep(.15,1.,e.z));}
vec3 openSky(vec3 n){float u=n.y*.5+.5;vec3 low=vec3(.86,.72,.60)*.85;return mix(low,SKYC,smoothstep(.15,.85,u))*(.74+.31*n.z)+vec3(1.3,.86,.50)*pow(sat(dot(n,normalize(SUN*vec3(1.,.3,1.)))*.5+.5),2.5)*.62;}
vec3 ambient(vec3 p,vec3 n,float ao){vec4 g=giUV(p);vec3 o=openSky(n)*ao;if(g.w<=0.)return o;vec4 a=textureLod(tG0,g.xyz,0.),b=textureLod(tG1,g.xyz,0.),c=textureLod(tG2,g.xyz,0.);vec4 k=vec4(1.,n*1.02);return mix(o,max(vec3(dot(a,k),dot(b,k),dot(c,k)),a.x*.12)*mix(.55,1.,ao),g.w);}
`;
