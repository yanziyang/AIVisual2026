// The emperor is two flat pictures: the body, and the robe panel the wind has caught. Both are drawn on flat grids.
// Every grid point above the waist has a displacement of exactly zero, so the upper body cannot move.
import { gust, travel } from './wind.mjs';
const mixP = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], ss = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
// the cloth answers the gusts late and softly
export function slack(t) { let s = 0, w = 0; for (let i = 0; i < 24; i++) { const k = Math.exp(-i * .11); s += gust(t - .06 - i * .035) * k; w += k; } return s / w; }
function spline(P, k) { const n = P.length - 1, x = Math.min(n - 1e-6, Math.max(0, k * n)), i = Math.floor(x), f = x - i, g = j => P[Math.max(0, Math.min(n, j))], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return [0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f * f + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * f ** 3)); }

const NU = 40, NV = 56;
// Body: a plain grid over the picture. F = { w, h, waist, hem, feet:[x,y] } in picture pixels
export function bodyGrid(F, t, out) {
  const g = slack(t), T = travel(t); let k = 0;
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const x = i / NU * F.w, y = j / NV * F.h; let dx = 0, dy = 0, sh = 1;
    if (y > F.waist) {
      const v = Math.min(1.1, (y - F.waist) / (F.hem - F.waist)), r = ss(0, 1, v) * v ** .6, q = (x - F.feet[0]) / 130, lee = .55 + .45 * ss(-1, 1.2, q);
      const a = 13 * T - 3.0 * v - 1.5 * q, b = 21.5 * T - 5.2 * v - 3.1 * q + 1.3;
      dx = r * lee * ((g - .62) * 44 + 9.5 * Math.sin(a) + 5 * Math.sin(b)) + r * 5; dy = -r * lee * ((g - .62) * 7 + 2.6 * Math.sin(a + 1.1)) - r * 1.5;
      sh = 1 + ss(.05, .5, v) * (.13 * Math.sin(a + q * 3.2 + .8) + .08 * Math.sin(b + q * 5));
    }
    out[k++] = x + dx; out[k++] = y + dy; out[k++] = x / F.w; out[k++] = y / F.h; out[k++] = sh;
  }
}
// Panel: strips run from the belt to the hem. Each strip keeps its length and only bends, so the cloth never stretches.
// F.inner / F.outer: edges of the panel from belt to hem, F.hemLine: hem from the inner to the outer edge
export function panelGrid(F, t, out) {
  const g = slack(t), T = travel(t), A = F.inner[0], B = F.outer[0]; let k = 0; const prev = new Float64Array(NV + 1);
  for (let i = 0; i <= NU; i++) {
    const u = i / NU, base = [];
    for (let j = 0; j <= NV; j++) { // flat patch between the two edges, the belt and the hem
      const v = j / NV, a = spline(F.inner, v), b = spline(F.outer, v), h = spline(F.hemLine, u), c = mixP(A, B, u), l = mixP(a, b, u), m = mixP(c, h, v), n = mixP(mixP(A, B, u), mixP(F.inner.at(-1), F.outer.at(-1), u), v);
      base.push([l[0] + m[0] - n[0], l[1] + m[1] - n[1]]);
    }
    let x = base[0][0], y = base[0][1], free = .34 + .66 * u ** .8;
    for (let j = 0; j <= NV; j++) {
      const v = j / NV, late = slack(t - .22 * v);
      const w1 = 16 * T - 5.4 * v - 1.3 * u, w2 = 27 * T - 9.5 * v - 2.6 * u + 2.0, curl = Math.max(0, Math.sin(6.6 * T - 1.7 - .7 * u)) ** 3;
      const lift = (late - .64) * 1.5 * ss(0, .45, v), wave = .30 * ss(.05, 1, v) * Math.sin(w1) + .17 * ss(.2, 1, v) * Math.sin(w2), hemc = curl * 1.05 * ss(.62, 1, v) * u;
      const f = -(lift + wave + hemc) * free;                          // negative turns the cloth upwards
      if (j) { const ex = base[j][0] - base[j - 1][0], ey = base[j][1] - base[j - 1][1], c = Math.cos(f), s = Math.sin(f); x += ex * c - ey * s; y += ex * s + ey * c; }
      const bend = (f - prev[j]) * NU; prev[j] = f; const sh = 1 + ss(.05, .35, v) * (.24 * Math.sin(w1 + 1.2 + u * 1.5) * free + .12 * Math.sin(w2 + .7) * free - .3 * hemc);
      out[k++] = x; out[k++] = y; out[k++] = base[j][0] / F.w; out[k++] = base[j][1] / F.h; out[k++] = Math.max(.35, sh);
    }
  }
}
export function gridIndex(a, b) { const I = []; for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const k = j * (a + 1) + i; I.push(k, k + 1, k + a + 1, k + 1, k + a + 2, k + a + 1); } return new Uint16Array(I); }
export const sizes = { body: [NU, NV], panel: [NV, NU] };
