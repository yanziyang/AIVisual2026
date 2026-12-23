// Small maths kit, seeded random numbers, tileable noise texture and GLSL shared by every material.
const { PI, sin, cos, abs, min, max, sqrt, floor, exp, pow, atan2, hypot, sign, round } = Math;
const TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rng = seed => () => {
  seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const hash1 = n => { const s = sin(n * 127.1 + 11.7) * 43758.5453; return s - floor(s); };
const hash2 = (a, b) => { const s = sin(a * 127.1 + b * 311.7) * 43758.5453; return s - floor(s); };
// smooth 1D noise in -1..1
const noise1 = (x, seed = 0) => {
  const i = floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash1(i + seed * 57.3), hash1(i + 1 + seed * 57.3), u) * 2 - 1;
};
const noise2 = (x, y) => {
  const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), u), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), u), v) * 2 - 1;
};

// R: soft clouds, G: fine grain, B: crack lines, A: white noise. 512 px, tiles in both directions.
function makeNoiseTexture() {
  const N = 512, d = new Uint8Array(N * N * 4), r = rng(7);
  const lattice = n => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  const layer = (out, n, amp) => {
    const L = lattice(n);
    for (let y = 0; y < N; y++) {
      const fy = y / N * n, j = floor(fy), g = fy - j, v = g * g * (3 - 2 * g), j0 = j % n * n, j1 = (j + 1) % n * n;
      for (let x = 0; x < N; x++) {
        const fx = x / N * n, i = floor(fx), f = fx - i, u = f * f * (3 - 2 * f), i0 = i % n, i1 = (i + 1) % n;
        out[y * N + x] += amp * ((L[j0 + i0] * (1 - u) + L[j0 + i1] * u) * (1 - v) + (L[j1 + i0] * (1 - u) + L[j1 + i1] * u) * v);
      }
    }
  };
  const A = new Float32Array(N * N), B = new Float32Array(N * N);
  [[4, .5], [8, .26], [16, .14], [32, .07], [64, .04]].forEach(([n, a]) => layer(A, n, a));
  [[32, .3], [64, .28], [128, .22], [256, .2]].forEach(([n, a]) => layer(B, n, a));
  // cell borders for cracks
  const C = 10, px = [], py = [];
  for (let i = 0; i < C * C; i++) { px.push(r()); py.push(r()); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x, wx = x / N * C + (A[k] - .5) * 1.6, wy = y / N * C + (B[k] - .5) * .9, cx = floor(wx), cy = floor(wy);
    let d1 = 9, d2 = 9;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const q = ((cy + j) % C + C) % C * C + ((cx + i) % C + C) % C;
      const dd = hypot(cx + i + px[q] - wx, cy + j + py[q] - wy);
      if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) d2 = dd;
    }
    d[k * 4] = clamp((A[k] - .5) * 1.9 + .5) * 255;
    d[k * 4 + 1] = clamp((B[k] - .5) * 1.8 + .5) * 255;
    d[k * 4 + 2] = clamp(1 - (d2 - d1) * 9) * 255;
    d[k * 4 + 3] = r() * 255;
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// uniforms shared by reference between all materials
const U = {
  uTime: { value: 0 }, uNoise: { value: null }, uRes: { value: new THREE.Vector2(1, 1) },
  uAir: { value: 1 },                       // how open the sky is above the car, 0 forest .. 1 moor
  uPass: { value: 0 }, uWipe: { value: 0 }, uWipe0: { value: -2 }, // layer views: 0 picture, 1 rain, 2 reflections; wipe position
  uCarPos: { value: V3() },
};

const GLSL_COMMON = /* glsl */`
uniform sampler2D uNoise; uniform float uTime, uAir, uPass, uWipe, uWipe0; uniform vec2 uRes;
float sat(float x){return clamp(x,0.,1.);}
float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 hash23(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
// 1 where the layer view (rain or reflections) has replaced the picture: a slanted line crosses the frame
float layerOn(float id){ if(abs(uPass-id)>.5) return 0.; vec2 p=gl_FragCoord.xy/uRes; float x=p.x-(p.y-.5)*.16; return step(x,uWipe)*step(uWipe0,x); }
`;
const GLSL_SKY = /* glsl */`
vec3 skyColor(vec3 d){
  float e=max(d.y,0.);
  vec3 c=mix(vec3(1.42,1.47,1.52),vec3(.62,.68,.76),pow(sat(e*1.25),.6));
  vec2 q=d.xz/(e+.22);
  float n=textureLod(uNoise,q*.045+uTime*.0006,1.).r*.65+textureLod(uNoise,q*.13-uTime*.0004,1.).r*.35;
  c*=mix(1.,.62+.82*n,smoothstep(.0,.3,e));
  return c;
}
const vec3 FOG=vec3(.60,.645,.69);
vec3 fogColor(){ return FOG*mix(.42,1.,uAir); }
vec3 fogged(vec3 c,vec3 w,vec3 eye){
  float d=distance(w,eye);
  float f=1.-exp(-pow(d*.0056,1.35));
  f=max(f,.10*(1.-exp(-d*.03)));
  return mix(c,fogColor(),f);
}
`;

const mergeU = extra => ({ ...U, ...extra });
const FS_VERT = 'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}';
const fsGeo = new THREE.BufferGeometry();
fsGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
fsGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function fsPass(fragmentShader, uniforms) {
  const m = new THREE.Mesh(fsGeo, new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false }));
  m.frustumCulled = false;
  const s = new THREE.Scene(); s.add(m); s.matrixWorldAutoUpdate = false;
  return { scene: s, u: uniforms, render(r, target) { r.setRenderTarget(target); r.render(s, fsCam); } };
}
