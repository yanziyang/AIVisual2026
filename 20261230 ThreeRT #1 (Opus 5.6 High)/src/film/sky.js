// The sky as a picture around the scene (equirectangular, linear, as bright as it is). It lights everything.
import * as THREE from 'three';
import { clamp, mix, mix3, smooth, fbm, noise, rng, TAU } from './util.js';
const half = THREE.DataUtils.toHalfFloat;
/** The first row of a texture is the lowest: rows are written from the bottom. `look`: zenith, horizon, sun (direction), sunColor, glow [wide, close, tight], clouds {cover, scale, lit, shade}, aurora 0..1, band. */
export class Sky {
  constructor(w = 2048, seed = 3) {
    const h = w / 2; this.w = w; this.h = h; this.data = new Uint16Array(w * h * 4).fill(half(1)); this.texture = new THREE.DataTexture(this.data, w, h, THREE.RGBAFormat, THREE.HalfFloatType); this.texture.mapping = THREE.EquirectangularReflectionMapping; this.texture.colorSpace = THREE.LinearSRGBColorSpace; this.texture.flipY = false;
    // The clouds' shape is worked out once: how thick, and how thick a little nearer to the ground.
    const rows = Math.ceil(h * .52); this.rows = rows; this.cloud = new Float32Array(w * rows); this.high = new Float32Array(w * rows); this.seed = seed;
    for (let y = 0; y < rows; y++) { const th = (y + .5) / h * Math.PI, s = Math.sin(th), c = Math.max(Math.cos(th), 0); for (let x = 0; x < w; x++) { const ph = ((x + .5) / w - .5) * TAU, dx = Math.cos(ph) * s, dz = Math.sin(ph) * s, k = 1 / (c + .10), u = dx * k, v = dz * k; this.cloud[y * w + x] = fbm(u * .85 + seed, v * 1.9 + seed * 2, 6) + .35 * fbm(u * 3.1, v * 6 + seed, 3); this.high[y * w + x] = fbm(u * .6 - seed + fbm(u, v, 2) * .8, v * 4.2, 5); } }
  }
  paint(L) {
    const { w, h, data, rows } = this, S = L.sun, C = L.clouds, toHalf = half;
    for (let y = 0; y < h; y++) { const th = (y + .5) / h * Math.PI, st = Math.sin(th), ct = Math.cos(th), up = Math.max(ct, 0), g = Math.pow(1 - up, L.fall ?? 5), base = mix3(L.zenith, L.horizon, g), ground = L.ground;
      for (let x = 0; x < w; x++) { const o = ((h - 1 - y) * w + x) * 4, ph = ((x + .5) / w - .5) * TAU, dx = Math.cos(ph) * st, dz = Math.sin(ph) * st, d = dx * S[0] + ct * S[1] + dz * S[2]; let r, gg, b;
        if (ct < -.004) { r = ground[0]; gg = ground[1]; b = ground[2]; } else {
          const wide = L.glow[0] * Math.exp((d - 1) * 5) * (.35 + .65 * g), close = L.glow[1] * Math.exp((d - 1) * 45), tight = L.glow[2] * Math.exp((d - 1) * 900), k = wide + close + tight; r = base[0] + L.sunColor[0] * k; gg = base[1] + L.sunColor[1] * k; b = base[2] + L.sunColor[2] * k;
          if (L.band) { const e = Math.exp(-up * 9) * Math.pow(clamp(d * .5 + .5), 3); r += L.band[0] * e; gg += L.band[1] * e; b += L.band[2] * e; }
          if (y < rows) { const n = this.cloud[y * w + x], fade = smooth(.015, .14, up), a = smooth(C.at, C.at + C.soft, n) * C.cover * fade, e = Math.exp((d - 1) * 3.2), thin = 1 - smooth(C.at, C.at + C.soft * 1.9, n) * .75, m = clamp(e * 1.1 * thin + .12); r = mix(r, mix(C.shade[0], C.lit[0], m), a); gg = mix(gg, mix(C.shade[1], C.lit[1], m), a); b = mix(b, mix(C.shade[2], C.lit[2], m), a);
            const hi = smooth(.02, .55, this.high[y * w + x]) * fade * (C.wisps ?? 0); r += C.lit[0] * hi * (.2 + e); gg += C.lit[1] * hi * (.2 + e); b += C.lit[2] * hi * (.2 + e); }
          if (L.aurora > 0 && ct > 0) { const az = Math.atan2(dx, -dz), t = L.time; for (let q = 0; q < 3; q++) { const wob = az * (2.0 + q * .5) + q * 2.1 + t * (.10 + .03 * q), line = .17 + .13 * q + .085 * Math.sin(wob) + .05 * Math.sin(wob * 2.7 + t * .21 + q) + .02 * Math.sin(az * 17 + t * .5), e = up - line; if (e > -.03) { const ray = .30 + .70 * noise(az * (34 + q * 9) + t * .55 + 7 * q, t * .16 + q * 5) * (.55 + .45 * noise(az * 7 - t * .3, q * 3)), f = Math.exp(-Math.max(e, 0) / (.13 + .10 * ray)) * smooth(-.03, .012, e) * ray * ray * L.aurora * [1, .75, .5][q] * smooth(1.9, .7, Math.abs(az - .15)), v = clamp(e / .26); r += f * mix(.03, .85, v * v); gg += f * mix(1.30, .16, v); b += f * mix(.36, 1.05, v); } } }
        }
        data[o] = toHalf(Math.min(r, 6e4)); data[o + 1] = toHalf(Math.min(gg, 6e4)); data[o + 2] = toHalf(Math.min(b, 6e4)); } }
    this.texture.needsUpdate = true; return this.texture;
  }
}
/** Stars as small shining squares far away: a picture of the sky could not hold points this fine. */
export function stars(count, seed, far = 3000) {
  const R = rng(seed), g = new THREE.PlaneGeometry(1, 1), o = new THREE.Object3D(), group = new THREE.Group(), kinds = [[.8, .95, 1.25], [1, 1, 1], [1.1, .95, .8]].flatMap(c => [.5, 1.4, 3.4].map(b => ({ c, b, at: [] })));
  for (let k = 0; k < count; k++) { const a = R() * TAU, y = Math.pow(R(), .8) * .96 + .03, r = Math.sqrt(1 - y * y), b = Math.pow(R(), 4); o.position.set(Math.cos(a) * r * far, y * far, Math.sin(a) * r * far); o.lookAt(0, 0, 0); const z = far * (.00030 + .00070 * b); o.scale.set(z, z, z); o.updateMatrix(); kinds[((R() * 3) | 0) * 3 + (b < .12 ? 0 : b < .6 ? 1 : 2)].at.push(o.matrix.clone()); }
  for (const k of kinds) if (k.at.length) { const m = new THREE.MeshStandardMaterial({ name: 'star', color: 0, emissive: new THREE.Color().setRGB(...k.c), emissiveIntensity: k.b, side: THREE.DoubleSide }), im = new THREE.InstancedMesh(g, m, k.at.length); k.at.forEach((q, j) => im.setMatrixAt(j, q)); im.frustumCulled = false; im.name = 'stars'; group.add(im); }
  return group;
}
