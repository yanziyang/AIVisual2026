// Worked out once before the film: tiling noise, the sky, sea waves.
const TX = {};
const F_NOISE2 = `in vec2 uv;out vec4 o;
float h2(vec2 p,float n,float s){p=mod(p,n);vec3 q=fract(vec3(p.xyx+s*7.13)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 g2(vec2 p,float n,float s){float a=h2(p,n,s)*6.2831853;return vec2(cos(a),sin(a));}
float perlin(vec2 p,float n,float s){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);return 1.5*mix(mix(dot(g2(i,n,s),f),dot(g2(i+vec2(1,0),n,s),f-vec2(1,0)),u.x),mix(dot(g2(i+vec2(0,1),n,s),f-vec2(0,1)),dot(g2(i+1.,n,s),f-1.),u.x),u.y);}
float fbm(vec2 p,float n,float s,float g){float a=1.,r=0.,t=0.;for(int i=0;i<6;i++){r+=a*perlin(p*n,n,s+float(i));t+=a;a*=g;n*=2.;}return r/t;}
vec2 cell(vec2 p,float n,float s){p*=n;vec2 i=floor(p);float d=9.,e=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 c=i+vec2(x,y),q=c+vec2(h2(c,n,s),h2(c,n,s+5.));float l=length(p-q);if(l<d){e=d;d=l;}else e=min(e,l);}return vec2(d,e-d);}
float facet(vec2 p,float n,float s){p*=n;vec2 i=floor(p);float d=9.,r=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 c=i+vec2(x,y),q=c+vec2(h2(c,n,s),h2(c,n,s+5.));float l=dot(p-q,p-q)*(.7+.6*h2(c,n,s+9.));if(l<d){d=l;r=h2(c,n,s+13.)*.55+.22+dot(p-q,g2(c,n,s+17.))*.42;}}return r;}
void main(){vec2 wp=uv+.012*vec2(perlin(uv*9.,9.,70.),perlin(uv*9.,9.,71.))+.004*vec2(perlin(uv*41.,41.,72.),perlin(uv*41.,41.,73.));
 float r=facet(wp,5.,80.)*.40+facet(wp,13.,81.)*.27+facet(wp,31.,82.)*.17+facet(wp,71.,83.)*.10+(fbm(uv,30.,84.,.7)*.5+.5)*.14;
 vec2 w=uv+.02*vec2(perlin(uv*8.,8.,60.),perlin(uv*8.,8.,61.));float ck=smoothstep(0.,.10,cell(w,7.,40.).y)*.6+smoothstep(0.,.13,cell(w,19.,41.).y)*.4;
 o=vec4(r*.93-.10*(1.-ck),fbm(uv,40.,3.,.7)*.9+.5,fbm(uv,4.,31.,.55)*.95+.5,ck);}`;
// 3D cloud noise: x puffs with soft gaps, y large round billows, z small billows, w plain
const F_NOISE3 = `out vec4 o;uniform float uZ;const float N=128.;
uint uh(ivec3 p){uvec3 q=uvec3(p)*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;n^=n>>15;n*=2246822519u;return n^(n>>13);}
ivec3 wr(ivec3 p,int n){return ((p%n)+n)%n;}
float worley(vec3 p,int n,int s){p*=float(n);ivec3 i=ivec3(floor(p));float d=9.;for(int z=-1;z<2;z++)for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ivec3 c=i+ivec3(x,y,z);uint h=uh(wr(c,n)+s*101);vec3 q=vec3(c)+vec3(float(h&1023u),float((h>>10)&1023u),float((h>>20)&1023u))/1023.-p;d=min(d,dot(q,q));}return 1.-min(sqrt(d),1.);}
float gd(ivec3 i,vec3 d,int n,int s){uint h=uh(wr(i,n)+s*131);vec3 g=vec3(float(h&1023u),float((h>>10)&1023u),float((h>>20)&1023u))/511.5-1.;return dot(g,d);}
float pn(vec3 p,int n,int s){p*=float(n);vec3 q=floor(p),d=p-q,u=d*d*d*(d*(d*6.-15.)+10.);ivec3 i=ivec3(q);float r=0.;for(int k=0;k<8;k++){ivec3 e=ivec3(k&1,(k>>1)&1,k>>2);vec3 w=mix(1.-u,u,vec3(e));r+=w.x*w.y*w.z*gd(i+e,d-vec3(e),n,s);}return r;}
float wf(vec3 p,int n,int s){return worley(p,n,s)*.625+worley(p,n*2,s+1)*.25+worley(p,n*4,s+2)*.125;}
void main(){vec3 p=vec3(gl_FragCoord.xy,uZ+.5)/N;float a=1.,r=0.,t=0.;int n=4;for(int i=0;i<4;i++){r+=a*pn(p,n,i);t+=a;a*=.55;n*=2;}r=clamp(r/t*1.1+.5,0.,1.);float w=wf(p,4,9);
 o=vec4(clamp((r-(1.-w)*.55)/(1.-(1.-w)*.55),0.,1.),w,wf(p,9,20),r);}`;
// clear sky by single scattering, plus a constant share for repeated scattering; high thin cloud streaks; below the horizon: bright haze
const F_SKY = `in vec2 uv;out vec4 o;uniform sampler2D tN;uniform float uCi;uniform vec3 uLowC;${G_NOISE}
void main(){float v=uv.y*2.-1.,y=sign(v)*v*v,a=(uv.x-.5)*6.2831853,h=sqrt(max(0.,1.-y*y));vec3 d=vec3(sin(a)*h,y,cos(a)*h);float mu=dot(d,SUN),g=.78,PR=.0597*(1.+mu*mu),PM=.0796*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);
 const vec3 BR=vec3(5.8e-6,13.0e-6,29.5e-6);const float BM=9.e-6;float yy=max(y,.0),L=min(60000./max(yy,.05),240000.),dt=L/48.;vec3 c=vec3(0),od=vec3(0);
 for(int i=0;i<48;i++){float t=(float(i)+.5)*dt,al=600.+yy*t+t*t/1.27e7,r=exp(-al/8000.),m=exp(-al/1300.);vec3 k=BR*r+BM*m;od+=k*dt*.5;vec3 st=exp(-(BR*8000.*r+BM*1.1*1300.*m)/SUN.y*1.35);c+=(BR*r*PR+BM*m*PM)*dt*exp(-od)*st*vec3(23.,20.5,18.)+(BR*r+BM*m*.8)*dt*exp(-od)*vec3(.24,.27,.36);od+=k*dt*.5;}
 vec2 q=d.xz/(max(y,0.)+.10);q=mat2(.9,-.43,.43,.9)*q;float w=texture(tN,q*.031).z-.5,s=texture(tN,vec2(q.x*.021+w*.05,q.y*.10)).z*.62+texture(tN,q*vec2(.06,.21)+w*.12).z*.38;float ci=smoothstep(.50,.82,s+.22*(texture(tN,q*.013+.3).z-.5))*smoothstep(.02,.20,y);
 c=mix(c,c*.6+SUNC*vec3(.075,.070,.066)*(1.+2.2*pow(max(mu,0.),14.)),ci*uCi);
 if(y<0.)c=mix(c,uLowC*(1.+.6*pow(max(mu,0.),3.)),smoothstep(0.,-.10,y));o=vec4(c*vec3(1.03,.96,1.05),1.);}`;
// overcast: a low grey ceiling with rolls and ragged gaps, brighter towards the hidden sun, a pale strip along the horizon
const F_STORM = `in vec2 uv;out vec4 o;uniform sampler2D tN;${G_NOISE}
float roll(vec2 q){vec2 w=vec2(texture(tN,q*.021).z,texture(tN,q*.021+.37).z)-.5;float a=texture(tN,q*vec2(.034,.050)+w*.24).z,b=texture(tN,q*vec2(.083,.11)+w*.42+.2).z,c=texture(tN,q*vec2(.21,.26)+w*.7+.6).z,d=texture(tN,q*.055+w*.5).y;return a*.50+b*.29+c*.15+d*.07;}
void main(){float v=uv.y*2.-1.,y=sign(v)*v*v,a=(uv.x-.5)*6.2831853,h=sqrt(max(0.,1.-y*y));vec3 d=vec3(sin(a)*h,y,cos(a)*h);float mu=dot(d,SUN),az=dot(normalize(d.xz+1e-5),normalize(SUN.xz));vec2 q=d.xz/(max(y,0.)+.085)*1.15,s=normalize(SUN.xz);
 float n=roll(q),e=roll(q+s*.55),r=smoothstep(.33,.68,n),lit=clamp(.5+(e-n)*4.2,0.,1.);vec3 c=mix(vec3(.52,.58,.66),vec3(1.28,1.34,1.38),r)*mix(.74,1.22,lit);c*=.82+.42*pow(max(mu,0.),2.)+.9*pow(max(mu,0.),9.)*r;
 float hz=exp(-max(y,0.)*13.),gap=exp(-pow((y-.050)/.034,2.))*(.35+.65*smoothstep(-.2,1.,az));c=mix(c,vec3(.90,.98,1.04),hz*.72);c+=vec3(.95,.86,.68)*gap*.62*(.45+.8*texture(tN,vec2(a*.35,y*3.)).z);if(y<0.)c=vec3(.84,.92,.98);o=vec4(c*.98,1.);}`;
function tex3(nx, ny, nz, fmt, wrap) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_3D, t); gl.texStorage3D(gl.TEXTURE_3D, 1, fmt, nx, ny, nz); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_WRAP_R, wrap]]) gl.texParameteri(gl.TEXTURE_3D, k, v); return t; }
async function bake3(P, list, nx, ny, nz, sets, every = 8) { const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); use(P, sets); for (let z = 0; z < nz; z++) { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, nx, ny); list.forEach((t, i) => gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, t, 0, z)); gl.drawBuffers(list.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); use(P, { uZ: z }); fsq(); if (z % every === every - 1) { gl.finish(); await nextTick(); } } gl.deleteFramebuffer(fb); gl.deleteProgram(P.p); }
// one square of open sea: 56 waves whose lengths fit the tile exactly. rg = slope, b = height, a = sharpness of the crests, all scaled so that 1 is the usual size
const WAVES = (() => { const r = Rng(12), o = []; for (let i = 0; i < 56; i++) { const k = 2 + 46 * pow(i / 56, 1.9), a = .6 + (r() + r() + r() - 1.5) * 1.15, x = round(k * cos(a)), y = round(k * sin(a)); if (!x && !y) continue; const K = hypot(x, y); o.push([x, y, 1 / pow(K, 1.55), r() * 6.283]); } return o; })();
const waveAt = (u, v) => { let a = 0, b = 0, h = 0, q = 0; for (const w of WAVES) { const p = (u * w[0] + v * w[1]) * 2 * PI + w[3], e = exp(1.1 * (sin(p) - 1)), c = cos(p) * e * 1.1 * w[2]; a += w[0] * c; b += w[1] * c; h += w[2] * e; q += w[2] * hypot(w[0], w[1]) * e * sin(p); } return [a, b, h, q]; };
const WSTAT = (() => { const r = Rng(3), n = 3000, m = [0, 0, 0, 0], s = [0, 0, 0, 0]; for (let i = 0; i < n; i++) waveAt(r(), r()).forEach((v, k) => { m[k] += v / n; s[k] += v * v / n; }); return { m, k: s.map((v, i) => 1 / sqrt(v - m[i] * m[i])) }; })();
const SEAH = [.075 * 610 / (2 * PI) * WSTAT.k[0] / WSTAT.k[2], .095 * 83 / (2 * PI) * WSTAT.k[0] / WSTAT.k[2]];   // metres of height for one unit of the tile, at both scales
const F_WAVE = `in vec2 uv;out vec4 o;uniform vec4 uWv[${WAVES.length}],uM,uK;void main(){vec2 s=vec2(0);float h=0.,q=0.;for(int i=0;i<${WAVES.length};i++){vec4 w=uWv[i];float p=dot(uv,w.xy)*6.2831853+w.w,c=cos(p),n=sin(p),e=exp(1.1*(n-1.));h+=w.z*e;s+=w.xy*w.z*e*c*1.1;q+=w.z*length(w.xy)*e*n;}o=(vec4(s,h,q)-uM)*uK;}`;
async function bakeWorld() {
  const N2 = target(1024, 1024, gl.RGBA16F, false, { levels: 11, wrap: gl.REPEAT, aniso: 8 }); TX.noise = bake(N2, F_NOISE2, {}, { mips: true, strips: 4 }).tex;
  TX.vol = tex3(128, 128, 128, gl.RGBA8, gl.REPEAT); await bake3(program(FSQ, F_NOISE3), [TX.vol], 128, 128, 128, {}, 8);
  for (const [k, l] of Object.entries(LIGHTS)) TX['sky_' + k] = bake(target(2048, 1024, gl.RGBA16F, false, { levels: 9, wrapS: gl.REPEAT }), k === 'storm' ? F_STORM : F_SKY, { tN: TX.noise, SUN: l.dir, SUNC: l.sun, SKYC: l.sky, uCi: k === 'gold' ? .55 : .22, uLowC: k === 'gold' ? [1.25, .92, .70] : [1.05, 1.18, 1.32] }, { mips: true, strips: 8 }).tex;
  TX.wave = bake(target(1024, 1024, gl.RGBA16F, false, { levels: 11, wrap: gl.REPEAT, aniso: 12 }), F_WAVE, { uWv: new Float32Array(WAVES.flat()), uM: WSTAT.m, uK: WSTAT.k }, { mips: true, strips: 8 }).tex;
}
