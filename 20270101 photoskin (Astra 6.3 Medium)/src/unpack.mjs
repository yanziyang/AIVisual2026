// PhotoSkin unpacker, Ediz Ege Mercan (MIT), see PhotoSkin-LICENSE.txt
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', LOOKUP = new Uint8Array(128); [...LETTERS].forEach((c, i) => { LOOKUP[c.charCodeAt(0)] = i; });

// text to numbers: smooth colour grids (knots) and strokes (marks)
function unpack(s, len) {
  const f = len / s.size, begin = new Float32Array(13 * 24), knots = [], marks = [], frost = Array.from({ length: 12 }, (_, i) => [Math.cos(i * Math.PI / 12), Math.sin(i * Math.PI / 12)]), { text, hue, head } = s.base; let i = 0;
  head.forEach((h, n) => { const id = s.at[n][4], b = id * 24; for (let c = 0; c < 3; c++) { const [gx, gy, lo, hi] = h.slice(4 * c, 4 * c + 4); begin.set([gx, gy, knots.length, 0], b + 4 * c); for (let q = gx * gy; q > 0; q--) knots.push(lo + LOOKUP[text.charCodeAt(i++)] / 63 * (hi - lo)); } begin.set([h[12], h[13], ...(hue ? hue.axis[n] : [0, 0])], b + 12); begin.set(s.at[n].slice(0, 4).map((v) => v * f), b + 16); begin.set([s.at[n][5] ?? 1, s.at[n][6] ?? 0, 0, 0], b + 20); });
  [s.base, hue].forEach((L, t) => { if (!L?.strokes) return; const z = L.step ?? 1, d = L.strokes, T = s.tile * z, lateral = s.size / T, k = f * z, code = (j) => LOOKUP[d.charCodeAt(j)]; let q = 2 * lateral * lateral;
    for (let y = 0; y < lateral * lateral; y++) for (let c = code(2 * y) * 64 + code(2 * y + 1); c > 0; c--, q += 4) { const X = (y % lateral) * T + (code(q) + .5) * T / 64, Y = Math.floor(y / lateral) * T + (code(q + 1) + .5) * T / 64, kind = code(q + 2), j = kind - s.round.length, e = (code(q + 3) - 32) / 31, u = j < 0 ? null : s.long[(j / 12) | 0], a = (u ? u[0] : s.round[kind]) * k, l = (u ? u[1] : s.round[kind]) * k, [m, v] = frost[j < 0 ? 0 : j % 12], A = Math.max(a, .6), S = Math.max(l, A); marks.push(X * f, Y * f, m * S, v * S, A / S, Math.sign(e) * e * e * L.amp * Math.min(1, a * l / (A * S)), t, 0); } });
  return { begin, knots: new Float32Array(knots), marks: new Float32Array(marks) };
}
export {unpack}
