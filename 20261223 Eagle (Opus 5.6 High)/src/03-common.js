// Shared shader code: colour bands, air, land height, noise.  Every colour is a vec4 of light in four bands: red, green, blue, violet (about 610, 540, 465 and 414 nm).
const SUN = nrm([-.30, .50, .80]);        // x east, z south: late-September sun, 30 degrees high, a little west of south
const BETA_R = [6.5e-6, 13.0e-6, 29.0e-6, 42.0e-6], BETA_M = 1.5e-5, HR = 8000, HM = 1300;   // scattering per metre at 1200 m above sea level
const FAR_N = 1024, FAR_M = 40, HERO_N = 2048, HERO_M = 5, WL = 160, LAKE = [-4300, 900];
const waterY = x => WL + max(0, x - LAKE[1]) * .0045 - max(0, LAKE[0] - x) * .006;
const G_COMMON = `
const vec4 BR=vec4(${BETA_R.map(v => v.toExponential()).join(',')});const float BM=${BETA_M.toExponential()},HR=${HR}.,HM=${HM}.,PI=3.14159265,WL=${WL}.;
const vec3 SUN=vec3(${SUN.map(v => v.toFixed(6)).join(',')});
uniform vec3 uCam;uniform sampler2D tHaze,tN,tD,tCloudSh;uniform float uTime;
float sat(float x){return clamp(x,0.,1.);}
float hash1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float hash1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
// sunlight and skylight as they arrive on the ground, in the four bands
const vec4 SUNC=vec4(11.4,10.2,8.0,5.3),SKYC=vec4(1.02,1.42,2.25,2.05);
vec2 dome(vec3 d){return vec2(atan(d.x,-d.z)/(2.*PI)+.5,sqrt(max(d.y,0.)));}
// air between the eye and a point: light lost, and sunlit haze added (its colour is the sky just above the horizon in the same direction)
vec4 air(vec4 c,vec3 p){vec3 v=p-uCam;float t=length(v),dy=v.y;vec3 d=v/t;float a=uCam.y-WL,e=a+dy,s=abs(dy)<1.?1.:dy;
  float oR=abs(dy)<1.?exp(-a/HR)*t:HR*(exp(-a/HR)-exp(-e/HR))/s*t,oM=abs(dy)<1.?exp(-a/HM)*t:HM*(exp(-a/HM)-exp(-e/HM))/s*t;
  vec4 T=exp(-(BR*oR+BM*oM*vec4(1.,1.03,1.08,1.12)));vec3 q=vec3(d.x,max(d.y,.0)*.5+.012,d.z);return c*T+texture(tHaze,dome(normalize(q)))*(1.-T);}
float cloudShade(vec3 p){vec2 q=(p.xz-SUN.xz/SUN.y*(p.y-WL))/12000.+vec2(uTime*.0006,.0);return texture(tCloudSh,q).x;}
`;
// height of the land: a hero square of 10 km at 5 m, inside a 41 km square at 40 m, both read with a smooth cubic filter
const G_LAND = `
uniform sampler2D tHero,tFar;
float cub(sampler2D t,vec2 st,float n){st=st*n-.5;vec2 i=floor(st),f=st-i,f2=f*f,f3=f2*f;vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3;vec4 h=vec4(i-1.+w1/g0,i+1.+w3/g1)+.5;h/=n;
  return g0.y*(g0.x*textureLod(t,h.xy,0.).x+g1.x*textureLod(t,h.zy,0.).x)+g1.y*(g0.x*textureLod(t,h.xw,0.).x+g1.x*textureLod(t,h.zw,0.).x);}
float heroK(vec2 p){vec2 a=abs(p);return smoothstep(5050.,4650.,max(a.x,a.y));}
float land(vec2 p){float k=heroK(p),r=0.;if(k<1.)r=cub(tFar,p/${FAR_N * FAR_M}.+.5,${FAR_N}.);if(k>0.)r=mix(r,cub(tHero,p/${HERO_N * HERO_M}.+.5,${HERO_N}.),k);return r;}
float landFast(vec2 p){float k=heroK(p);return mix(textureLod(tFar,p/${FAR_N * FAR_M}.+.5,0.).x,textureLod(tHero,p/${HERO_N * HERO_M}.+.5,0.).x,k);}
float waterY(float x){return ${WL}.+max(0.,x-${LAKE[1]}.)*.0045-max(0.,${LAKE[0]}.-x)*.006;}
`;
// the same height on the processor, for trees, animals and the flight path
const LAND = {};
const cubJS = (h, N, m) => (x, z) => { const u = x / m + N / 2 - .5, v = z / m + N / 2 - .5, i = floor(u), j = floor(v), w = t => { const s = 1 - t; return [s * s * s / 6, (4 - 6 * t * t + 3 * t * t * t) / 6, (4 - 6 * s * s + 3 * s * s * s) / 6, t * t * t / 6]; }, a = w(u - i), b = w(v - j); let r = 0; for (let q = 0; q < 4; q++) { const J = clamp(j + q - 1, 0, N - 1) * N; for (let p = 0; p < 4; p++) r += a[p] * b[q] * h[J + clamp(i + p - 1, 0, N - 1)]; } return r; };
const land = (x, z) => { const k = 1 - smooth(4650, 5050, max(abs(x), abs(z))); return k >= 1 ? LAND.hero(x, z) : k <= 0 ? LAND.far(x, z) : lerp(LAND.far(x, z), LAND.hero(x, z), k); };
const landN = (x, z, e = 4) => nrm([land(x - e, z) - land(x + e, z), 2 * e, land(x, z - e) - land(x, z + e)]);
