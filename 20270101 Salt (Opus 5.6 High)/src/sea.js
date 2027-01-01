// Sky and sea surface: a sum of waves that the graphics card draws and the processor can ask for its height, seen from above and from below.
import * as THREE from 'three';
import { NOISE, U, WATER } from './stage.js';
export const S = { uSky: { value: 0 }, uMoon: { value: new THREE.Vector3(0, .3, -1).normalize() }, uBolt: { value: new THREE.Vector4(0, .2, -1, 0) }, uFoam: { value: 1 }, uBody: { value: new THREE.Vector3(.004, .02, .026) }, uChop: { value: 1 } };
export const SKY = /* glsl */`
uniform float uSky; uniform vec3 uMoon; uniform vec4 uBolt;
vec3 skyAt(vec3 d, float soft) {
  float y = max(d.y, 0.); vec2 c = d.xz / (y + .13);
  if (uSky < .5) { float f = fbm(vec3(c * .55 + uTime * .02, uTime * .03)), g = fbm(vec3(c * 1.9 - uTime * .03, 3.)), m = pow(max(dot(d, uMoon), 0.), 9.), cl = smoothstep(.34, .72, f * .7 + g * .3); vec3 s = mix(vec3(.030, .042, .058), vec3(.006, .009, .013), cl) * (1. + 1.2 * exp(-7. * y)); s += vec3(.32, .42, .52) * m * (1. - .8 * cl) * .7;
    float b = max(dot(d, normalize(uBolt.xyz)), 0.); s += uBolt.w * (vec3(.55, .68, 1.) * (pow(b, 14.) * 2.2 + pow(b, 3.) * .5) * (.35 + .9 * (1. - cl) + .6 * g));
    if (soft < .5) { float az = atan(d.x, -d.z), a0 = atan(uBolt.x, -uBolt.z); float w = az - a0 + .05 * (n3(vec3(d.y * 26., 1., uBolt.x * 9.)) - .5) + .02 * (n3(vec3(d.y * 90., 5., uBolt.x * 9.)) - .5), on = smoothstep(.5, .36, d.y); s += uBolt.w * on * vec3(7., 8.5, 12.) * (exp(-abs(w) * 900.) * 3. + .05 * exp(-abs(w) * 60.)); float w2 = w - (.34 - d.y) * .35 * step(d.y, .34) + .02 * (n3(vec3(d.y * 60., 9., 2.)) - .5); s += uBolt.w * on * step(d.y, .34) * vec3(4., 5., 7.) * exp(-abs(w2) * 1400.); } return s; }
  float m = max(dot(d, uMoon), 0.), low = exp(-y * 5.5); vec3 s = mix(vec3(.10, .20, .40), vec3(.62, .40, .36), exp(-y * 3.)) ; s = mix(s, vec3(1.35, .62, .22), low * (.35 + .65 * pow(m, 3.))); s += vec3(1.5, .7, .25) * pow(m, 22.) * .8 + vec3(3., 1.7, .7) * pow(m, 220.) * .9;
  if (soft < .5) s += vec3(70., 40., 17.) * smoothstep(.99982, .99988, m); float f = fbm(vec3(c * vec2(.5, 1.5) + uTime * .006, 1.)), g = fbm(vec3(c * vec2(1.6, 4.4), 7.)), cl = smoothstep(.46, .8, f * .72 + g * .28) * smoothstep(.02, .16, y); return mix(s, vec3(1.25, .66, .42) * (.45 + 1.3 * pow(m, 4.)) + vec3(.16, .1, .12), cl * .75);
}`;
const MAX = 22;
/** kind: 'storm' or 'calm'. */
export class Sea {
  constructor(kind) {
    let sd = kind === 'storm' ? 11 : 5; const rnd = () => ((sd = (sd * 48271) % 2147483647) / 2147483647), storm = kind === 'storm'; this.w = [];
    for (let i = 0; i < MAX; i++) { const q = i / (MAX - 1), len = storm ? 120 * Math.pow(.028, q) : 46 * Math.pow(.03, q), k = 2 * Math.PI / len, a = storm ? .0158 * len * Math.pow(len / 120, -.12) : .0036 * len, ang = (storm ? .35 : -.5) + (rnd() - .5) * (storm ? .9 + q * 1.5 : 1.7); this.w.push({ x: Math.cos(ang) * k, z: Math.sin(ang) * k, k, a, w: Math.sqrt(9.81 * k), p: rnd() * 6.283, s: storm ? .78 : .5 }); }
    const A = this.w.map((w) => new THREE.Vector4(w.x, w.z, w.a, w.w)), B = this.w.map((w) => new THREE.Vector2(w.p, w.s)); this.origin = { value: new THREE.Vector2() }; this.time = { value: 0 };
    const nr = 380, na = 560, P = new Float32Array((nr + 1) * (na + 1) * 3), I = []; for (let j = 0; j <= nr; j++) { const r = j === 0 ? 0 : .25 * (Math.exp(j / nr * 8.6) - 1) ; for (let i = 0; i <= na; i++) { const a = i / na * 2 * Math.PI, o = 3 * (j * (na + 1) + i); P[o] = r * Math.cos(a); P[o + 2] = r * Math.sin(a); } }
    for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I);
    const waves = `uniform vec4 wA[${MAX}]; uniform vec2 wB[${MAX}]; uniform float sT, sY; uniform vec2 sO;`;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, ...S, wA: { value: A }, wB: { value: B }, sT: this.time, sO: this.origin, sY: { value: 0 } },
      vertexShader: `${waves} varying vec2 o; varying vec3 wp; void main() { o = position.xz + sO; vec3 p = vec3(o.x, sY, o.y); float far = length(position.xz); for (int i = 0; i < ${MAX}; i++) { float t = dot(wA[i].xy, o) - wA[i].w * sT + wB[i].x, a = wA[i].z * (1. - smoothstep(.12, .5, far * length(wA[i].xy) * .0142)); p.y += a * sin(t); p.xz += wB[i].y * a * cos(t) * normalize(wA[i].xy); } wp = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: `${NOISE} ${WATER} ${SKY} ${waves} uniform float uFoam, uChop; uniform vec3 uBody; varying vec2 o; varying vec3 wp;
      void main() {
        vec3 V = normalize(cameraPosition - wp); float d = distance(cameraPosition, wp), px = length(fwidth(o)) + 1e-4; vec2 s = vec2(0.); float J = 1., rough = 0.;
        for (int i = 0; i < ${MAX}; i++) { float k = length(wA[i].xy), t = dot(wA[i].xy, o) - wA[i].w * sT + wB[i].x, f = 1. - smoothstep(.5, 2.4, px * k); s += f * wA[i].z * cos(t) * wA[i].xy; J -= f * wB[i].y * wA[i].z * k * sin(t); rough += (1. - f) * wA[i].z * wA[i].z * k * k * .5; }
        for (int i = 0; i < 14; i++) { float a = float(i) * 2.399 + .7, k = 2.2 * pow(1.34, float(i)), t = k * dot(vec2(cos(a), sin(a)), o) - sqrt(9.8 * k) * sT + float(i * i), f = 1. - smoothstep(.5, 2.4, px * k), am = uChop * .030 * pow(k / 2.2, -.12) * (.5 + n3(vec3(o * .23, float(i) * .1))); s += f * am * cos(t) * vec2(cos(a), sin(a)); rough += (1. - f) * am * am * .5; }
        vec3 N = normalize(vec3(-s.x, 1., -s.y)); bool under = cameraPosition.y < wp.y && dot(V, N) < .0;
        if (uMode > .5) { // the surface from below: a bright window straight up, a dark mirror around it
          vec3 n = -N, I = -V; vec3 r = refract(I, n, 1.33); vec3 c; float F = 1.; if (dot(r, r) > .01) { float co = max(dot(-I, n), 0.); F = clamp(.02 + .98 * pow(1. - clamp((co - .66) / .34, 0., 1.), 5.), 0., 1.); c = skyAt(normalize(r), 1.) * 1.6 + glowAt(wp.y) * (1.6 + 2.2 * pow(max(dot(normalize(r), uMoon), 0.), 6.)); } else c = vec3(0.);
          vec3 m = reflect(I, n); gl_FragColor = vec4(mix(c, glowAt(wp.y - 3.) * (.35 + .5 * max(-m.y, 0.)), F), 1.); return; }
        if (dot(N, V) < .02) N = normalize(N + V * (.02 - dot(N, V) + .02)); float F = .02 + .98 * pow(1. - max(dot(N, V), 0.), 5.); F = mix(F, F * .6, clamp(sqrt(rough) * 2., 0., 1.)); vec3 Rr = reflect(-V, N); Rr.y = abs(Rr.y) + .3 * sqrt(rough);
        vec3 sky = skyAt(normalize(Rr), 1.); vec3 H = normalize(V + uMoon); float al = .0016 + rough * 2., nh = max(dot(N, H), 0.), tn = (1. - nh * nh) / (nh * nh); if (uSky > .5) sky += vec3(70., 36., 13.) * min(exp(-tn / al) / (al * 190.), 3.);
        float lift = clamp((wp.y - sY) * .09 + .3, 0., 1.4); vec3 body = uBody * (1. + 2.5 * lift * lift) * (1. + uBolt.w * 9.); body += uBody * (uSky > .5 ? vec3(6., 3.5, 1.6) : vec3(3.)) * pow(max(dot(-V, uMoon), 0.), 3.) * lift;
        float n1 = fbm(vec3(o * .55, sT * .25)), n2 = fbm(vec3(o * 2.7 + n1, sT * .4)), str = fbm(vec3(o.x * .9 + o.y * .25, (o.y - o.x * .3) * .16, sT * .05)); float lace = 1. - abs(2. * fbm(vec3(o * 1.1 + 2. * n1, sT * .2)) - 1.), fine = n3(vec3(o * 9., sT * .8)); float crest = smoothstep(.92, .35, J + .5 * (n1 - .5)); float foam = crest * smoothstep(.45, .75, n2 * .7 + lace * .35) + .55 * smoothstep(.50, .74, str) * smoothstep(.80, .97, lace) * (.4 + .9 * n2) + .8 * smoothstep(.62, .2, J + .3 * (n2 - .5)); foam *= .65 + .5 * fine; foam = clamp(foam * uFoam, 0., 1.);
        vec3 light = uSky < .5 ? vec3(.055, .07, .085) + uBolt.w * vec3(.45, .55, .75) : vec3(.75, .5, .38); vec3 c = mix(mix(body, sky, F), light * (.55 + .6 * n2), foam);
        gl_FragColor = vec4(c, 1.);
      }` })); this.mesh.frustumCulled = false;
  }
  /** Height and tilt of the water above a point (x, z); Gerstner waves push sideways, so look for the place that ends up there. */
  at(x, z, t, smallest = 0) { let ox = x, oz = z, y = 0, nx = 0, nz = 0; for (let n = 0; n < 4; n++) { let px = 0, pz = 0; y = nx = nz = 0; for (const w of this.w) { if (2 * Math.PI / w.k < smallest) continue; const a = w.x * ox + w.z * oz - w.w * t + w.p, c = Math.cos(a); y += w.a * Math.sin(a); px += w.s * w.a * c * w.x / w.k; pz += w.s * w.a * c * w.z / w.k; nx -= w.a * c * w.x; nz -= w.a * c * w.z; } ox = x - px; oz = z - pz; } return { y, nx, nz }; }
  update(t, cam) { this.time.value = t; this.origin.value.set(Math.round(cam.position.x * 2) / 2, Math.round(cam.position.z * 2) / 2); }
}
export function skyDome() { const m = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, ...S }, vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: `${NOISE} ${WATER} ${SKY} varying vec3 d; void main() { gl_FragColor = vec4(skyAt(normalize(d), 0.), 1.); }` })); m.frustumCulled = false; m.renderOrder = -10; return m; }
