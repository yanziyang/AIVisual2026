// The film: when each stage is built, where the camera is, what is labelled. All of it is a pure function of time.
const END = 69, CUT = 59.2;                                              // CUT: change to the camera beside the runway
const WIN = { gear: [7.0, 11.2], frame: [8.0, 14.2], cockpit: [14.2, 17.7], bays: [19.0, 22.6], engines: [23.0, 28.6], fuel: [29.2, 31.8], skin: [32.0, 37.8], glass: [38.0, 39.0] };
const schedule = (stage, at) => lerp(WIN[stage][0], WIN[stage][1], at);
const CHAPTERS = [['Finished aircraft', 0], ['Outline', 4.2], ['Landing gear, airframe', 7], ['Cockpit', 14.6], ['Weapons bays', 18.9], ['Engines', 22.9], ['Fuel', 29.1], ['Skin', 31.9], ['Paint', 39.4], ['Layers', 42.6], ['Take-off', 51]];
//  time   target (aircraft metres)  azimuth  height  distance  lens
const CAM = [
  [0, -2.6, .6, -1, -39, 13, 50, 35], [3.3, -.6, -.2, -.6, -27, 19, 50, 35], [5.7, 0, -2, -1.2, -7, 80, 82, 38], [7.4, 0, -2, 0, -16, 66, 74, 38], [9.6, -1, -.8, 1.6, -32, 33, 45, 38], [12.4, -2.0, -.2, 2.2, -36, 25, 31, 38],
  [14.6, -.4, .3, 5.4, -46, 34, 15.5, 38], [17.4, 0, .6, 5.8, -57, 44, 8.6, 38], [18.9, -.2, .4, 4.2, -73, 45, 12.5, 38], [20.6, -.6, .1, 0, -88, 43, 15.5, 38], [22.6, -1.0, .2, -.4, -97, 43, 15, 38],
  [24.6, -3.2, .5, .4, -108, 38, 13.5, 38], [26.8, -3.8, .5, -1.0, -122, 35, 12.5, 38], [28.8, -3.0, 0, -2.4, -138, 37, 22, 38], [30.8, -2, -.6, -1, -122, 30, 43, 38], [33.2, -1, -.6, 0, -70, 21, 45, 38], [35.8, 0, -.6, .8, -18, 22, 43, 38],
  [38.2, 0, -.4, 2, 22, 20, 35, 38], [40.4, .3, -.5, 0, 20, 21, 42, 38], [42.6, 2, .5, -1, -8, 21, 56, 38], [45, 9, 8.6, -5, -41, 12, 82, 38], [49, 9, 8.6, -5, -30, 10.5, 82, 38], [51.4, 1.5, 0, 0, -8, 8, 48, 38], [53.6, 0, .2, 2, 3, 5.5, 37, 38],
  [56.2, 0, .4, 2, -24, 3.2, 31, 38], [CUT, 0, .5, 2, -56, 3.6, 31, 38],
];
const CC = [1, 2, 3, 4, 5, 6, 7].map(i => curve(CAM.map(k => [k[0], k[i]])));
const D2R = Math.PI / 180;
function planeAt(t) {                                                    // aircraft position and attitude
  if (t < CUT) { const s = Math.max(0, t - 52.6); return { x: 0, y: 0, z: .62 * s * s, pitch: 0, roll: 0, yaw: 0, dist: .62 * s * s }; }
  const s = t - CUT, z = s < 4 ? -235 + 46 * s + 5.2 * s * s : 32.2 + 87.6 * (s - 4), a = Math.max(0, s - 2.75), up = a < 1.6 ? 4.6 * a * a : 11.8 + 11 * (a - 1.6) + 3.72 * (1 - Math.exp(-(a - 1.6))), b = sstep(1.7, 4.6, a), y0 = Math.max(0, s - 4.6);
  return { x: -2.1 * y0 * y0 * 1.6, y: up, z, pitch: sstep(-.7, 1.2, s - 2.75) * 9.5 * D2R + b * 3 * D2R, roll: b * 27 * D2R, yaw: -y0 * .055, dist: z };
}
function filmCam(t, out) {
  if (t < CUT) {
    const [x, y, z, az, el, d, fov] = CC.map(f => f(t)), p = planeAt(t), a = az * D2R, e = el * D2R;
    out.tgt.set(x + p.x, y + p.y, z + p.z); out.pos.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(d).add(out.tgt); out.pos.y = Math.max(out.pos.y, GROUND + .9); out.fov = fov;
  } else {
    const s = t - CUT, p = planeAt(t), lead = sstep(0, 3.4, s);
    out.pos.set(-15.5, GROUND + 1.25, 34); out.tgt.set(lerp(-8, p.x - 1, lead), lerp(1.6, p.y + .2, lead) - 22 * sstep(5, 8, s), p.z + lerp(0, 3, lead)); out.fov = s < 4.2 ? lerp(34, 52, sstep(1.2, 4.0, s)) : lerp(52, 19, sstep(4.4, 7.8, s));
  }
  return out;
}
function stateAt(t) {
  const s = { uT: 1e4, paint: 99, lines: 0, exp: [0, 0, 0, 0, 0], dusk: 0, lights: 0, draw: 0, drawA: 0, props: t < CUT, hud: 0, cards: 0, title: 1, end: 0, fade: 1 };
  if (t > 3.0 && t < 4.4) s.uT = lerp(40, 6, easeIO(ramp(3.0, 4.3, t)));  // the finished jet comes apart in a second
  else if (t >= 4.4 && t < 42) s.uT = t;
  if (t >= 4.4 && t < 42.2) s.paint = t < 39.4 ? -20 : lerp(-6, 40, ramp(39.4, 42, t));
  s.lines = sstep(41.4, 42.4, t) * (1 - sstep(43.2, 44.4, t));
  const e = easeIO(ramp(42.9, 45.2, t)) * (1 - easeIO(ramp(49.4, 51.6, t))); [0, 5.4, 11.0, 16.6, 22].forEach((h, i) => s.exp[i] = h * e * .92);
  s.dusk = sstep(49.6, 53, t); s.lights = sstep(51.2, 53.2, t); s.draw = ramp(4.2, 6.6, t); s.drawA = sstep(4.0, 4.3, t) * (1 - sstep(8.6, 10.4, t));
  s.hud = sstep(6.6, 7.1, t) * (1 - sstep(42.2, 42.9, t)); s.cards = sstep(44.6, 45.4, t) * (1 - sstep(48.8, 49.5, t)); s.title = 1 - sstep(62.5, 63.3, t); s.end = sstep(64.2, 65.2, t);
  s.fade = sstep(0, .5, t) * (1 - sstep(END - .7, END - .05, t)); if (Math.abs(t - CUT) < .13) s.fade *= Math.abs(t - CUT) / .13;
  return s;
}
const ty = (x, u, d = 0) => topIn(x, u) + d;
const LABELS = [
  ['Nose gear', [0, -2.2, Z(3.6)], 7.9, 11.4, 70, 46], ['Main gear, four wheels each side', [-6.6, -2.1, Z(11.3)], 8.6, 12.0, -60, 70], ['Wing spars', [-15, .1, Z(uAt(15, .11))], 10.8, 14.0, -40, -84], ['Wing ribs', [13, .2, Z(uAt(13, .4))], 11.5, 14.2, -30, -80], ['Centre keel', [0, 1.7, Z(8.4)], 11.0, 14.2, -90, -90],
  ['Two ejection seats', [-.5, 1.1, Z(4.7)], 16.0, 18.6, -190, -70], ['Instrument panel', [.5, 1.0, Z(3.1)], 16.6, 18.7, 150, 40], ['Radar panel', [-2.75, -.1, Z(3.2)], 17.9, 20.2, -40, 110],
  ['Rotating launcher, empty', [-1.3, .35, Z(9.4)], 20.0, 22.0, -120, -120], ['Bay liner tiles', [1.6, .66, Z(10.6)], 21.7, 23.6, 90, -110],
  ['S-shaped intake duct', [-5.0, 1.0, Z(8.1)], 23.7, 26.2, 60, 110], ['F118 turbofan', [-4.92, .8, Z(10.7)], 24.6, 28.2, -150, -120], ['Flat exhaust', [-4.6, .75, Z(14.0)], 26.6, 29.2, -150, 60],
  ['Wing fuel cells', [-13, .35, Z(uAt(13, .45))], 30.3, 32.6, -40, -90], ['Hydraulic and power lines', [-19, 0, Z(uAt(19, .2))], 31.2, 33.4, 30, 90],
  ['Engine cover', [-4.3, 1.9, Z(9)], 35.4, 37.6, -60, -110], ['Leading edge', [-14, 0, Z(uAt(14, .04))], 36.4, 38.6, -70, 70], ['Elevons', [15, .1, Z(uAt(15, .93))], 37.0, 39.2, 40, -90], ['Split rudder', [-24, .1, Z(uAt(24, .9))], 37.4, 39.4, -20, -80], ['Cockpit windows', [.6, 1.55, Z(3.4)], 38.7, 40.4, 120, 90],
].map(([text, p, a, b, dx, dy]) => ({ text, p: new V3(...p), a, b, dx, dy }));
const CARDS = [
  ['Landing gear', 'Ten wheels on three legs', LAYER.gear, [7.4, -1.4, Z(11.3)], STAGES[0].color], ['Lower skin', 'Bay and gear doors, access panels', LAYER.lower, [17, 0, Z(15)], '#7d8a5c'], ['Airframe', 'Spars, ribs, keels, bulkheads', LAYER.frame, [17, 0, Z(15)], STAGES[1].color],
  ['Systems', 'Cockpit, bays, engines, fuel', LAYER.systems, [17, 0, Z(15)], STAGES[5].color], ['Upper skin', 'Engine covers, elevons, windows', LAYER.upper, [17, 0, Z(15)], STAGES[6].color],
].map(([name, sub, layer, p, color], i) => ({ n: i + 1, name, sub, layer, p: new V3(...p), color }));

// Outline drawing on the runway: ribbons that draw themselves along their length.
function buildOutline() {
  const p = [], q = [], idx = [], add = (pts, w, a, b) => {
    const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    for (let i = 0; i < pts.length - 1; i++) { const [x0, u0] = pts[i], [x1, u1] = pts[i + 1], l = Math.hypot(x1 - x0, u1 - u0) || 1, dx = (x1 - x0) / l, du = (u1 - u0) / l, o = p.length / 3; for (const [x, u, e, s] of [[x0, u0, -1, L[i]], [x1, u1, 1, L[i + 1]]]) for (const k of [-1, 1]) { p.push(x + dx * e * w / 2 - du * k * w / 2, GROUND + .04, Z(u + du * e * w / 2 + dx * k * w / 2)); q.push(lerp(a, b, s / L[L.length - 1])); } idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  };
  const inset = OUTLINE.map(([x, u]) => [x * .965, lerp(10.5, u, .945)]);
  for (const s of [-1, 1]) {
    const m = a => a.map(([x, u]) => [s * x, u]); add(m(OUTLINE), .24, 0, .55); add(m(inset), .09, .1, .6);
    for (let i = 0; i < RIBX.length; i += 2) add(m([[RIBX[i], uAt(RIBX[i], .1)], [RIBX[i], uAt(RIBX[i], .9)]]), .07, .4 + i * .01, .62 + i * .01);
    for (const t of [.36, .62]) add(m(RIBX.map(x => [x, uAt(x, t)])), .07, .45, .8);
    add(m([[2.4, 7], [3.35, 6.5], [4.3, 7.1], [5.25, 6.5], [6.2, 7], [6.2, 14.4], [4.3, 13.6], [2.4, 14.4], [2.4, 7]]), .12, .5, .8);
    add(m([[0, 7], [2.1, 7], [2.1, 13.8], [0, 13.8]]), .08, .55, .85); add(m([...PANES[0], PANES[0][0]]), .06, .7, .9); add(m([...PANES[1], PANES[1][0]]), .06, .7, .9);
    for (let k = 0; k < 9; k++) { const r = [.35, .55][k % 2]; if (k < 2) add(m(Array.from({ length: 25 }, (_, i) => [[3.72, 4.92][k] + .52 * Math.cos(i / 24 * TAU), 10.4 + .52 * Math.sin(i / 24 * TAU)])), .07, .6, .9); }
    add(m([[HALF, HALF * SWEEP + 1], [HALF, 25.6]]), .08, .6, .8); add(m([[0, 24.8], [HALF, 24.8]]), .1, .65, .95); add(m([[HALF - 1.2, 24.4], [HALF, 24.8], [HALF - 1.2, 25.2]]), .1, .9, .97);
  }
  add([[-1, 0], [-31, 0]], .08, .6, .85); add([[-XT - 1, UT], [-31, UT]], .08, .6, .7); add([[-30, 10.5], [-30, 0]], .1, .7, .95); add([[-30, 10.5], [-30, UT]], .1, .7, .95); for (const [u, d] of [[0, 1.2], [UT, -1.2]]) add([[-30.4, u + d], [-30, u], [-29.6, u + d]], .1, .9, .97);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { d: { value: 0 }, a: { value: 0 } }, vertexShader: 'attribute float q; varying float v; void main(){ v=q; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; uniform float d,a; void main(){ if(v>d) discard; float h=smoothstep(.05,0.,d-v)*step(d,.999); gl_FragColor=vec4(vec3(1.15,1.13,1.06)+h*2.,a*.92); ' + SQUEEZE + ' }' }));
  m.frustumCulled = false; m.renderOrder = 2; return m;
}
