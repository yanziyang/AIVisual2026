// The cockpit and the pilot, as a hull of their own that is only drawn when the camera is near.
// The pilot is one closed shape per material group, described by distances and turned into triangles; the rest is patches and rounded boxes.
// Parts: 1 head, 2 body (left out when the camera sits in the pilot's place), 3 right hand and stick, 4 the camera's side of the head rest
const EYE = [0, 1.02, Z(5.30)];
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
const sdEll = (x, y, z, a, b, c) => { const k = sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2), m = sqrt((x / (a * a)) ** 2 + (y / (b * b)) ** 2 + (z / (c * c)) ** 2); return m < 1e-6 ? -min(a, b, c) : k * (k - 1) / m; };
const sdBox = (x, y, z, a, b, c, r) => { const X = abs(x) - a + r, Y = abs(y) - b + r, Q = abs(z) - c + r; return hypot(max(X, 0), max(Y, 0), max(Q, 0)) + min(max(X, Y, Q), 0) - r; };
const sdCap = (p, a, b, r0, r1 = r0) => { const d = sub(b, a), q = sub(p, a), h = clamp(dot(q, d) / dot(d, d)); return len3(sub(q, mul(d, h))) - lerp(r0, r1, h); };
const sdCyl = (p, c, ax, r, l) => { const q = sub(p, c), t = dot(q, ax), e = sqrt(max(0, dot(q, q) - t * t)) - r, g = abs(t) - l; return min(max(e, g), 0) + hypot(max(e, 0), max(g, 0)); };
// ---- helmet and mask, origin at the middle of the head ----
const AXM = nrm([0, -.42, .90]);
function headField(x, y, z) {
  const X = abs(x), p = [X, y, z]; let sh = sdEll(x, y - .018, z + .012, .127, .143, .158); sh = smin(sh, sdEll(X - .088, y + .045, z + .008, .050, .066, .062), .05); sh = smin(sh, sdEll(x, y + .052, z + .085, .105, .072, .075), .05);
  const face = sdBox(x, y + .085, z - .150, .088, .118, .125, .05); sh = smax(sh, -face, .016); sh = max(sh, -(y + .128)); const inner = sdEll(x, y - .010, z + .008, .108, .126, .138); let d = max(sh, -inner);
  // brow housing that carries the visor, and the bracket on top
  let br = sdEll(x, y - .024, z + .006, .1355, .1485, .1665); br = smax(br, -(y - .078 - .20 * max(0, .02 - z) + .10 * X), .008); br = smax(br, -(z + .045), .012); d = smin(d, br, .006); d = min(d, sdBox(x, y - .174, z - .055, .021, .012, .034, .004), sdBox(x, y - .188, z - .052, .011, .010, .016, .003), sdCyl(p, [.012, .190, .052], [1, 0, 0], .008, .006));
  // visor pivots
  d = min(d, sdCyl(p, [.134, .030, .012], [1, 0, 0], .021, .007) - .002, sdCyl(p, [.142, .030, .012], [1, 0, 0], .011, .006) - .001); return d;
}
function maskField(x, y, z) {
  const X = abs(x), p = [X, y, z], q = [x, y, z]; let d = sdCap(q, [0, -.052, .128], [0, -.108, .150], .043, .040); d = smin(d, sdEll(X - .034, y + .098, z - .118, .032, .040, .042), .03); d = smin(d, sdCap(q, [0, -.018, .150], [0, -.06, .158], .017, .026), .03); d = smax(d, -(z - .072), .01);
  // hard shell ridge
  d = min(d, smax(sdCap(q, [0, -.056, .130], [0, -.108, .152], .0475, .0445), abs(dot(q, AXM) - .185) - .012, .006)); const c = add([0, -.092, .168], AXM, .022);
  d = min(d, max(sdCyl(q, c, AXM, .025, .012) - .002, -(sdCyl(q, add(c, AXM, .012), AXM, .018, .004)))); d = min(d, sdCyl(q, c, AXM, .0065, .014)); d = min(d, sdCyl(p, [.040, -.088, .160], nrm([.75, -.25, .62]), .0155, .016) - .002); d = min(d, sdCap(q, [0, -.120, .150], [0, -.162, .152], .021, .023)); d = min(d, sdCyl(q, [0, -.165, .152], [0, 1, 0], .0255, .007) - .001);
  // straps to the helmet
  const s1 = max(abs(sdEll(x, y + .045, z - .015, .124, .11, .150)) - .0022, abs(y + .055 + .20 * (z - .08)) - .0095, .035 - z, z - .150, .035 - X), s2 = max(abs(sdEll(x, y + .045, z - .015, .124, .11, .150)) - .0022, abs(y + .092 + .10 * (z - .08)) - .0080, .030 - z, z - .150, .035 - X); d = min(d, s1, s2, sdBox(X - .121, y + .052, z - .048, .006, .014, .018, .003), sdBox(X - .116, y + .092, z - .044, .006, .011, .014, .003)); return d;
}
// ---- body. torso() is the naked shape; vest and straps are copies of it, a little larger and cut to size ----
const crease = (x, y, z) => { const n = 1 - abs(2 * noise3(x, y, z) - 1); return n * n; }, fold = (x, y, z) => { const w = noise3(x * 5, y * 5, z * 5) * 2.2; return -.0070 * crease(x * 6 + w, y * 11 + w * 1.6, z * 6 + 3) - .0026 * crease(x * 13 + w * 2, y * 21 + 5, z * 13 + w) + .005; };
function torso(X, y, z) { let d = sdEll(X, y + .47, z + .025, .172, .255, .128); d = smin(d, sdCap([X, y, z], [.06, -.265, -.035], [.185, -.285, -.040], .074, .070), .07); d = smin(d, sdEll(X, y + .80, z - .02, .175, .15, .15), .10); return d; }
const ELB = { l: [.315, -.545, .020], r: [-.300, -.555, .055] }, WR = { l: [.345, -.600, .270], r: [-.085, -.600, .320] };
function suit(x, y, z) { const X = abs(x), S = x > 0 ? 'l' : 'r', q = [x, y, z], e = ELB[S], w = WR[S], sg = x > 0 ? 1 : -1; let d = torso(X, y, z); d = smin(d, sdCap(q, [sg * .205, -.300, -.035], e, .066, .056), .05); d = smin(d, sdCap(q, e, w, .056, .043), .03); d = smin(d, sdCap([X, y, z], [0, -.13, -.018], [0, -.235, -.030], .060, .066), .04); d = min(d, sdCap([X, y, z], [.105, -.80, .06], [.165, -.70, .46], .098, .080)); const near = exp(-(((len3(sub(q, e))) / .09) ** 2)); return d + fold(x, y, z) * (1 + 1.6 * near) + near * .0050 * sin((y * .8 + z - x * sg * .5) * 120 + 4 * noise3(x * 20, y * 20, z * 20)); }
function collar(x, y, z) { const r = hypot(x, (z + .022) * 1.02), h = y + .195 + .10 * z; return hypot(max(abs(r - .073 - .10 * max(0, h)) - .007, 0), max(abs(h) - .034, 0)) - .005; }
function vest(x, y, z) { const X = abs(x), t = torso(X, y, z), f = fold(x * 1.4, y, z) * .7; let d = smax(t - .016 + f, abs(y + .47) - .20, .012); d = smax(d, -(sdBox(X, y + .22, z, .062, .10, .4, .03)), .02); d = smax(d, X - .185, .012); d = max(d, .005 - X - (z < 0 ? 1 : 0)); const fr = z > 0;
  if (fr) { const pk = (cx, cy, w, h, dp) => smax(t - .016 - dp, sdBox(X - cx, y - cy, 0, w, h, 1, .010), .010); d = min(d, pk(.112, -.535, .048, .052, .024), pk(.112, -.482, .050, .014, .029)); if (x > 0) d = min(d, pk(.128, -.395, .030, .040, .022)); else d = min(d, pk(.134, -.390, .022, .046, .030)); } return d; }
function glove(x, y, z) { const S = x > 0 ? 'l' : 'r', w = WR[S], sg = x > 0 ? 1 : -1, q = [x, y, z], g = S === 'l' ? [.352, -.590, .345] : [-.040, -.575, .385]; let d = sdCap(q, w, g, .043, .040); for (let i = 0; i < 4; i++) { const k = i * .021; const a = add(g, [S === 'l' ? .030 : -.012, .028 - k, .020]), b = add(a, [S === 'l' ? -.012 : .052, -.004, .034]), c = add(b, [S === 'l' ? -.040 : .012, -.003, -.004]); d = smin(d, min(sdCap(q, a, b, .0125, .0118), sdCap(q, b, c, .0118, .0105)), .010); } return d; }
async function buildPit() {
  const h = new Hull(), at0 = p => add(p, EYE), P1 = { part: 1, place: at0 }, P2 = { part: 2, place: at0 };
  // head
  h.field(headField, [-.165, -.150, -.200], [.165, .215, .190], .0040, { ...P1, mat: MAT.helmet, uv: p => [p[0], p[1]] });
  h.field(maskField, [-.140, -.185, .020], [.140, .015, .225], .0024, { ...P1, mat: p => abs(p[0]) > .062 ? (abs(p[0]) > .114 ? MAT.metal : MAT.strap) : MAT.rubber, uv: p => [p[0] * 4, p[1] * 4] });
  h.grid((u, v) => { const a = lerp(-1.42, 1.42, u), w = 1 - pow(abs(a) / 1.42, 3) * .30, b = lerp(lerp(-.44, -.20, 1 - w), .60, v); const r = [.1335, .1465, .1650]; return at0([r[0] * sin(a) * cos(b), .024 + r[1] * sin(b), -.006 + r[2] * cos(a) * cos(b)]); }, 60, 34, { mat: MAT.visor, part: 1, uv: (p, u, v) => [u, v] });
  h.grid((u, v) => { const a = lerp(-1.42, 1.42, u), w = 1 - pow(abs(a) / 1.42, 3) * .30, b = lerp(-.44, -.20, 1 - w) + .012 * (v - .5); const k = .0022 * sin(v * PI) + .0004, r = [.1335 + k, .1465 + k, .1650 + k]; return at0([r[0] * sin(a) * cos(b), .024 + r[1] * sin(b), -.006 + r[2] * cos(a) * cos(b)]); }, 60, 4, { mat: MAT.rubber, part: 1 });
  h.field((x, y, z) => sdEll(x, y - .00, z + .004, .100, .125, .128), [-.11, -.13, -.02], [.11, .07, .14], .008, { ...P1, mat: MAT.skin });
  // Machined mask fittings. Rings and radial grilles follow the oxygen mask.
  function fitting(p,axis,r,wide){
    const [X,Y]=basis(axis);
    const point=(a,R,z)=>at0(add(add(add(p,axis,z),X,R*cos(a)),Y,R*sin(a)));
    function annulus(radius,wire,z,mat){
      h.grid((u,v)=>point(u*PI*2,radius+wire*cos(v*PI*2),z+wire*sin(v*PI*2)),48,9,{mat,part:1})
    }
    annulus(r,.0016,.001,MAT.metal);
    annulus(.79*r,.0013,.002,MAT.rubber);
    h.grid((u,v)=>point(u*2*PI,r*v,.0008),48,2,{part:1,mat:MAT.black});
    for(let k=0;k<wide;k++)h.grid((u,v)=>point((k+.24*u)*PI*2/wide,r*(.20+.56*v),.002),2,3,{part:1,mat:MAT.metal});
    annulus(r*.22,.0014,.002,MAT.metal);
  }
  fitting(add([0,-.092,.168],AXM,.037),AXM,.024,18);
  for(const e of [-1,1]){
    const n=nrm([e*.75,-.25,.62]);
    fitting(add([e*.040,-.088,.160],n,.019),n,.014,11);
  }
  // hose: ribbed, hanging from the mask and curving to the left side of the chest
  { const C = spline([[0, 0, -.170, .152], [.18, -.004, -.232, .158], [.42, .000, -.330, .172], [.68, .022, -.425, .158], [.86, .058, -.492, .138], [1, .090, -.540, .120]]), n = 34; h.grid((u, v) => { const p = C(u), d = nrm(sub(C(min(1.01, u + .01)), C(u - .01))), a = nrm(cross(d, [1, 0, .1])), b = cross(d, a), r = .0198 + .0030 * pow(abs(sin(u * n * PI)), .7) + .004 * smooth(.975, 1, u), w = v * 2 * PI; return at0(add(add(p, a, r * cos(w)), b, r * sin(w))); }, n * 8, 26, { mat: MAT.rubber, part: 2, uv: (p, u, v) => [u * n, v + 2] }); h.grid((u, v) => { const a = v * 2 * PI, r = .027 + .002 * sin(u * PI); return at0([r * cos(a), lerp(-.176, -.166, u), .152 + r * sin(a)]); }, 3, 24, { mat: MAT.patch, part: 1, uv: () => [.02, .02] }); }
  { const C = spline([[0, .03, -.10, .150], [.3, .065, -.215, .165], [.6, .085, -.330, .160], [1, .14, -.52, .120]]); h.grid((u, v) => { const p = C(u), w = v * 2 * PI; return at0([p[0] + .0042 * cos(w), p[1], p[2] + .0042 * sin(w)]); }, 40, 8, { mat: MAT.black, part: 2, uv: (p, u, v) => [u * 34, v + 2] }); }
  // body
  h.field(suit, [-.42, -.82, -.21], [.45, -.10, .55], .0080, { ...P2, mat: MAT.cloth }); h.field(collar, [-.11, -.25, -.13], [.11, -.12, .10], .005, { ...P2, mat: MAT.cloth }); h.field(vest, [-.21, -.70, -.21], [.21, -.20, .20], .0052, { ...P2, mat: MAT.vest }); h.field(glove, [-.16, -.70, .24], [.42, -.50, .47], .0055, { ...P2, mat: MAT.rubber, uv: () => [.5, .5] });
  // harness: flat bands laid over the vest, with rounded edges, and buckles that follow the surface under them
  const press = (x, y, o) => { let z = .22; for (let i = 0; i < 50; i++) { const d = torso(abs(x), y, z) - o; z -= d * .75; if (abs(d) < 5e-5) break; } return [x, y, z]; };
  const band = (pts, w, o, n = 40) => { const C = spline(pts.map((p, i) => [i / (pts.length - 1), ...p, 0])); h.grid((u, v) => { const p = C(u), q = nrm(sub(C(min(1, u + .01)), C(max(0, u - .01)))), k = v * 2 - 1, e = pow(abs(k), 6); return at0(press(p[0] - q[1] * w * k, p[1] + q[0] * w * k, o - .0055 * e)); }, n, 14, { mat: MAT.strap, part: 2, uv: (p, u, v) => [v, u] }); };
  const plate = (cx, cy, hx, hy, hz, o, mat = MAT.plate, r = .003) => { const c = press(cx, cy, o), e = .004, nn = nrm(cross(sub(press(cx + e, cy, o), press(cx - e, cy, o)), sub(press(cx, cy + e, o), press(cx, cy - e, o)))), X = nrm(cross([0, 1, 0], nn)), Y = cross(nn, X); h.rbox([0, 0, 0], [hx, hy, hz], r, { mat, part: 2, uv: () => [.5, .5], turn: p => at0(add(add(add(c, X, p[0]), Y, p[1]), nn, p[2])) }); };
  for (const e of [-1, 1]) { band([[e * .080, -.232], [e * .086, -.275], [e * .096, -.33], [e * .112, -.41], [e * .124, -.50], [e * .13, -.60]], .0215, .0235); band([[e * .172, -.418], [e * .10, -.425], [0, -.428]], .0165, .0262, 24); band([[e * .19, -.300], [e * .150, -.325], [e * .105, -.352]], .0125, .0245, 16);
    plate(e * .0935, -.305, .0285, .0055, .0050, .0330); plate(e * .0965, -.334, .0285, .0055, .0050, .0330); for (const q of [-1, 1]) plate(e * .095 + q * .0262, -.3195, .0045, .0185, .0050, .0330); plate(e * .095, -.3185, .0165, .0085, .0060, .0335); plate(e * .1025, -.362, .0265, .0070, .0045, .0315); plate(e * .099, -.291, .012, .006, .004, .034, MAT.black); }
  for (const q of [-1, 1]) { plate(q * .021, -.428, .0045, .0185, .0045, .0335); plate(0, -.428 + q * .0150, .0225, .0040, .0045, .0335); } plate(0, -.428, .0035, .0150, .0045, .0350);
  // zip, patches: the sheet of small prints is drawn in 07-paint.js. Each lies on the vest, pushed out along the body
  const lie = (cx, cy, w, hh, uv, o, mat = MAT.patch) => h.grid((u, v) => { const x = cx + (u - .5) * w, y = cy + (v - .5) * hh; let z = .22; for (let i = 0; i < 40; i++) { const d = torso(abs(x), y, z) - o; z -= d * .8; if (abs(d) < 1e-4) break; } return at0([x, y, z]); }, 12, 8, { mat, part: 2, uv: (p, u, v) => [lerp(uv[0], uv[2], u), lerp(uv[1], uv[3], v)] });
  lie(-.118, -.398, .070, .046, [0, .5, .25, .75], .0500); lie(.128, -.395, .044, .044, [.25, .5, .5, .75], .0405); lie(.112, -.545, .040, .012, [.5, .5, .75, .56], .0430); lie(0, -.45, .010, .34, [.76, .52, .78, .98], .0180, MAT.metal);
  // stick
  h.tube(u => ({ c: add(EYE, [-.030, lerp(-.80, -.52, u), .400 - .02 * u]), rx: lerp(.012, .019, u), ry: lerp(.012, .021, u) }), 4, 12, { mat: MAT.black, part: 2 }); h.rbox(add(EYE, [-.030, -.525, .378]), [.022, .034, .024], .010, { mat: MAT.black, part: 2 });
  // ---- seat ----
  const S = MAT.seat, seat = (c, hf, r, m = S, o = {}) => h.rbox(add(EYE, c), hf, r, { mat: m, part: 4, ...o }); seat([0, .030, -.262], [.095, .135, .045], .022, MAT.cloth); seat([0, .045, -.318], [.150, .185, .035], .014); for (const e of [-1, 1]) { seat([e * .142, .03, -.255], [.020, .150, .055], .008); seat([e * .165, .135, -.300], [.012, .10, .020], .005, MAT.metal); h.tube(u => ({ c: add(EYE, [e * .165, .235, lerp(-.33, -.235, u)]), rx: .009, ry: .009 }), 2, 10, { mat: MAT.metal, part: 4, uv: () => [1, .3] }); seat([e * .235, -.33, -.290], [.020, .36, .040], .006, MAT.frame); seat([e * .235, -.33, -.246], [.006, .35, .006], .002, MAT.metal, { uv: () => [1.5, .3] }); seat([e * .255, -.62, -.02], [.022, .06, .24], .012); seat([e * .255, -.555, .10], [.014, .022, .060], .008, MAT.patch, { uv: p => [.80 + (p[2] - EYE[2]) * .8 + .02, .30 + (p[1] - EYE[1]) * .5 + .30] }); seat([e * .10, -.17, -.245], [.026, .020, .020], .006, MAT.plate); } seat([0, -.42, -.285], [.20, .36, .055], .03); seat([0, .205, -.300], [.075, .012, .020], .005, MAT.metal); seat([0, .135, -.212], [.060, .006, .004], .002, MAT.patch, { uv: () => [.8, .3] });
  // ---- cockpit: sills, side walls, consoles, floor, rear deck ----
  const sill = s => [F15.cw(s) * .985, foreY(s, F15.cw(s))], wall = (s0, s1, fn, nu, nv, o) => h.grid((u, v) => fn(lerp(s0, s1, u), v), nu, nv, { mirror: 0, ...o });
  wall(3.75, 7.2, (s, v) => { const [x, y] = sill(s), P = [[x + .008, y - .012], [x + .004, y + .016], [x - .030, y + .020], [x - .040, y - .004], [x - .036, y - .05]], k = v * 4, i = min(3, floor(k)); return [lerp(P[i][0], P[i + 1][0], k - i), lerp(P[i][1], P[i + 1][1], k - i), Z(s)]; }, 50, 12, { mat: MAT.frame });
  wall(3.75, 6.72, (s, v) => { const [x, y] = sill(s); return [x - .036 + .02 * v, lerp(y - .05, .30, v), Z(s)]; }, 40, 6, { mat: MAT.plate, uv: p => [ORG - p[2], p[1]] }); h.grid((u, v) => [lerp(-.5, .5, v), .02, Z(lerp(3.7, 6.7, u))], 2, 2, { mat: MAT.black }); h.grid((u, v) => [lerp(-.46, .46, v), lerp(.02, .70, u), Z(5.95 + .14 * u)], 2, 2, { mat: MAT.black }); h.grid((u, v) => [lerp(-.42, .42, v) * (1 - .35 * u), .66 + .07 * (1 - (2 * v - 1) ** 2), Z(lerp(5.98, 7.24, u))], 4, 8, { mat: MAT.plate, uv: p => [ORG - p[2], p[0]] });
  for (const e of [-1, 1]) { h.rbox([e * .355, .40, Z(4.95)], [.072, .055, .62], .008, { mat: MAT.plate, uv: p => [ORG - p[2], p[0]] }); const r = Rng(e + 9); for (let i = 0; i < 26; i++) { const s = lerp(4.42, 5.5, r()), x = e * lerp(.305, .405, r()), t = r(); if (t < .5) h.tube(u => ({ c: [x, 0, 0].map((q, k) => k === 1 ? lerp(.455, .480, u) : k === 2 ? Z(s) : q), rx: .012, ry: .012 }), 1, 8, { mat: MAT.black }); h.rbox([x, .462, Z(s)], t < .5 ? [.011, .014, .011] : [.022, .005, .016], .003, { mat: t < .5 ? MAT.black : t < .8 ? MAT.frame : MAT.metal }); } }
  h.rbox([.355, .52, Z(4.92)], [.026, .040, .055], .012, { mat: MAT.black }); h.rbox([.340, .545, Z(4.80)], [.040, .022, .030], .010, { mat: MAT.black }); // throttles
  // rails, hoses and wires along the sill behind the pilot
  for (const e of [-1, 1]) { const r = Rng(20 + e); for (let i = 0; i < 9; i++) h.rbox([e * (.40 - .05 * r()), .60 + .05 * r(), Z(5.35 + i * .15)], [.012 + .016 * r(), .010 + .014 * r(), .03 + .04 * r()], .004, { mat: r() < .4 ? MAT.metal : MAT.frame }); h.tube(u => ({ c: [e * (.375 - .015 * sin(u * 9)), .665 - .012 * sin(u * 14), Z(lerp(4.5, 6.6, u))], rx: .007, ry: .007 }), 40, 7, { mat: MAT.black }); h.tube(u => ({ c: [e * .362, .640 + .01 * sin(u * 11 + 1), Z(lerp(4.5, 6.6, u))], rx: .005, ry: .005 }), 40, 6, { mat: MAT.strap }); }
  // ---- instrument panel, glare shield, display unit ----
  const ps = 4.33, tilt = y => ps + (.78 - y) * .10; h.grid((u, v) => { const y = lerp(.30, .775, v); return [lerp(-.40, .40, u), y, Z(tilt(y))]; }, 1, 1, { mat: MAT.screen, uv: (p, u, v) => [1 - u, v] });
  h.grid((u, v) => { const a = (v * 2 - 1), x = a * lerp(.43, .24, u); return [x, lerp(.835, .845, u) - .085 * abs(a) ** 2.6 - .02 * u, Z(lerp(4.44, 3.72, u))]; }, 12, 30, { mat: MAT.seat }); h.grid((u, v) => { const a = (v * 2 - 1), y = .835 - .085 * abs(a) ** 2.6; return [a * .43, lerp(y, y - .028, u), Z(4.44 - .015 * u)]; }, 3, 30, { mat: MAT.rubber });
  h.rbox([0, .800, Z(4.36)], [.105, .040, .10], .008, { mat: MAT.frame }); h.grid((u, v) => [lerp(-.095, .095, u), lerp(.768, .836, v), Z(4.4612)], 1, 1, { mat: MAT.screen, uv: (p, u, v) => [2 - u, v] }); for (const e of [-1, 1]) for (let i = 0; i < 4; i++) h.rbox([e * .112, .775 + i * .018, Z(4.455)], [.006, .006, .006], .002, { mat: MAT.metal });
  // combining glass: two posts, a top edge with cut corners
  const HG = [[-.118, .855], [-.150, .965], [-.142, 1.105], [-.115, 1.135], [.115, 1.135], [.142, 1.105], [.150, .965], [.118, .855]], hz = y => Z(4.22 - (y - .855) * .42), fr = (a, b, r) => { const A = [...a, hz(a[1])], B = [...b, hz(b[1])], d = nrm(sub(B, A)), p = nrm(cross(d, [0, .4, 1])), q = cross(d, p); h.grid((u, v) => add(add(mix3(A, B, u), p, r * cos(v * 2 * PI)), q, r * 1.8 * sin(v * 2 * PI)), 1, 10, { mat: MAT.frame }); }; for (let i = 0; i < 8; i++) if (i < 7) fr(HG[i], HG[i + 1], i < 1 || i > 5 ? .0075 : .0042); fr(HG[0], HG[7], .006); HUDG.push(...HG.map(([x, y]) => [x, y, hz(y)]));
  h.grid((u, v) => { const y = lerp(.86, 1.13, v), w = y < .965 ? lerp(.118, .150, (y - .855) / .11) : y < 1.105 ? lerp(.150, .142, (y - .965) / .14) : lerp(.142, .115, (y - 1.105) / .03); return [lerp(-w, w, u), y, hz(y)]; }, 1, 8, { mat: MAT.glass, uv: () => [2, 2] }); for (const e of [-1, 1]) h.rbox([e * .130, .858, Z(4.24)], [.016, .030, .035], .005, { mat: MAT.frame }); h.rbox([0, .862, Z(4.20)], [.045, .014, .05], .006, { mat: MAT.black });
  // canopy bow seen from inside, with mirrors, a compass and grab handles
  h.grid((u, v) => { const a = (v * 2 - 1) * PI / 2 * .99, P = [[.990, -.030], [.930, -.028], [.915, .0], [.930, .032], [.990, .034]], k = u * 4, i = min(3, floor(k)), kk = lerp(P[i][0], P[i + 1][0], k - i), ds = lerp(P[i][1], P[i + 1][1], k - i), s = 4.33 + ds - .10 * cos(a), q = canopy(s, abs(a), 1), y0 = foreY(4.3, .44) - .015; return [q[0] * kk * (a < 0 ? -1 : 1), y0 + (q[1] - y0) * kk, q[2]]; }, 12, 70, { mat: MAT.frame });
  h.grid((u, v) => { const a = (v * 2 - 1) * PI / 2 * .99, k = lerp(.99, .94, u), q = canopy(7.18, abs(a), 1), y0 = foreY(7.18, .3) - .015; return [q[0] * k * (a < 0 ? -1 : 1), y0 + (q[1] - y0) * k, q[2] + .04]; }, 3, 50, { mat: MAT.frame });
  h.grid((u, v) => { const a = (v * 2 - 1) * PI / 2 * .99, q = canopy(7.24, abs(a), 1), y0 = foreY(7.24, .28) - .06; return [q[0] * u * (a < 0 ? -1 : 1), y0 + (q[1] - y0) * u, q[2]]; }, 3, 40, { mat: MAT.frame });
  const mir = (c, w, hh, yaw) => { const cs = cos(yaw), sn = sin(yaw), T = p => { const d = sub(p, c); return [c[0] + d[0] * cs + d[2] * sn, p[1], c[2] - d[0] * sn + d[2] * cs]; }; h.rbox(c, [w, hh, .010], .006, { mat: MAT.frame, turn: T }); h.grid((u, v) => T(add(c, [lerp(-w + .006, w - .006, u), lerp(-hh + .006, hh - .006, v), -.0108])), 1, 1, { mat: MAT.metal, uv: () => [9, 9] }); }; mir([0, 1.145, Z(4.36)], .062, .026, 0); mir([.305, 1.02, Z(4.40)], .045, .028, -.35); mir([-.305, 1.02, Z(4.40)], .045, .028, .35);
  h.rbox([-.185, 1.105, Z(4.38)], [.030, .028, .025], .008, { mat: MAT.black }); h.grid((u, v) => [-.185 + lerp(-.022, .022, u), 1.105 + lerp(-.012, .012, v), Z(4.4062)], 1, 1, { mat: MAT.screen, uv: (p, u, v) => [3 - u, v] });
  for (const e of [-1, 1]) h.grid((u, v) => { const t = u * PI, r = .008, w = v * 2 * PI, c = [e * (.405 - .035 * sin(t)), .80 + .07 * cos(t), Z(4.42)], d = [e * sin(t) * -1, 0, 0]; return add(add(c, [cos(t) * e, sin(t) * .5, 0], r * cos(w)), [0, 0, 1], r * sin(w)); }, 16, 8, { mat: MAT.patch, uv: (p, u) => [.80 + u * .19, .30] });
  HULLS.pit = await h.finish(1.75, 'pit');
  HULLS.pit.parts = c => { const M = Array.from({ length: 13 }, () => M4.id()), hd = c.head || [0, 0, 0], n = add(EYE, [0, -.10, -.02]), z = new Float32Array(16); M[1] = M4.mul(hinge(n, [0, 1, 0], hd[0]), M4.mul(hinge(n, [1, 0, 0], -hd[1]), hinge(n, [0, 0, 1], hd[2]))); if (c.pov) M[1] = M[2] = M[4] = z; return M; };
}
const HUDG = [];
