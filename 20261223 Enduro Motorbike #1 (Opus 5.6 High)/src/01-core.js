// Small maths kit, seeded random numbers, the tiling noise texture and the GLSL shared by every material.
const { PI, sin, cos, abs, min, max, sqrt, floor, exp, pow, atan2, hypot, sign, round, acos, asin, tan } = Math;
const TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const wrapPi = a => a - TAU * round(a / TAU);
const rng = seed => () => {
  seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
// integer hash -> 0..1, then smooth noise in -1..1
const ih = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1440662683) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const noise1 = (x, seed = 0) => { const i = floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(ih(i, seed), ih(i + 1, seed), u) * 2 - 1; };
const noise2 = (x, y, seed = 0) => {
  const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(ih(i, j, seed), ih(i + 1, j, seed), u), lerp(ih(i, j + 1, seed), ih(i + 1, j + 1, seed), u), v) * 2 - 1;
};
const noise3 = (x, y, z, s = 0) => { const k = floor(z), f = z - k, w = f * f * (3 - 2 * f); return lerp(noise2(x, y, k * 31 + s), noise2(x, y, k * 31 + 31 + s), w); };
const fbm2 = (x, y, o = 4, s = 0) => { let a = .5, v = 0; for (let i = 0; i < o; i++) { v += a * noise2(x, y, s + i); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a *= .5; } return v; };

// Sun: about 15 degrees up, from the north-west of the loop
const SUN = V3(-.62, .285, -.60).normalize();
const SUN_COL = V3(1, .66, .36).multiplyScalar(8.2);

// R: soft clouds, G: fine grain, B: cell borders, A: white noise. 512 px, tiles in both directions.
function makeNoiseTexture() {
  const N = 512, d = new Uint8Array(N * N * 4), r = rng(11);
  const layer = (out, n, amp) => {
    const L = new Float32Array(n * n); for (let i = 0; i < L.length; i++) L[i] = r();
    for (let y = 0; y < N; y++) {
      const fy = y / N * n, j = floor(fy), g = fy - j, v = g * g * (3 - 2 * g), j0 = j % n * n, j1 = (j + 1) % n * n;
      for (let x = 0; x < N; x++) { const fx = x / N * n, i = floor(fx), f = fx - i, u = f * f * (3 - 2 * f), i0 = i % n, i1 = (i + 1) % n; out[y * N + x] += amp * ((L[j0 + i0] * (1 - u) + L[j0 + i1] * u) * (1 - v) + (L[j1 + i0] * (1 - u) + L[j1 + i1] * u) * v); }
    }
  };
  const A = new Float32Array(N * N), B = new Float32Array(N * N);
  [[4, .5], [8, .26], [16, .14], [32, .07], [64, .04]].forEach(([n, a]) => layer(A, n, a));
  [[32, .3], [64, .28], [128, .22], [256, .2]].forEach(([n, a]) => layer(B, n, a));
  const C = 22, px = [], py = []; for (let i = 0; i < C * C; i++) { px.push(r()); py.push(r()); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x, wx = x / N * C + (A[k] - .5) * 1.2, wy = y / N * C + (B[k] - .5) * .8, cx = floor(wx), cy = floor(wy); let d1 = 9, d2 = 9;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = ((cy + j) % C + C) % C * C + ((cx + i) % C + C) % C, e = hypot(cx + i + px[q] - wx, cy + j + py[q] - wy); if (e < d1) { d2 = d1; d1 = e; } else if (e < d2) d2 = e; }
    d[k * 4] = clamp((A[k] - .5) * 1.9 + .5) * 255; d[k * 4 + 1] = clamp((B[k] - .5) * 1.8 + .5) * 255;
    d[k * 4 + 2] = clamp(d1 * 1.1) * 255; d[k * 4 + 3] = r() * 255;
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}

// uniforms shared by reference between all materials
const U = {
  uTime: { value: 0 }, uNoise: { value: null }, tSky: { value: null }, uSun: { value: SUN }, uSunCol: { value: SUN_COL },
  tEnv: { value: null }, uPass: { value: 0 },
  tShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uShadowOn: { value: 1 }, uPix: { value: .001 },
  uBikePos: { value: V3() }, uBikeFwd: { value: V3(0, 0, 1) }, uBikeAO: { value: 1 }, uLamp: { value: V3() }, uLampDir: { value: V3(0, 0, 1) }, uLampOn: { value: 1 },
};
const mergeU = extra => ({ ...U, ...extra });

const GLSL = /* glsl */`
precision highp float; precision highp sampler2D;
uniform sampler2D uNoise, tSky, tShadow; uniform samplerCube tEnv; uniform mat4 uShadowM;
uniform float uPix, uTime, uPass, uShadowOn, uBikeAO, uLampOn; uniform vec3 uSun, uSunCol, uBikePos, uBikeFwd, uLamp, uLampDir;
const float PI=3.14159265;
float sat(float x){return clamp(x,0.,1.);}
float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 skyTex(vec3 d,float lod){ return textureLod(tSky,vec2(atan(d.x,d.z)/6.2831853+.5,acos(clamp(d.y,-1.,1.))/PI),lod).rgb; }
// light arriving from the whole sky on a surface facing n: blue above, gold from the sun's side, dark ground bounce
vec3 ambient(vec3 n){
  float u=n.y*.5+.5, h=dot(n,normalize(vec3(uSun.x,.25,uSun.z)));
  return mix(vec3(.105,.080,.066),vec3(.37,.45,.62),u)+vec3(.62,.36,.18)*pow(sat(h*.5+.5),3.)*.85;
}
vec3 fogCol(vec3 d){ float g=pow(sat(dot(d,uSun)*.5+.5),5.); return mix(vec3(.30,.35,.45),vec3(1.55,.86,.42),g*.86); }
vec3 fogged(vec3 c,vec3 w){
  vec3 v=w-cameraPosition; float d=length(v); v/=d;
  float hz=exp(-max(w.y+3.,0.)*.035), f=1.-exp(-d*.0021*(.35+1.1*hz));
  return mix(c,fogCol(v),min(f,.93));
}
// shadow of the bike and rider: 1 lit, 0 in shade
float bikeShadow(vec3 w,vec3 n){
  if(uShadowOn<.5) return 1.;
  vec4 p=uShadowM*vec4(w+n*.006,1.); vec3 q=p.xyz*.5+.5; if(q.x<.004||q.y<.004||q.x>.996||q.y>.996||q.z>1.) return 1.;
  vec2 px=vec2(1./1024.); float z=q.z-.0007,s=0.; float a=hash21(gl_FragCoord.xy)*6.2831; vec2 r=vec2(cos(a),sin(a))*1.15;
  s+=step(z,texture2D(tShadow,q.xy+r*px).r); s+=step(z,texture2D(tShadow,q.xy-r*px).r); r=vec2(-r.y,r.x);
  s+=step(z,texture2D(tShadow,q.xy+r*px*.6).r); s+=step(z,texture2D(tShadow,q.xy-r*px*.6).r); return s*.25;
}
float ggx(float nh,float a){ a*=a; float d=nh*nh*(a*a-1.)+1.; return a*a/(PI*d*d); }
vec3 sunSpec(vec3 n,vec3 v,float r,vec3 f0){
  vec3 h=normalize(v+uSun); float nl=sat(dot(n,uSun)),nv=sat(dot(n,v))+.02,k=(r+1.)*(r+1.)*.125;
  vec3 F=f0+(1.-f0)*pow(1.-sat(dot(h,v)),5.);
  return F*min(ggx(sat(dot(n,h)),max(r,.045)),240.)*nl/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k))*uSunCol;
}
vec3 fres(vec3 f0,float nv,float r){ return f0+(max(vec3(1.-r),f0)-f0)*pow(1.-nv,5.); }
// headlight of the bike on the ground
vec3 lamp(vec3 w,vec3 n){ vec3 d=w-uLamp; float l=length(d); d/=l; float c=dot(d,uLampDir); return uLampOn*vec3(1.,.93,.80)*smoothstep(.80,.985,c)*sat(dot(n,-d)*.8+.2)*7./(1.+l*l*.22); }
float underBike(vec3 w){ vec3 d=w-uBikePos; vec2 q=vec2(dot(d.xz,uBikeFwd.xz),dot(d.xz,vec2(uBikeFwd.z,-uBikeFwd.x))); return 1.-uBikeAO*.72*exp(-q.x*q.x*1.5-q.y*q.y*11.)*exp(-max(abs(d.y)-.1,0.)*4.); }
`;
const FS_VERT = 'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}';
const fsGeo = new THREE.BufferGeometry();
fsGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
fsGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function fsPass(fragmentShader, uniforms) {
  const m = new THREE.Mesh(fsGeo, new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false }));
  m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); s.matrixWorldAutoUpdate = false;
  return { scene: s, u: uniforms, render(r, target) { r.setRenderTarget(target); r.render(s, fsCam); } };
}
// surface kinds written to the alpha channel, so the blur pass knows how each pixel moves
const ID = { world: 1, bike: 0, rider: .2, front: .4, rear: .7 };
