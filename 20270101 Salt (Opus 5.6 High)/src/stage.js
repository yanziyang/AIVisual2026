// The camera: averages several pictures per frame (motion blur, depth of field, smooth edges), lets water swallow the light, then develops the picture.
import * as THREE from 'three';
export const W = 1920, H = 1080, FPS = 24;
const V2 = THREE.Vector2, V3 = THREE.Vector3, V4 = THREE.Vector4;
export const NOISE = /* glsl */`
float h1(vec3 p) { uvec3 q = uvec3(ivec3(floor(p)) + 32768) * uvec3(1597334677u, 3812015801u, 2798796415u); uint n = (q.x ^ q.y ^ q.z) * 1597334677u; n ^= n >> 15; n *= 2246822519u; return float(n >> 8) / 16777215.; }
float n3(vec3 p) { vec3 i = floor(p), f = p - i; f *= f * (3. - 2. * f); return mix(mix(mix(h1(i), h1(i + vec3(1,0,0)), f.x), mix(h1(i + vec3(0,1,0)), h1(i + vec3(1,1,0)), f.x), f.y), mix(mix(h1(i + vec3(0,0,1)), h1(i + vec3(1,0,1)), f.x), mix(h1(i + vec3(0,1,1)), h1(i + 1.), f.x), f.y), f.z); }
float fbm(vec3 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n3(p); p = p * 2.03 + 11.7; a *= .5; } return s / .97; }
`;
// everything the water does to light, shared by every shader of the film. uMode: 0 = air, 1 = under water
export const U = {
  uMode: { value: 0 }, uTime: { value: 0 }, uSigma: { value: new V3(.1, .05, .03) }, uGlow: { value: new V3() }, uSurf: { value: 0 }, uDown: { value: .05 }, uFog: { value: new V4(0, 0, 0, 0) },
  uLamp: { value: new V3() }, uLampDir: { value: new V3(0, 0, 1) }, uLampCol: { value: new V4(0, 0, 0, .95) }, uSilt: { value: .2 }, uRays: { value: 0 }, uSun: { value: new V3(0, 1, 0) }, uCaus: { value: 0 }, uSeed: { value: 0 },
  uDepth: { value: null }, uInv: { value: new THREE.Matrix4() }, uCam: { value: new V3() }, uRes: { value: new V2(W, H) }, uFlash: { value: 0 }, uLit: { value: new V3() },
};
export const WATER = /* glsl */`
uniform float uMode, uTime, uSurf, uDown, uSilt, uRays, uCaus, uSeed, uFlash; uniform vec3 uSigma, uGlow, uLit, uLamp, uLampDir, uSun, uCam; uniform vec4 uFog, uLampCol;
float lampCone(vec3 p, out float r) { vec3 d = p - uLamp; r = length(d); float c = dot(d / max(r, 1e-4), uLampDir), k = uLampCol.a; return smoothstep(k, mix(k, 1., .55), c) * .9 + .1 * smoothstep(k - .25, 1., c); }
vec3 lampAt(vec3 p) { float r, c = lampCone(p, r); return uLampCol.rgb * c * exp(-uSigma * r) / (r * r + .06); }
vec3 glowAt(float y) { return uGlow * exp(-uDown * max(uSurf - y, 0.) * vec3(1.9, 1., .72)); }
vec3 through(vec3 c, float d, vec3 mid) { if (uMode < .5) { float k = 1. - exp(-uFog.a * d); return mix(c, uFog.rgb * (1. + 3. * uFlash), k); } vec3 T = exp(-uSigma * d); return c * T + glowAt(mid.y) * (1. - T); }
float causWeb(vec2 p, float t) { float s = 0.; for (int k = 0; k < 2; k++) { vec2 q = p * (k == 0 ? 1. : 1.7) + float(k) * 7.; q += .55 * vec2(sin(q.y * 1.7 + t * .9), sin(q.x * 1.9 - t * .8)); q += .35 * vec2(sin(q.y * 3.1 - t * 1.3), sin(q.x * 2.7 + t * 1.1)); float w = abs(sin(q.x * 1.6 + sin(q.y * 1.2))) * abs(sin(q.y * 1.7 + sin(q.x * 1.1))); s += pow(1. - min(1., 1.55 * sqrt(w)), 2.) * (k == 0 ? 1. : .6); } return s; }
float shaft(vec3 p) { vec2 q = p.xz - uSun.xz / max(uSun.y, .2) * (p.y - uSurf); return causWeb(q * .32, uTime * .6) + .6 * causWeb(q * .11 + 3., uTime * .4); }
`;
const FULL = 'varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const tri = new THREE.PlaneGeometry(2, 2), flatCam = new THREE.Camera();
const pass = (fragmentShader, uniforms, extra = {}) => { const m = new THREE.Mesh(tri, new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); return { s, u: m.material.uniforms }; };

export class Stage {
  constructor() {
    const r = (this.r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false })); r.setSize(16, 16); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; r.toneMapping = THREE.NoToneMapping;
    const half = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.a = half(W, H, { depthBuffer: true, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); U.uDepth.value = this.a.depthTexture;
    this.sum = half(W, H); this.b = half(W, H); this.out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }); this.mips = [2, 4, 8, 16, 32, 64].map((k) => [half(W / k | 0, H / k | 0), half(W / k | 0, H / k | 0)]);
    this.fx = new THREE.Scene(); this.text = null;
    this.water = pass(NOISE + WATER + /* glsl */`
      varying vec2 q; uniform sampler2D uA, uDepth; uniform mat4 uInv;
      void main() {
        vec3 c = texture2D(uA, q).rgb; float z = texture2D(uDepth, q).r; vec4 p = uInv * vec4(vec3(q, z) * 2. - 1., 1.); vec3 P = p.xyz / p.w, D = P - uCam; float d = length(D); D /= d; bool sky = z > .999999;
        if (uMode < .5) { if (!sky) c = through(c, d, P); gl_FragColor = vec4(max(c, 0.), 1.); return; }
        d = min(d, 90.); float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uSeed * .61803399); vec3 T = exp(-uSigma * d); float reach = min(1. / uSigma.g, d * .5); c = c * T + glowAt(uCam.y + D.y * reach) * (1. - T);
        if (uRays > 0.) { float L = min(d, 32.), s = L / 7.; vec3 g = vec3(0.); for (int i = 0; i < 7; i++) { float t = (float(i) + j) * s; vec3 x = uCam + D * t; g += exp(-uSigma * t) * glowAt(x.y) * shaft(x); } c += uRays * g * s * .05; }
        if (uLampCol.r > 0.) { // light scattered out of the lamp's beam: more samples where the ray passes close to the lamp
          float tb = dot(uLamp - uCam, D), h = max(length(uCam + D * tb - uLamp), .05), a = atan(-tb / h), b = atan((d - tb) / h); vec3 g = vec3(0.);
          for (int i = 0; i < 7; i++) { float t = tb + h * tan(mix(a, b, (float(i) + j) / 7.)); vec3 x = uCam + D * t; float r, k = lampCone(x, r); g += k * exp(-uSigma * (r + t)) * (.45 + 1.1 * n3(x * 1.7 + vec3(0., -.05 * uTime, .07 * uTime))); }
          c += uLampCol.rgb * g * (b - a) / h / 7. * uSilt * .08; }
        gl_FragColor = vec4(max(c, 0.), 1.);
      }`, { uA: { value: this.a.texture }, ...U });
    this.add = pass('varying vec2 q; uniform sampler2D t; uniform float k; void main() { gl_FragColor = vec4(min(texture2D(t, q).rgb, vec3(60.)) * k, 1.); }', { t: { value: this.b.texture }, k: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.blur = pass('varying vec2 q; uniform sampler2D t; uniform vec2 d; uniform float cut; void main() { vec3 c = vec3(0.); float w = 0.; for (int i = -4; i <= 4; i++) { float g = exp(-float(i * i) / 7.); vec3 s = texture2D(t, q + d * float(i)).rgb; c += g * s; w += g; } c /= w; gl_FragColor = vec4(c, 1.); }', { t: { value: null }, d: { value: new V2() }, cut: { value: 0 } });
    this.look = { exposure: 1, bloom: .1, tint: new V3(1, 1, 1), lift: new V3(0, 0, 0), sat: 1, vignette: .35, fade: 0, white: 0 };
    this.dev = pass(NOISE + /* glsl */`
      varying vec2 q; uniform sampler2D t, b0, b1, b2, b3, b4, b5, tx; uniform float ex, bl, sat, vg, fade, white, fr, txa; uniform vec3 tint, lift;
      vec3 aces(vec3 x) { mat3 a = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), b = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x = a * x; x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081); return clamp(b * x, 0., 1.); }
      void main() {
        vec2 v = q - .5; vec3 c = vec3(texture2D(t, q + v * .0009).r, texture2D(t, q).g, texture2D(t, q - v * .0009).b);
        vec3 g = .24 * texture2D(b0, q).rgb + .2 * texture2D(b1, q).rgb + .18 * texture2D(b2, q).rgb + .15 * texture2D(b3, q).rgb + .13 * texture2D(b4, q).rgb + .1 * texture2D(b5, q).rgb;
        c = mix(c, g, bl) * ex * tint; c *= 1. - vg * smoothstep(.25, 1.05, length(v * vec2(1.25, 1.)) * 1.5); c = aces(c * 1.5); float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, sat), 0.); c = lift * (1. - c) + c;
        c = mix(c, vec3(1.), white) * (1. - fade); if (txa > 0.) { vec4 x = texture2D(tx, q); c = mix(c, x.rgb / max(x.a, 1e-3), x.a * txa); }
        c = mix(12.92 * c, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); float n = h1(vec3(gl_FragCoord.xy, fr)) + h1(vec3(gl_FragCoord.yx + 999., fr + .5 + 77.)) - 1.; c += n * (.011 + .016 * (1. - l)) * step(.002, l + .004);
        gl_FragColor = vec4(c, 1.);
      }`, { t: { value: this.sum.texture }, ...Object.fromEntries(this.mips.map((m, i) => [`b${i}`, { value: m[0].texture }])), tx: { value: null }, txa: { value: 0 }, ex: { value: 1 }, bl: { value: .1 }, sat: { value: 1 }, vg: { value: .3 }, fade: { value: 0 }, white: { value: 0 }, fr: { value: 0 }, tint: { value: this.look.tint }, lift: { value: this.look.lift } });
    this.cam = new THREE.PerspectiveCamera(35, W / H, .05, 4000);
    const c = (this.card = document.createElement('canvas')); c.width = W; c.height = H; this.cardTex = new THREE.CanvasTexture(c); this.cardTex.premultiplyAlpha = true; this.cardKey = '';
  }
  /** Words on the picture; draw(ctx) once per key. */
  words(key, draw, alpha) { if (key !== this.cardKey) { const x = this.card.getContext('2d'); x.clearRect(0, 0, W, H); draw(x); this.cardTex.needsUpdate = true; this.cardKey = key; } this.dev.u.tx.value = this.cardTex; this.dev.u.txa.value = alpha; }
  draw(p, target) { this.r.setRenderTarget(target); this.r.render(p.s, flatCam); }
  /** One finished frame: shot.update(seconds) is called for every partial picture. */
  frame(shot, f, n, seedFrame) {
    const { r, cam } = this; r.setRenderTarget(this.sum); r.setClearColor(0, 1); r.clear(); this.dev.u.txa.value = 0;
    for (let i = 0; i < n; i++) {
      const g = (a) => (i * a + .5 + seedFrame * .381966) % 1, t = (f + ((i + .5) / n - .5) * .5) / FPS; U.uSeed.value = (seedFrame * 31 + i) % 4096; U.uTime.value = t;
      shot.update(Math.max(t, 0)); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      const e = cam.projectionMatrix.elements, R = Math.sqrt(g(.7548777)) * (cam.userData.lens || 0), A = 2 * Math.PI * g(.5698403), dx = R * Math.cos(A), dy = R * Math.sin(A), D = cam.userData.focus || 5;
      e[8] += -e[0] * dx / D + (g(.8191725) - .5) * 2.2 / W; e[9] += -e[5] * dy / D + (g(.6710436) - .5) * 2.2 / H; cam.translateX(dx); cam.translateY(dy); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(true);
      U.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); U.uCam.value.setFromMatrixPosition(cam.matrixWorld);
      r.setRenderTarget(this.a); r.setClearColor(0, 1); r.clear(); r.render(shot.scene, cam); this.draw(this.water, this.b); if (shot.fx) { r.setRenderTarget(this.b); r.render(shot.fx, cam); }
      this.add.u.t.value = this.b.texture; this.add.u.k.value = 1 / n; this.draw(this.add, this.sum);
    }
    let src = this.sum; for (const [x, y] of this.mips) { this.blur.u.t.value = src.texture; this.blur.u.d.value.set(1 / src.width, 0); this.draw(this.blur, y); this.blur.u.t.value = y.texture; this.blur.u.d.value.set(0, 1 / y.height); this.draw(this.blur, x); src = x; }
    const L = this.look, u = this.dev.u; u.ex.value = L.exposure; u.bl.value = L.bloom; u.sat.value = L.sat; u.vg.value = L.vignette; u.fade.value = L.fade; u.white.value = L.white; u.fr.value = seedFrame % 997; this.draw(this.dev, this.out);
  }
  pixels() { const b = (this.buf ??= new Uint8Array(W * H * 4)); this.r.readRenderTargetPixels(this.out, 0, 0, W, H, b); return b; }
}

/** Put the water's moving light web on a standard material, and optionally procedural grain. */
const hook = (m, key, f) => { const old = m.onBeforeCompile, k = m.customProgramCacheKey?.bind(m) ?? (() => ''); const was = k(); m.onBeforeCompile = (p, r) => { old?.call(m, p, r); f(p); }; m.customProgramCacheKey = () => (typeof was === 'string' ? was.slice(0, 40) : '') + key; };
const world = 'vec3 wPos = cameraPosition + transpose(mat3(viewMatrix)) * (-vViewPosition);';
export function wet(root) {
  root.traverse((o) => { for (const m of [o.material].flat()) if (m?.isMeshStandardMaterial && !m.userData.wet) { m.userData.wet = 1; hook(m, '|wet', (p) => {
    Object.assign(p.uniforms, { uCaus: U.uCaus, uTime: U.uTime, uSun: U.uSun, uSurf: U.uSurf }); const chunk = THREE.ShaderChunk.lights_fragment_begin, a = 'getDirectionalLightInfo( directionalLight, directLight );'; if (!chunk.includes(a)) throw new Error('three changed: no directional light to hook');
    p.fragmentShader = p.fragmentShader.replace('#include <common>', `#include <common>\n#ifndef UT\n#define UT\nuniform float uTime;\n#endif\nuniform float uCaus, uSurf; uniform vec3 uSun;\n${WATER.match(/float causWeb[^\n]*/)[0]}`).replace('#include <lights_fragment_begin>', chunk.replace(a, `${a} if (uCaus > 0. && UNROLLED_LOOP_INDEX == 0) { ${world} vec2 cq = wPos.xz - uSun.xz / max(uSun.y, .2) * (wPos.y - uSurf); directLight.color *= mix(1., .35 + 2.1 * causWeb(cq * 1.5, uTime * 1.1), uCaus); }`));
  }); } }); return root;
}
/** Colour and roughness from noise in the object's own space. code sees vec3 P (position), vec3 N; changes vec3 C, float R, float B (bump height, metres). */
export function textured(m, key, code, uniforms = {}) {
  hook(m, `|${key}`, (p) => {
    Object.assign(p.uniforms, { uTime: U.uTime }, uniforms); const decl = Object.entries(uniforms).map(([k, v]) => `uniform ${v.value.isVector3 ? 'vec3' : v.value.isVector4 ? 'vec4' : 'float'} ${k};`).join('');
    p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 tP, tN;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntP = position; tN = normal;\n#ifdef USE_INSTANCING\ntP += instanceMatrix[3].xyz * 3.7;\n#endif');
    p.fragmentShader = p.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 tP, tN; ${decl} \n#ifndef UT\n#define UT\nuniform float uTime;\n#endif\n\n${NOISE}\nvec3 tC; float tR; float tMake(vec3 P, vec3 N, inout vec3 C, inout float R) { float B = 0.; ${code} return B; }`)
      .replace('#include <map_fragment>', '#include <map_fragment>\nvec3 tc0 = diffuseColor.rgb; tR = roughness; float tB = tMake(tP, normalize(tN), tc0, tR); diffuseColor.rgb = tc0;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(tR, .04, 1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 a = -vViewPosition, x = dFdx(a), y = dFdy(a), u = cross(y, normal), v = cross(normal, x); float d = dot(x, u) * faceDirection, hx = dFdx(tB), hy = dFdy(tB); normal = normalize(abs(d) * normal - sign(d) * (hx * u + hy * v)); }');
  }); return m;
}
/** Soft surroundings for reflections: a sphere painted by a function of direction. */
export function surroundings(r, glsl) { const g = new THREE.PMREMGenerator(r), s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 d; void main() { vec3 D = normalize(d), c = vec3(0.); ${glsl} gl_FragColor = vec4(c, 1.); }` }))); const auto = r.autoClear; r.autoClear = true; const t = g.fromScene(s, 0, .1, 200).texture; r.autoClear = auto; return t; }
