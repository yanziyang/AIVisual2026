// The flight line. Everything in the film hangs on it: the crack is cut around it, the spires stand beside it, the clouds end across it.
// Metres; y = 0 is the lake, z is "forward", the sun stands ahead and a little to the left.
const SUN = nrm([.115, .365, .925]);
const FLYMAP = { o: [2554, -885], d: [-.951, .3092], wl: 160 };           // where this line lies on the eroded map of world.mjs
const Z0 = -64, ZN = 8192, ZS = .5;                                       // table: one entry every half metre
const CLOUD = { top: 548, bot: 235, front: 1950 };
const PATH = (() => {
  const Y = curve([[-64, 1251.4], [0, 1251.4], [3, 1249.5], [9, 1236], [20, 1208], [42, 1160], [80, 1104], [150, 1042], [290, 975], [450, 924], [620, 872], [760, 827], [900, 780], [1080, 722], [1240, 678], [1400, 640], [1510, 604], [1600, 568], [1690, 547], [1760, 520], [1850, 470], [1950, 420], [2100, 372], [2350, 312], [2700, 240], [3200, 165], [4032, 95]]);
  const X = curve([[-64, 0], [60, 0], [200, 5], [420, -7], [560, 0], [625, 0], [690, 5], [770, -7], [850, 7], [930, 1], [1000, -7], [1080, 0], [1220, 15], [1330, 6], [1400, 0], [1480, -9], [1640, 6], [1800, 0], [2000, 0], [2200, -14], [2500, -95], [2900, -260], [4032, -900]]);
  const HW = curve([[-64, 9], [600, 9.5], [660, 7.2], [740, 5.6], [800, 4.6], [860, 4.3], [905, 3.2], [930, 1.75], [975, 1.6], [1000, 2.6], [1030, 4.6], [1085, 12], [4032, 12]]);   // half width of the crack
  const TR = curve([[-64, 3.2], [900, 3], [935, 1.45], [975, 1.4], [1010, 2.6], [1100, 6], [1300, 6], [1400, 3.8], [1500, 6], [4032, 6]]);                                         // kept free of rock around the line
  const T = new Float32Array(ZN * 4), blur = (k, r) => { const o = new Float32Array(ZN); for (let q = 0; q < 3; q++) { for (let i = 0; i < ZN; i++) o[i] = T[i * 4 + k]; let s = 0; for (let i = -r; i <= r; i++) s += o[clamp(i, 0, ZN - 1)]; for (let i = 0; i < ZN; i++) { T[i * 4 + k] = s / (2 * r + 1); s += o[min(ZN - 1, i + r + 1)] - o[max(0, i - r)]; } } };
  for (let i = 0; i < ZN; i++) { const z = Z0 + i * ZS; T.set([X(z), Y(z), HW(z), TR(z)], i * 4); } blur(0, 22);
  { const y0 = Float32Array.from({ length: ZN }, (_, i) => T[i * 4 + 1]); blur(1, 30); for (let i = 0; i < ZN; i++) { const k = smooth(60, 160, Z0 + i * ZS); T[i * 4 + 1] = lerp(y0[i], T[i * 4 + 1], k); } }
  const at = (z, k) => { const u = clamp((z - Z0) / ZS, 0, ZN - 1.001), i = floor(u); return lerp(T[i * 4 + k], T[i * 4 + 4 + k], u - i); };
  const S = new Float32Array(ZN); for (let i = 1; i < ZN; i++) S[i] = S[i - 1] + hypot(T[i * 4] - T[i * 4 - 4], T[i * 4 + 1] - T[i * 4 - 3], ZS);
  const s0 = S[round(-Z0 / ZS)];
  return { T, x: z => at(z, 0), y: z => at(z, 1), p: z => [at(z, 0), at(z, 1), z], sOf: z => { const u = clamp((z - Z0) / ZS, 0, ZN - 1.001), i = floor(u); return lerp(S[i], S[i + 1], u - i) - s0; },
    zOf: s => { s += s0; let a = 0, b = ZN - 1; while (b - a > 1) { const m = a + b >> 1; S[m] <= s ? a = m : b = m; } return Z0 + (a + (s - S[a]) / (S[b] - S[a])) * ZS; } };
})();
const onPath = s => PATH.p(PATH.zOf(s)), pathDir = (s, e = 1.5) => nrm(sub(onPath(s + e), onPath(s - e)));
