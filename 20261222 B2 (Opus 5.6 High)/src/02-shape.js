// The aircraft's outer shape as plain functions of x (metres from the centre line) and u (metres aft of the nose).
// Every rib, spar, tank and skin panel is cut from these, so the parts always fit each other.
// Overall size follows the public figures: 172 ft span, 69 ft long, 17 ft high.
const SWEEP = .70, HALF = 26.2, NOSE_Z = 10, GROUND = -2.95;
const K1 = 12, K2 = 6.3, K3 = 3.6, XT = 22.35, UT = 21.03;           // corners of the saw-tooth trailing edge
const U1 = UT - SWEEP * (XT - K1), U2 = U1 + SWEEP * (K1 - K2), U3 = U2 - SWEEP * (K2 - K3), U0 = U3 + SWEEP * K3;
const TE_PTS = [[0, U0], [K3, U3], [K2, U2], [K1, U1], [XT, UT], [HALF, HALF * SWEEP]];
const LE = x => Math.abs(x) * SWEEP;
const TE = x => { x = Math.min(Math.abs(x), HALF); for (let i = 1; i < 6; i++) if (x <= TE_PTS[i][0]) { const [a, b] = [TE_PTS[i - 1], TE_PTS[i]]; return lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])); } return HALF * SWEEP; };
const OUTLINE = [[0, 0], [HALF, HALF * SWEEP], [XT, UT], [K1, U1], [K2, U2], [K3, U3], [0, U0]];
const Z = u => NOSE_Z - u;

function teDist(x, u) {                                                // rounded distance to the trailing edge
  let s = 0;
  for (let i = 1; i < 6; i++) {
    const [ax, au] = TE_PTS[i - 1], [bx, bu] = TE_PTS[i], dx = bx - ax, du = bu - au;
    const t = clamp(((x - ax) * dx + (u - au) * du) / (dx * dx + du * du));
    const d = Math.hypot(x - ax - dx * t, u - au - du * t);
    s += Math.exp(-d * 2.6);
  }
  return Math.max(0, -Math.log(s) / 2.6);
}
const topH = curve([[0, 1.02], [3, 1.0], [6, .84], [9, .60], [12, .46], [18, .33], [24, .22], [26.2, .12]]);
const botH = curve([[0, .92], [3, .90], [6, .78], [9, .52], [12, .36], [18, .24], [24, .15], [26.2, .08]]);
const fallW = curve([[0, 9.5], [6, 8.5], [12, 4.6], [18, 3.4], [26.2, 1.6]]);
const riseW = curve([[0, 5.6], [6, 4.8], [12, 2.6], [18, 1.9], [26.2, .7]]);
function wingProfile(x, u, sharp) {
  const d1 = Math.max(1e-4, u - SWEEP * x), d2 = u + SWEEP * x, a = clamp(Math.pow(Math.pow(d1, -2.6) + Math.pow(d2, -2.6), -1 / 2.6) / riseW(x)), d = clamp(teDist(x, u) / fallW(x));
  const rise = Math.pow(1 - Math.pow(1 - a, 2.3), sharp), fall = 1 - Math.pow(1 - d, 1.9);
  return rise * fall;
}
// Cockpit hump along the middle.
const domeA = u => u < 6.2 ? 1.34 * Math.pow(Math.sin(clamp((u - .9) / 5.3) * Math.PI / 2), 1.35) : 1.34 * Math.pow(Math.cos(clamp((u - 6.2) / 10.6) * Math.PI / 2), 1.45);
const domeW = curve([[0, .5], [1.5, 1.35], [3.5, 2.05], [6, 2.55], [10, 2.5], [17, 1.6]]);
const dome = (x, u) => { const s = x / domeW(u); return s * s >= 1 ? 0 : domeA(u) * Math.pow(1 - s * s, 1.3); };
// Engine housings either side.
const NAC_X = 4.3, NAC_W = 1.95;
const nacA = curve([[4, .84], [7, .92], [9, 1.0], [11, .88], [13, .58], [14.6, .36], [16, .3]]);
const nacelle = (x, u) => { const s = (x - NAC_X) / NAC_W; return s * s >= 1 ? 0 : nacA(u) * Math.pow(1 - s * s * s * s, 1.15); };
const tri = s => { s = ((s % 1) + 1) % 1; return s < .5 ? s * 2 : 2 - s * 2; };
const inletU = x => 6.75 + .55 * tri((x - NAC_X) / 1.75 + .5);         // jagged intake lip
const outletU = x => 14.35 - .8 * tri((x - NAC_X) / 3.2 + .5) + .5;    // V-notched exhaust end

const topBase = (x, u) => { x = Math.abs(x); return topH(x) * wingProfile(x, u, .74) + dome(x, u) * sstep(0, 1.6, teDist(x, u)); };
const topFull = (x, u) => topBase(x, u) + nacelle(Math.abs(x), u);
const bot = (x, u) => { x = Math.abs(x); return -botH(x) * wingProfile(x, u, .9); };
const topIn = (x, u) => (Math.abs(x) > NAC_X - NAC_W && Math.abs(x) < NAC_X + NAC_W && u > 7.1 && u < 14.2 ? topFull : topBase)(x, u);
