// Synthesised sound: wind, blowing snow and a few distant crows. No recordings and no music.
import fs from 'node:fs'; import { gust } from './wind.mjs';
const SR = 48000;
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// State-variable filter whose frequency can change on every sample
class SVF { constructor() { this.a = 0; this.b = 0; } step(x, f, q) { const g = Math.tan(Math.PI * Math.min(f, SR * .45) / SR), k = 1 / q, a1 = 1 / (1 + g * (g + k)), v3 = x - this.b, v1 = a1 * (this.a + g * v3), v2 = this.b + g * v1; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.band = v1 * k; this.low = v2; this.high = x - k * v1 - v2; return this; } }
const smooth = (r, rate) => { let a = r() * 2 - 1, b = r() * 2 - 1, p = 0; return () => { p += rate / SR; if (p >= 1) { p -= 1; a = b; b = r() * 2 - 1; } const u = p * p * (3 - 2 * p); return a + (b - a) * u; }; };

// Returns the two channels, the factor that brings them to their final level, and the random source for the dither.
export function synth(seconds) {
  const n = Math.round(seconds * SR), out = [new Float64Array(n), new Float64Array(n)], pre = SR; // one second of run-in settles the filters
  for (let c = 0; c < 2; c++) {
    const r = rng(11 + c * 97), body = new SVF, mid = new SVF, howl = new SVF, eave = new SVF, hiss = new SVF, w1 = smooth(r, .9), w2 = smooth(r, 2.3), w3 = smooth(r, 6), w4 = smooth(r, 14); let brown = 0, tick = 0;
    for (let i = -pre; i < n; i++) {
      const t = i / SR, g = gust(t - (c ? .05 : 0)), x = r() * 2 - 1; brown = brown * .996 + x * .06; const a = w1(), b = w2(), d = w3(), e = w4();
      let s = body.step(brown, 150 + 90 * g + 30 * a, .7).low * .5 * (.15 + g ** 1.6) * (1 + .22 * d);
      s += mid.step(x, 380 * (.6 + .7 * g) * (1 + .12 * b), 1.1).band * .62 * g ** 1.35 * (1 + .3 * d);
      s += howl.step(x, 520 * (.72 + .42 * g) * (1 + .05 * a), 9).band * .4 * g ** 1.8 * (1 + .4 * b);
      s += eave.step(x, 905 * (.8 + .26 * g) * (1 + .03 * b), 14).band * .2 * Math.max(0, g - .55) ** 1.4 * (1 + .5 * a);
      if (r() < .004 * g) tick = .5 + r(); tick *= .988;                                   // single flakes and ice grains striking stone
      s += hiss.step(x, 5200 + 900 * a, .6).high * (.04 * g ** 1.2 * (1 + .35 * e) + .03 * tick * g);
      if (i >= 0) out[c][i] = s;
    }
  }
  // Distant crows: a rough, buzzing voice through a throat resonance, softened by distance
  const dry = [new Float64Array(n), new Float64Array(n)], r = rng(733);
  const caw = (t0, f0, len, gain, pan) => { const f1 = new SVF, f2 = new SVF, air = new SVF; let ph = 0, jit = 0; for (let i = 0; i < len * SR; i++) { const k = Math.round(t0 * SR) + i; if (k >= n) break; const u = i / (len * SR); jit = jit * .97 + (r() * 2 - 1) * .03; ph += f0 * (1 + .16 * Math.sin(Math.PI * Math.min(1, u * 1.25)) - .2 * u) * (1 + jit * .5) / SR; const p = ph % 1, src = (Math.exp(-p * 7) * 2 - .55) * (.72 + .28 * Math.sin(ph * Math.PI)) + (r() * 2 - 1) * .4; const v = f1.step(src, 1250 - 250 * u, 3.2).band + .6 * f2.step(src, 2050 - 300 * u, 4).band, env = Math.min(1, u * 14) * (1 - u) ** .7, s = air.step(v * env, 2400, .7).low * gain; dry[0][k] += s * Math.cos(pan * 1.57); dry[1][k] += s * Math.sin(pan * 1.57); } };
  for (const [t, f, count, gain, pan] of [[.55, 430, 3, .46, .30], [1.35, 505, 2, .42, .62], [2.7, 455, 3, .27, .45], [3.35, 540, 2, .21, .75], [5.75, 415, 2, .34, .7], [6.55, 480, 3, .22, .25], [8.9, 440, 2, .24, .8]])
    for (let j = 0; j < count; j++) caw(t + j * (.36 + r() * .1), f * (.97 + r() * .06), .24 + r() * .08, gain * (1 - .13 * j), pan);
  for (let c = 0; c < 2; c++) { const D = (c ? [3967, 5051, 6673, 8117] : [3701, 4801, 6397, 7793]), buf = D.map(d => new Float64Array(d)), lp = [0, 0, 0, 0]; for (let i = 0; i < n; i++) { let w = 0; for (let k = 0; k < 4; k++) { const v = buf[k][i % D[k]]; lp[k] += (v - lp[k]) * .3; buf[k][i % D[k]] = dry[c][i] + lp[k] * .66; w += v; } out[c][i] += dry[c][i] * .6 + w * .17; } }
  let peak = 0; for (let i = 0; i < n; i++) { const e = Math.min(1, i / (SR * .25), (n - i) / (SR * .5)); for (const o of out) { o[i] *= e; peak = Math.max(peak, Math.abs(o[i])); } }
  const k = .66 / peak; return { out, k, r };
}
export function makeSound(file, seconds) {
  const { out, k, r } = synth(seconds), n = out[0].length, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, out[c][i] * k)) * 32767 + (r() - r()) * .5), 44 + i * 4 + c * 2);
  fs.writeFileSync(file, b);
}
