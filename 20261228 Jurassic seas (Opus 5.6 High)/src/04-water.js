// Light in water: waves, caustics, colour loss with distance, and the lighting shared by everything that is drawn.
const F_WAVE = `uniform vec4 uK[56];uniform int uN;in vec2 uv;out vec4 o;void main(){vec4 s=vec4(0.);for(int i=0;i<uN;i++){float a=dot(uK[i].xy,uv)*6.2831853+uK[i].w;float S=sin(a),C=cos(a);s+=uK[i].z*vec4(S,C*uK[i].x*6.2831853,C*uK[i].y*6.2831853,0.);}o=s;}`;
// parallel rays pass through the wavy surface; where the bent grid is squeezed together the light is brighter
const V_CAUST = `uniform sampler2D tW;uniform float uTile,uFocus;out vec2 a;const int N=420;void main(){int q=gl_VertexID/6,c=gl_VertexID%6;ivec2 g=ivec2(q%N,q/N)+ivec2(c==1||c==2||c==4?1:0,c==2||c==4||c==5?1:0);vec2 u=vec2(g)/float(N)*1.24-.12;vec3 w=textureLod(tW,u,0.).yzw;a=u;vec2 d=-w.xy/uTile*uFocus*.25/uTile;gl_Position=vec4((u+d)*2.-1.,0.,1.);}`;
const F_CAUST = `in vec2 a;out vec4 o;void main(){vec2 x=dFdx(a),y=dFdy(a);o=vec4(min(abs(x.x*y.y-x.y*y.x)*1048576.,9.));}`;
const G_NOISE = `uniform sampler3D tN;
vec4 nz(vec3 p){return texture(tN,p);}          // xyz: slope, w: height, repeats every 1
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
const G_WATER = G_NOISE + `
uniform vec3 uCam,uSun,uSunC,uAmb,uDeep,uSig;uniform float uKd,uT,uSeed,uAir,uCau,uShaft,uG;uniform sampler2D tCau,tWF,tWB;
uniform highp sampler2DShadow tSh;uniform mat4 uSM;uniform vec4 uSwell;uniform vec4 uBump[3];uniform float uSkyK;
// how much sunlight is left at a depth
vec3 downT(float y){return exp(uSig*uKd*min(y,0.));}
// light that the water itself sends from direction d at height y
vec3 glow(vec3 d,float y){float u=d.y*.5+.5;vec3 c=mix(uDeep,uAmb,pow(u,1.7));float s=max(dot(d,uSun),0.);c+=uSunC*uAmb*(.055*pow(s,5.)+.10*pow(s,28.));return c*downT(y);}
vec2 sunUV(vec3 p){return p.xz-uSun.xz/uSun.y*p.y;}
float caustic(vec3 p,float b){vec2 q=sunUV(p);float a=texture(tCau,q/7.,b).r,c=texture(tCau,mat2(.8,.6,-.6,.8)*q/12.7+.3,b).r;return mix(1.,mix(a,c,.45)*.55+a*c*.45,uCau);}
float shafts(vec3 p){vec2 q=sunUV(p);float a=textureLod(tCau,q/19.+uT*.004,3.4).r,c=textureLod(tCau,mat2(.6,.8,-.8,.6)*q/47.-uT*.003,3.2).r;a=a*.6+c*.4;return mix(1.,clamp((a-.72)*3.6,0.,3.2),uShaft);}
float shadowAt(vec3 p,float r){vec4 q=uSM*vec4(p,1.);vec3 s=q.xyz*.5+.5;if(any(lessThan(s.xy,vec2(.002)))||any(greaterThan(s.xy,vec2(.998)))||s.z>1.)return 1.;s.xy+=r*(vec2(h1(p*91.+uSeed),h1(p.zxy*77.+uSeed*1.7))-.5)*2.;return texture(tSh,vec3(s.xy,s.z-.0012));}
vec3 fogged(vec3 c,vec3 p){vec3 v=p-uCam;float d=length(v);v/=d;if(uAir>.5){float f=1.-exp(-d*uG);return mix(c,uAmb,f);}vec3 T=exp(-uSig*d);return c*T+glow(v,uCam.y+v.y*min(d,14.)*.5)*(1.-T);}
vec3 skyc(vec3 d){float s=max(dot(d,uSun),0.);float h=max(d.y,0.);
 if(uSkyK<.5){vec3 c=mix(vec3(.62,.80,.95),vec3(.10,.28,.62),pow(h,.55))*1.25;return c+vec3(1.,.93,.8)*(9.*pow(s,900.)+1.5*pow(s,60.)+.4*pow(s,8.));}
 vec3 c=mix(vec3(1.05,.40,.15),vec3(.26,.22,.36),smoothstep(.0,.30,h));c=mix(c,vec3(.055,.095,.24),smoothstep(.15,.9,h));c=mix(c,vec3(.50,.20,.22),.55*exp(-h*9.)*(1.-s*s));c+=vec3(1.7,.62,.16)*(.30*pow(s,6.)+.9*pow(s,60.));
 vec2 q=d.xz/(d.y+.16);float n=nz(vec3(q*.055+uT*.0006,.3)).w*.6+nz(vec3(q*.17,.7)).w*.28+nz(vec3(q*.5,.1)).w*.12;n+=.10;float cl=smoothstep(.0,.26,n)*smoothstep(.03,.16,d.y);vec3 lit=mix(vec3(.16,.12,.22),vec3(2.1,.80,.34),pow(s,2.)*.8+.13);lit+=vec3(3.,1.3,.5)*pow(s,14.)*(1.-cl*.6);c=mix(c,lit,cl*.85);
 return c+vec3(60.,34.,14.)*smoothstep(.99955,.99985,s);}
// everything is lit here. tr: how much light shines through (thin fins)
vec3 lit(vec3 al,vec3 n,vec3 p,float ao,float ro,float f0,float tr,float cb){
 vec3 V=normalize(uCam-p),H=normalize(V+uSun);float nl=dot(n,uSun),nv=max(dot(n,V),.02),sh=shadowAt(p+n*.03,uAir>.5?.0010:.0022);
 vec3 T=uAir>.5?vec3(1.):downT(p.y),S=uSunC*T*sh;if(uAir<.5)S*=caustic(p,cb);
 float w=uAir>.5?.12:.22;vec3 d=S*max((nl+w)/(1.+w),0.)/(1.+w);d+=S*tr*(.35+.65*max(-nl,0.))*mix(vec3(1.),al*3.,.5);
 vec3 R=reflect(-V,n),A,Rf;if(uAir>.5){A=mix(vec3(.10,.09,.11),vec3(.42,.36,.46),n.y*.5+.5)*1.1+vec3(.55,.24,.09)*max(dot(n,normalize(vec3(uSun.x,.1,uSun.z))),0.);Rf=skyc(normalize(vec3(R.x,abs(R.y)*.9+.02,R.z)));Rf=min(Rf,vec3(6.));}
 else{A=glow(n,p.y)*1.15+uAmb*T*.10+uDeep*T*.6;Rf=glow(R,p.y);}
 float a=ro*ro,nh=max(dot(n,H),0.),D=a*a/(3.1416*pow(nh*nh*(a*a-1.)+1.,2.)),F=f0+(1.-f0)*pow(1.-max(dot(V,H),0.),5.),Fv=f0+(max(1.-ro,f0)-f0)*pow(1.-nv,5.);
 return al*(d+A*ao)+S*max(nl,0.)*min(D*F*.25/max(nv,.25),12.)+Rf*Fv*ao*(1.-ro*.5);}
// height and slope of the sea surface
vec3 sea(vec2 x,float lod){vec3 b=textureLod(tWB,x/64.,lod*.6).xyz*uSwell.x,f=textureLod(tWF,x/7.,lod).xyz*uSwell.y;vec3 r=vec3(b.x+f.x,b.yz/64.+f.yz/7.);if(uAir>.5){vec3 e=textureLod(tWF,mat2(.6,.8,-.8,.6)*x/2.3,lod+1.6).xyz*uSwell.y;r.yz+=mat2(.6,-.8,.8,.6)*e.yz/7.*.9;}for(int i=0;i<3;i++){vec4 q=uBump[i];if(q.z==0.)continue;vec2 d=x-q.xy;float R=q.w,l=length(d)+1e-4,g=q.z*exp(-l*l/(R*R)),k=6.2831/(R*1.1),rg=.35*q.z*exp(-pow((l-1.7*R)/(.9*R),2.));r.x+=g+rg*sin(l*k-uT*5.);r.yz+=d/l*(-2.*l/(R*R)*g+rg*k*cos(l*k-uT*5.));}return r;}
`;
const F_NOISE3 = `uniform float uZ;in vec2 uv;out vec4 o;vec3 H(ivec3 p,int m){p=((p%m)+m)%m;uvec3 q=uvec3(p)*uvec3(1597334677u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334677u;uvec3 r=n*uvec3(1u,16807u,48271u);r^=r>>15;r*=2246822519u;r^=r>>13;return vec3(r)*(2./4294967295.)-1.;}
vec4 G(vec3 x,int m){x*=float(m);ivec3 i=ivec3(floor(x));vec3 w=fract(x),u=w*w*w*(w*(w*6.-15.)+10.),du=30.*w*w*(w*(w-2.)+1.);float v[8];vec3 g[8];for(int k=0;k<8;k++){ivec3 e=ivec3(k&1,k>>1&1,k>>2);g[k]=H(i+e,m);v[k]=dot(g[k],w-vec3(e));}
float k0=v[0],k1=v[1]-v[0],k2=v[2]-v[0],k3=v[4]-v[0],k4=v[0]-v[1]-v[2]+v[3],k5=v[0]-v[2]-v[4]+v[6],k6=v[0]-v[1]-v[4]+v[5],k7=-v[0]+v[1]+v[2]-v[3]+v[4]-v[5]-v[6]+v[7];
float h=k0+u.x*k1+u.y*k2+u.z*k3+u.x*u.y*k4+u.y*u.z*k5+u.z*u.x*k6+u.x*u.y*u.z*k7;vec3 d=g[0]+u.x*(g[1]-g[0])+u.y*(g[2]-g[0])+u.z*(g[4]-g[0])+u.x*u.y*(g[0]-g[1]-g[2]+g[3])+u.y*u.z*(g[0]-g[2]-g[4]+g[6])+u.z*u.x*(g[0]-g[1]-g[4]+g[5])+u.x*u.y*u.z*(-g[0]+g[1]+g[2]-g[3]+g[4]-g[5]-g[6]+g[7])+du*(vec3(k1,k2,k3)+u.yzx*vec3(k4,k5,k6)+u.zxy*vec3(k6,k4,k5)+u.yzx*u.zxy*k7);return vec4(d,h);}
void main(){vec3 p=vec3(uv,uZ);vec4 s=vec4(0.);float a=1.;for(int m=4;m<=32;m*=2){s+=a*G(p,m);a*=.5;}o=s*vec4(.5,.5,.5,1.);}`;
// waves that repeat over one tile; wavelength in tiles, so directions are whole numbers
const WAVES = { fine: [], big: [] };
{ const q = Rng(12); const mk = (L, n, lo, hi, tile, slope, spread) => { while (L.length < n) { const m = lo * pow(hi / lo, q()), a = (q() - .5) * spread + .5, x = round(m * cos(a)), y = round(m * sin(a)), k = hypot(x, y); if (k < lo * .8) continue; const len = tile / k; L.push({ x, y, a: slope * len / 6.283 * (.6 + .8 * q()), w: sqrt(9.81 * 6.283 / len), p: q() * 6.283 }); } }; mk(WAVES.fine, 44, 2, 17, 7, .050, 5.4); mk(WAVES.big, 40, 2, 40, 64, .034, 2.6); }
function initWater() {
  const n3 = gl.createTexture(), N = 96; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_3D, n3); gl.texStorage3D(gl.TEXTURE_3D, 7, gl.RGBA16F, N, N, N); const P = program(FSQ, F_NOISE3), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, N, N); for (let z = 0; z < N; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, n3, 0, z); use(P, { uZ: (z + .5) / N }); fsq(); } gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_3D, n3); gl.generateMipmap(gl.TEXTURE_3D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D, k, v); gl.bindTexture(gl.TEXTURE_3D, null); TX.noise = n3;
  const o = { levels: 10, wrap: gl.REPEAT }; TX.wf = target(512, 512, gl.RGBA16F, false, o); TX.wb = target(512, 512, gl.RGBA16F, false, o); TX.cau = target(1024, 1024, gl.R16F, false, { levels: 11, wrap: gl.REPEAT, aniso: 8 }); R.wave = program(FSQ, F_WAVE); R.caust = program(V_CAUST, F_CAUST);
}
const TX = {}, R = {};
// Rays are followed far past the point where the waves focus them, so a small change of the waves moves them a long way.
// At real speed the light would be new in every frame; it gets waves of its own that run at a fraction of the speed.
const LIGHT_PACE = .15;
function wave(T, L, t) { const k = new Float32Array(56 * 4); L.forEach((w, i) => k.set([w.x, w.y, w.a, (w.p - w.w * t) % 6.2831853], i * 4)); bindT(T); use(R.wave, { uK: k, uN: L.length }); fsq(); edit(T.tex); gl.generateMipmap(gl.TEXTURE_2D); }
function waves(t) {
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); wave(TX.wf, WAVES.fine, t * LIGHT_PACE);
  bindT(TX.cau); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use(R.caust, { tW: TX.wf, uTile: 7, uFocus: 26 }); gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 420 * 420 * 6); gl.disable(gl.BLEND); edit(TX.cau.tex); gl.generateMipmap(gl.TEXTURE_2D);
  wave(TX.wf, WAVES.fine, t); wave(TX.wb, WAVES.big, t);
}
const bindT = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); };
