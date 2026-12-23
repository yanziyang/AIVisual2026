// The car, its cabin and the driver. Car space: metres, x right, y up, -z forward, origin on the ground.
// Everything here is an original design: no real maker, team, sponsor or person.
const Car = (() => {
  const { ell, cap, box, su, ss, solid, mirror, tube, pipe, cyl, rbox, loft, M, Kit } = Shape;
  const DX = -.352;                                 // driver's centre line
  const WHEEL = V3(-.345, .965, -.315), TILT = -.36;  // steering wheel centre and rake
  const NECK = V3(DX, 1.075, .035);

  // ---- printed and lit surfaces
  const cnv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.userData = { g, c }; return t; };
  const font = (px, w = 700) => `${w} ${px}px "Segoe UI","Arial",sans-serif`;
  const dash = cnv(512, 288, () => {}); let dashKey = '';
  function drawDash(gear, rpm, t) {
    const lit = clamp(floor((rpm - 5200) / 230), 0, 10), key = gear + '|' + lit + '|' + (t * 2 | 0) % 40; if (key === dashKey) return; dashKey = key;
    const { g } = dash.userData; g.fillStyle = '#0b1013'; g.fillRect(0, 0, 512, 288);
    for (let i = 0; i < 10; i++) { g.fillStyle = i < lit ? (i < 4 ? '#38e058' : i < 8 ? '#ffb020' : '#ff3528') : '#1a2024'; g.fillRect(46 + i * 43, 14, 30, 13); }
    g.fillStyle = '#dfeaf0'; g.font = font(250, 800); g.textAlign = 'center'; g.fillText(gear, 128, 262);
    g.textAlign = 'right'; const wt = 86 + round(noise1(t * .2, 50) * 3), ot = 101 + round(noise1(t * .13, 51) * 4);
    [['WATER', wt, 62], ['OIL', ot, 172]].forEach(([n, v, y]) => { g.fillStyle = '#3b4d59'; g.fillRect(262, y, 226, 30); g.fillStyle = '#cfdbe2'; g.font = font(23, 600); g.textAlign = 'left'; g.fillText(n, 270, y + 24); g.textAlign = 'right'; g.fillStyle = '#eef5f8'; g.font = font(80, 700); g.fillText(v, 486, y + 100); });
    dash.needsUpdate = true;
  }
  const panel = cnv(512, 672, (g, w, h) => {
    g.fillStyle = '#3c4144'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${i % 3 ? '10,12,13' : '120,125,125'},${hash1(i) * .13})`; g.fillRect(hash1(i + .3) * w, hash1(i + .7) * h, 1 + hash1(i * 1.7) * 26, 1.4); }
    g.fillStyle = '#c9cfcf'; g.font = font(27, 600); g.textAlign = 'center'; g.fillText('IGN', 92, 214); g.fillText('START', 252, 214); g.fillText('MASTER', 414, 214);
    ['FUEL', 'FAN', 'WIPE', 'HAZ', 'LAMP', 'WASH', 'HORN', 'DIFF'].forEach((s, i) => { const x = 40 + (i % 4) * 112, y = 292 + floor(i / 4) * 128; g.fillStyle = '#15191b'; g.beginPath(); g.roundRect(x, y, 94, 88, 12); g.fill(); g.strokeStyle = '#686f71'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#c3caca'; g.font = font(24, 600); g.fillText(s, x + 47, y + 60); });
    for (const [x, y] of [[24, 24], [488, 24], [24, 648], [488, 648]]) { g.fillStyle = '#14181a'; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); }
  });
  const label = (txt, w, h, fg, bg, px) => cnv(w, h, g => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.fillStyle = fg; g.font = font(px, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 2); });

  const A = [.95, .36, .05], TEAL = [.10, .55, .52], STEEL = [.12, .19, .235], PALE = [.50, .58, .62], DARKC = [.035, .05, .062];
  const mats = {
    frame: cabMat([.016, .017, .018], .55, { bump: .0006, bscale: 9 }), roof: cabMat([.013, .0135, .014], .9, { bump: .0012, bscale: 14 }),
    door: cabMat([.022, .024, .026], .6, { bump: .0006, bscale: 7 }), dash: cabMat([.020, .021, .023], .46, { kind: 1, bump: .0005, bscale: 5.5, side: THREE.DoubleSide, clay: [.07, .105, .13] }),
    tube: cabMat([.030, .033, .036], .33, { bump: .00025, bscale: 9, clay: STEEL }), black: cabMat([.011, .012, .013], .42, { bump: .00005, bscale: 20, clay: DARKC }),
    slit: cabMat([.0015, .0015, .0015], .9, { clay: [.02, .03, .035] }), alu: cabMat([.50, .51, .52], .34, { metal: 1, bump: .00015, bscale: 30, clay: PALE }),
    dkalu: cabMat([.075, .08, .085], .38, { metal: .75, bump: .00004, bscale: 25, clay: [.32, .41, .46] }), gold: cabMat([.80, .47, .12], .3, { metal: 1, clay: A }),
    suede: cabMat([.017, .017, .018], .72, { bump: .0006, bscale: 22, clay: DARKC }), band: cabMat([.62, .36, .015], .7, { bump: .0004, bscale: 20, clay: A }),
    red: cabMat([.50, .018, .012], .35, { emis: .04, clay: A }), blue: cabMat([.03, .10, .40], .35, { clay: TEAL }), white: cabMat([.50, .51, .50], .5, { clay: PALE }),
    led: cabMat([.10, 1.0, .10], .4, { emis: 1.6, clay: TEAL }), cable: cabMat([.20, .205, .20], .45, { clay: PALE }), cloth: cabMat([.034, .037, .042], .93, { kind: 2, bump: .0011, bscale: 9, clay: [.19, .27, .32] }),
    glove: cabMat([.125, .122, .115], .82, { kind: 3, bump: .0011, bscale: 16, clay: PALE }), seam: cabMat([.34, .33, .30], .85, { clay: PALE }), seat: cabMat([.014, .015, .017], .88, { kind: 2, bump: .0008, bscale: 16, clay: DARKC }),
    belt: cabMat([.44, .155, .012], .72, { bump: .0004, bscale: 42, clay: A }), face: cabMat([.010, .010, .011], .95, { bump: .001, bscale: 12, clay: DARKC }),
    helmet: cabMat([1, 1, 1], .42, { coat: 1, defines: { PAINT: 1 }, clay: [.62, .67, .69] }), trim: cabMat([.010, .010, .011], .5, { clay: [.13, .2, .24] }),
    hood: cabMat([.55, .50, .39], .4, { coat: 1, open: 1 }), wiper: cabMat([.016, .017, .018], .5, { open: .55 }),
    screen: cabMat([1, 1, 1], .25, { map: dash, defines: { MAPPED: 1 }, emis: .30 }), panel: cabMat([1, 1, 1], .5, { map: panel, defines: { MAPPED: 1 } }),
    tag: cabMat([.7, .7, .7], .8, { map: label('FJELLRAV', 512, 96, '#7fd0cb', null, 84), defines: { MAPPED: 1 }, emis: .004 }),
    plate: cabMat([.8, .8, .8], .5, { map: label('47  B+', 256, 80, '#20262a', '#9aa09c', 52), defines: { MAPPED: 1 } }),
    rubber: cabMat([.008, .0085, .009], .8, { bump: .001, bscale: 20, side: THREE.DoubleSide, clay: [.022, .031, .038] }), rim: cabMat([.4, .42, .43], .35, { metal: 1, side: THREE.DoubleSide, clay: [.42, .49, .53] }),
    amber: cabMat([.6, .25, .02], .5, { clay: A }), teal: cabMat([.02, .3, .28], .5, { clay: TEAL }), steel: cabMat([.03, .033, .036], .4, { clay: STEEL }), skin: cabMat([.03, .03, .03], .6, { clay: [.075, .115, .14] })
  };
  const cabin = new THREE.Scene(); cabin.matrixWorldAutoUpdate = false;

  // ---- body shell, only what the onboard camera can see (hidden in the chassis view)
  function shell() {
    const K = new Kit(), q = new THREE.Matrix4().makeBasis(V3(1, 0, 0), Glass.up, Glass.nrm).setPosition(Glass.B);
    const hole = (s, hw0, hw1, len, r) => {
      const h = new THREE.Path(), P = [[-hw0, 0], [hw0, 0], [hw1, len], [-hw1, len]].map(p => new THREE.Vector2(...p));
      for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], z = P[(i + 3) % 4], u = z.clone().sub(a).setLength(r), v = b.clone().sub(a).setLength(r); const p0 = a.clone().add(u), p1 = a.clone().add(v); i ? h.lineTo(p0.x, p0.y) : h.moveTo(p0.x, p0.y); h.quadraticCurveTo(a.x, a.y, p1.x, p1.y); }
      h.closePath(); s.holes.push(h);
    };
    const s = new THREE.Shape(); s.moveTo(-.80, -.10); s.lineTo(.80, -.10); s.lineTo(.74, .70); s.lineTo(-.74, .70); s.closePath(); hole(s, Glass.hw0, Glass.hw1, Glass.len, .075);
    K.add('frame', new THREE.ExtrudeGeometry(s, { depth: .034, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 2, curveSegments: 10 }), q);
    // rubber seal
    const seal = []; const cor = [[-Glass.hw0, 0], [Glass.hw0, 0], [Glass.hw1, Glass.len], [-Glass.hw1, Glass.len]];
    for (let i = 0; i < 4; i++) { const a = cor[i], b = cor[(i + 1) % 4]; for (let j = 0; j < 14; j++) { const t = (j + .5) / 14, x = lerp(a[0], b[0], .09 + .82 * t), y = lerp(a[1], b[1], .09 + .82 * t); const p = Glass.at(x, y, .046); seal.push([p.x, p.y, p.z]); } }
    K.add('trim', tube(seal, .008, 160, 6, true));
    const sidePane = sx => {
      const h = new THREE.Shape(); h.moveTo(-.80, .28); h.lineTo(1.25, .28); h.lineTo(1.25, 1.50); h.lineTo(-.13, 1.50); h.lineTo(-.62, 1.035); h.lineTo(-.80, 1.0); h.closePath();
      const o = new THREE.Path(); o.moveTo(-.50, 1.035); o.quadraticCurveTo(-.52, 1.02, -.48, 1.02); o.lineTo(.30, 1.02); o.quadraticCurveTo(.34, 1.02, .34, 1.06); o.lineTo(.34, 1.345); o.quadraticCurveTo(.34, 1.385, .30, 1.385); o.lineTo(-.10, 1.385); o.quadraticCurveTo(-.145, 1.385, -.175, 1.35); o.closePath(); h.holes.push(o);
      const g = new THREE.ExtrudeGeometry(h, { depth: .035, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 2, curveSegments: 8 });
      return g.applyMatrix4(new THREE.Matrix4().makeBasis(V3(0, 0, 1), V3(0, 1, 0), V3(-1, 0, 0)).setPosition(sx > 0 ? .735 : -.70, 0, 0));
    };
    K.add('door', sidePane(-1)); K.add('door', sidePane(1));
    const roof = loft([[-.17, 1.448], [.0, 1.468], [.4, 1.482], [1.2, 1.47]], -.74, .74, 24, (x, z, y) => [x, y - .03 * x * x * 2, z]); K.add('roof', roof);
    K.add('roof', rbox(.34, .012, .16, .006), M(.18, 1.447, .03)); K.add('roof', rbox(.30, .006, .012, .002), M(.18, 1.438, -.04));
    K.add('black', new THREE.BoxGeometry(1.6, .02, 2.4), M(0, .27, .2)); K.add('black', new THREE.BoxGeometry(1.6, .8, .02), M(0, .62, -.78));
    // outside: bonnet and scuttle, just visible above the dash
    K.add('hood', loft([[-.625, 1.035], [-.66, 1.040], [-.9, 1.028], [-1.25, .975], [-1.6, .86]], -.74, .74, 30, (x, z, y) => [x, y - .10 * pow(abs(x) / .74, 3) + .010 * sstep(.2, .16, abs(x - .0)) * sstep(-.62, -.8, z), z]));
    K.add('black', new THREE.BoxGeometry(1.3, .012, .05), M(0, 1.022, -.63));
    return K.done(mats, { shell: true });
  }

  // ---- dashboard, switch panel, small fittings
  function dashboard() {
    const K = new Kit();
    const prof = [[-.66, 1.030], [-.60, 1.047], [-.52, 1.050], [-.455, 1.040], [-.425, 1.012], [-.418, .965], [-.425, .90], [-.45, .83], [-.50, .76], [-.56, .72]];
    K.add('dash', loft(prof, -.70, .70, 70, (x, z, y, t) => {
      const bin = sstep(-.62, -.56, x) * sstep(-.10, -.17, x) * sstep(.30, .1, t) * .016;   // cowl ahead of the driver
      return [x, y + bin - .012 * sstep(.45, .7, abs(x)) * sstep(.8, .2, t), z + .028 * sstep(.35, .7, abs(x)) * sstep(.15, .5, t) + .006 * sin(x * 9) * sstep(.3, .6, t)];
    }));
    const slot = (x0, x1, z0, z1) => { K.add('slit', tube([[x0, 1.0515, z0], [(x0 + x1) / 2, 1.0522, (z0 + z1) / 2], [x1, 1.0505, z1]], .0022, 24, 6)); for (let i = 0; i <= 5; i++) K.add('cable', cyl(.0011, .0011, .012, 6), M(lerp(x0, x1, i / 5), 1.053, lerp(z0, z1, i / 5), PI / 2)); };
    slot(-.16, .06, -.515, -.51); slot(.13, .47, -.508, -.495);
    const vent = (x, y, z, ry) => { K.add('trim', rbox(.106, .054, .012, .006), M(x, y, z, 0, ry)); K.add('slit', rbox(.094, .042, .004, .003), M(x + sin(ry) * .006, y, z + .006, 0, ry)); for (let i = 0; i < 4; i++) K.add('black', rbox(.092, .0035, .008, .001), M(x + sin(ry) * .008, y - .015 + i * .010, z + .009, .5, ry)); };
    vent(.575, .885, -.395, -.12); vent(-.60, .90, -.395, .15); vent(-.225, .885, -.414, 0);
    K.add('plate', new THREE.PlaneGeometry(.052, .016), M(.262, .935, -.4125, .05)); K.add('dkalu', rbox(.09, .026, .006, .002), M(.345, .952, -.414));
    K.add('alu', cyl(.005, .005, .014, 10), M(.318, .952, -.408, PI / 2)); K.add('alu', cyl(.005, .005, .014, 10), M(.372, .952, -.408, PI / 2));
    K.add('cable', tube([[.372, .950, -.402], [.398, .940, -.375], [.408, .905, -.36], [.395, .872, -.362], [.362, .862, -.37], [.335, .878, -.38], [.326, .905, -.395], [.324, .922, -.41]], .0032, 60, 8)); K.add('alu', cyl(.0055, .0055, .02, 10), M(.386, .947, -.388, .6, .8, .9));
    for (const [x, y] of [[.21, .905], [.47, .925], [.12, .955], [.52, .84]]) K.add('alu', cyl(.0035, .0035, .004, 8), M(x, y, -.412, PI / 2));
    K.add('white', tube([[.60, 1.053, -.47], [.612, 1.045, -.425], [.63, 1.025, -.395], [.66, 1.012, -.385], [.70, 1.008, -.38]], .0042, 40, 8));
    // switch panel on its bracket
    const P = M(.098, .868, -.205, -.50, -.10), at = (x, y, z, rx = 0, rz = 0) => P.clone().multiply(M(x, y, z, rx, 0, rz));
    K.add('black', rbox(.130, .170, .030, .006), at(0, 0, -.017)); K.add('panel', new THREE.PlaneGeometry(.128, .168), at(0, 0, .0012));
    K.add('dkalu', rbox(.012, .10, .05, .002), at(.074, .01, -.03)); K.add('dkalu', tube([[0, 0, 0], [.004, .02, .02], [.010, .045, .026]], .0025, 16, 6), at(.072, -.02, -.01));
    const px = x => (x / 512 - .5) * .128, py = y => (.5 - y / 672) * .168;
    K.add('alu', cyl(.0065, .0065, .006, 6), at(px(92), py(112), .003, PI / 2)); K.add('alu', cyl(.0022, .0034, .021, 10), at(px(92), py(100), .013, PI / 2 - .5));
    K.add('alu', new THREE.TorusGeometry(.0115, .0018, 8, 26), at(px(252), py(112), .003)); K.add('black', cyl(.0105, .0105, .007, 22), at(px(252), py(112), .003, PI / 2));
    K.add('dkalu', cyl(.0135, .0135, .005, 22), at(px(414), py(112), .003, PI / 2)); K.add('red', cyl(.0125, .0115, .014, 26), at(px(414), py(112), .012, PI / 2));
    for (let i = 0; i < 8; i++) { const x = px(87 + (i % 4) * 112), y = py(336 + floor(i / 4) * 128); if ([0, 1, 4, 5].includes(i)) K.add('led', new THREE.SphereGeometry(.0022, 8, 6), at(x - .001, y + .0136, .002)); }
    // sequential shifter
    K.add('black', cyl(.034, .012, .03, 20), M(.080, .72, -.07)); K.add('dkalu', cyl(.0065, .0065, .16, 12), M(.080, .80, -.075, -.1)); K.add('alu', cyl(.0125, .0115, .05, 20), M(.080, .895, -.084, -.1));
    for (let i = 0; i < 4; i++) K.add('black', new THREE.TorusGeometry(.0126, .0010, 6, 24), M(.080, .880 + i * .009, -.083 - i * .0009, PI / 2 - .1)); K.add('alu', new THREE.SphereGeometry(.0125, 18, 10), M(.080, .919, -.0865, 0, 0, 0, [1, .4, 1]));
    K.add('trim', rbox(.10, .02, .34, .01), M(.08, .70, -.06));
    return K.done(mats, { cast: true });
  }

  // ---- roll cage
  function cage() {
    const K = new Kit(), t = (...p) => K.add('tube', pipe(p, .0195)), th = (...p) => K.add('tube', pipe(p, .015, .04));
    for (const s of [-1, 1]) {
      t([s * .655, .34, -.60], [s * .660, 1.0, -.565], [s * .590, 1.415, -.105], [s * .565, 1.425, .72]);        // A pillar and roof rail
      t([s * .655, .37, .72], [s * .640, 1.0, .72], [s * .565, 1.425, .72]); t([s * .64, .38, -.58], [s * .64, .38, .72]); th([s * .655, .42, -.58], [s * .64, .92, .70]); th([s * .655, .86, -.57], [s * .64, .44, .70]);
    }
    t([-.585, 1.415, -.10], [.585, 1.415, -.10]); t([-.565, 1.425, .72], [.565, 1.425, .72]); th([-.56, 1.40, .72], [.60, .42, .72]); th([.56, 1.40, .72], [-.60, .42, .72]); t([-.64, .92, .72], [.64, .92, .72]);
    t([-.655, .93, -.585], [.655, .93, -.585]); t([-.64, .38, -.58], [.64, .38, -.58]); t([-.64, .38, .72], [.64, .38, .72]);
    for (let i = 0; i < 2; i++) K.add('dkalu', cyl(.024, .024, .035, 16), M(i ? .647 : -.647, 1.075, -.480, -.85));
    return K.done(mats, { cast: true });
  }

  // ---- steering wheel with gloved hands
  const grip = p => {
    let d = box(p, [.027, -.006, .026], [.021, .043, .031], .018);
    d = su(d, cap(p, [.032, -.030, .045], [.034, -.052, .088], .029, .030), .035);
    [[.034, .0112], [.0115, .0118], [-.0115, .0115], [-.034, .0102]].forEach(([y, r], i) => {
      const o = (i - 1.5) * .0015, f = [[.036, y, .012], [.034 + o, y, -.018], [.010, y * .97, -.031], [-.016, y * .95, -.022], [-.025, y * .94, .001]];
      let e = 9; for (let k = 0; k < 4; k++) e = su(e, cap(p, f[k], f[k + 1], r * (1 - k * .04), r * (.96 - k * .04)), .006);
      d = su(d, e, .008);
    });
    let th = su(cap(p, [.022, .012, .042], [.001, .042, .033], .0155, .0135), cap(p, [.001, .042, .033], [-.012, .064, .018], .0135, .0115), .008); d = su(d, th, .014);
    d = su(d, cap(p, [.034, -.050, .086], [.036, -.060, .108], .034, .039), .012);
    return d + .0010 * sin(p[1] * 260 + p[0] * 90) * sstep(.05, .09, p[2]);
  };
  const HAND = { R: .06, L: PI - .10, wrist: [.036, -.060, .104] };
  function wheel() {
    const K = new Kit(), R = .163;
    K.add('suede', new THREE.TorusGeometry(R, .0152, 18, 96)); K.add('band', new THREE.TorusGeometry(R, .0156, 18, 10, .15), M(0, 0, 0, 0, 0, PI / 2 - .075));
    for (let i = 0; i < 90; i++) { const a = i / 90 * TAU; if (abs(a - PI / 2) < .09) continue; K.add('seam', cyl(.0006, .0006, .006, 4), M(cos(a) * (R - .0153), sin(a) * (R - .0153), .0015, 0, 0, a + .5)); }
    const s = new THREE.Shape(), arm = (a, w) => [[cos(a) * .152 - sin(a) * w, sin(a) * .152 + cos(a) * w], [cos(a) * .152 + sin(a) * w, sin(a) * .152 - cos(a) * w]];
    const pts = [arm(-.14, .017)[1], arm(-.14, .017)[0], [.062, .030], [.030, .046], [-.030, .046], [-.062, .030], arm(PI + .14, .017)[1], arm(PI + .14, .017)[0], [-.050, -.040], [-.026, -.066], arm(-PI / 2, .017)[1], arm(-PI / 2, .017)[0], [.026, -.066], [.050, -.040]];
    pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); s.closePath();
    const hole = (x, y, r) => { const h = new THREE.Path(); h.absarc(x, y, r, 0, TAU, true); s.holes.push(h); };
    hole(0, 0, .021); for (const a of [.45, PI - .45, -.9, PI + .9]) hole(cos(a) * .040, sin(a) * .040, .0055); hole(.095, -.012, .0075); hole(-.095, -.012, .0075); hole(0, -.092, .008); hole(0, -.115, .006);
    K.add('dkalu', new THREE.ExtrudeGeometry(s, { depth: .004, bevelEnabled: true, bevelThickness: .0008, bevelSize: .0008, bevelSegments: 1, curveSegments: 16 }), M(0, 0, .002));
    K.add('gold', cyl(.030, .036, .026, 32), M(0, 0, -.016, PI / 2)); K.add('dkalu', new THREE.TorusGeometry(.0235, .0025, 8, 32), M(0, 0, .0075)); K.add('black', cyl(.019, .019, .01, 24), M(0, 0, .001, PI / 2));
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; K.add('alu', cyl(.0026, .0026, .003, 8), M(cos(a) * .031, sin(a) * .031, .008, PI / 2)); }
    K.add('black', cyl(.0082, .0082, .009, 16), M(-.066, .018, .010, PI / 2)); K.add('red', cyl(.0062, .0056, .008, 18), M(-.066, .018, .016, PI / 2)); K.add('black', cyl(.0082, .0082, .009, 16), M(.066, .018, .010, PI / 2)); K.add('blue', cyl(.0062, .0056, .008, 18), M(.066, .018, .016, PI / 2));
    for (const q of [-1, 1]) { K.add('amber', rbox(.052, .030, .003, .006), M(q * .108, .040, -.030, 0, q * .12, q * .25)); K.add('dkalu', rbox(.05, .012, .004, .002), M(q * .062, .022, -.024, 0, q * .1, q * .3)); }
    const h = solid(grip, [-.045, -.115, -.052], [.085, .085, .152], .0031), put = (a, g) => K.add('glove', g, new THREE.Matrix4().makeRotationZ(a).multiply(M(R)));
    put(HAND.R, h); put(HAND.L, mirror(h, 1));
    const seam = tube([[.049, .036, .006], [.051, .018, .030], [.052, -.012, .042], [.060, -.040, .070], [.068, -.056, .104]], .0008, 30, 4); K.add('seam', seam, new THREE.Matrix4().makeRotationZ(HAND.R).multiply(M(R))); K.add('seam', mirror(seam, 1), new THREE.Matrix4().makeRotationZ(HAND.L).multiply(M(R)));
    return K.done(mats, { cast: true });
  }
  function column() {
    const K = new Kit(), Q = new THREE.Matrix4().makeRotationX(TILT).setPosition(WHEEL), at = (...a) => Q.clone().multiply(M(...a));
    K.add('dkalu', cyl(.017, .017, .20, 16), at(0, 0, -.125, PI / 2)); K.add('alu', cyl(.040, .036, .11, 6), at(0, -.002, -.20, PI / 2));
    const D = at(.030, .094, -.070, .10, -.12); K.add('black', rbox(.112, .068, .016, .007), D.clone().multiply(M(0, 0, -.010))); K.add('trim', rbox(.106, .006, .008, .002), D.clone().multiply(M(0, .034, -.002)));
    K.add('screen', new THREE.PlaneGeometry(.099, .0557), D.clone().multiply(M(0, 0, -.0012))); K.add('dkalu', cyl(.008, .008, .10, 10), at(.024, .05, -.11, .7));
    return K.done(mats, { cast: true });
  }

  // ---- driver
  const SH = { R: V3(DX + .188, .950, .085), L: V3(DX - .188, .950, .085) };
  const torsoSD = p => {
    let d = ell(p, [DX, .77, .125], [.172, .24, .120]); d = su(d, ell(p, [DX, .55, .16], [.165, .16, .135]), .08);
    d = su(d, cap(p, [DX - .165, .945, .085], [DX + .165, .945, .085], .068), .07); d = su(d, cap(p, [DX, .95, .07], [DX, 1.055, .045], .066, .058), .045);
    for (const s of [-1, 1]) { const k = [DX + s * .115, .66, -.27], q = [DX + s * .10, .40, -.62]; d = su(d, cap(p, [DX + s * .09, .50, .10], k, .088, .066), .05); d = su(d, cap(p, k, q, .062, .046), .02); d = su(d, cap(p, q, [q[0], .42, -.74], .042, .036), .02); }
    return d + .0035 * sin(p[1] * 46 + p[0] * 20) * sstep(.9, .6, p[1]);
  };
  const seatSD = p => {
    const x = p[0] - DX, bend = .10 * max(0, .75 - p[1]);
    let d = box([x, p[1], p[2] - bend * 0], [0, .72, .285], [.225, .365, .032], .03);
    for (const s of [-1, 1]) { d = su(d, box([x - s * .218, p[1], p[2] + (p[1] - .72) * .05], [0, .86, .215], [.026, .15, .085], .025), .05); d = su(d, box([x - s * .215, p[1], p[2]], [0, .50, .10], [.028, .11, .20], .027), .05); }
    d = su(d, box([x, p[1], p[2]], [0, .375, .06], [.215, .035, .25], .03), .06); d = su(d, box([x, p[1], p[2]], [0, 1.09, .27], [.125, .10, .03], .03), .06);
    for (const s of [-1, 1]) d = ss(d, box([x - s * .075, p[1], p[2]], [0, .985, .28], [.034, .016, .12], .014), .01);
    return d;
  };
  function driver() {
    const K = new Kit();
    K.add('cloth', solid(torsoSD, [DX - .30, .32, -.80], [DX + .30, 1.12, .33], .0125)); K.add('seat', solid(seatSD, [DX - .29, .31, -.18], [DX + .29, 1.22, .35], .012));
    // harness: ribbons laid over the torso surface
    const lay = (pts, w) => {
      const c = new THREE.CatmullRomCurve3(pts.map(p => V3(...p))), n = 40, pos = [], uv = [], idx = [], P = c.getPoints(n);
      const drop = p => { for (let i = 0; i < 24; i++) { const d = torsoSD([p.x, p.y, p.z]) - .007; const e = .004, g = V3(torsoSD([p.x + e, p.y, p.z]) - torsoSD([p.x - e, p.y, p.z]), torsoSD([p.x, p.y + e, p.z]) - torsoSD([p.x, p.y - e, p.z]), torsoSD([p.x, p.y, p.z + e]) - torsoSD([p.x, p.y, p.z - e])).normalize(); if (abs(d) < 5e-4) break; p.addScaledVector(g, -d * .8); } return p; };
      for (let i = 0; i <= n; i++) { const t = P[min(n, i + 1)].clone().sub(P[max(0, i - 1)]).normalize(), e = .004, q = P[i], g = V3(torsoSD([q.x + e, q.y, q.z]) - torsoSD([q.x - e, q.y, q.z]), torsoSD([q.x, q.y + e, q.z]) - torsoSD([q.x, q.y - e, q.z]), torsoSD([q.x, q.y, q.z + e]) - torsoSD([q.x, q.y, q.z - e])).normalize(), s = t.cross(g).normalize(); for (let j = 0; j < 5; j++) { const r = q.clone().addScaledVector(s, (j / 4 - .5) * w); if (q.z < .20) drop(r); pos.push(r.x, r.y, r.z); uv.push(j / 4, i / n); if (i < n && j < 4) { const a = i * 5 + j; idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); } } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    for (const s of [-1, 1]) { K.add('belt', lay([[DX + s * .035, .60, .0], [DX + s * .055, .74, -.01], [DX + s * .085, .90, .0], [DX + s * .092, 1.015, .07], [DX + s * .088, 1.005, .16], [DX + s * .078, .985, .28], [DX + s * .07, .95, .70]], .070)); K.add('belt', lay([[DX + s * .20, .50, .16], [DX + s * .13, .56, .03], [DX + s * .035, .60, .0]], .05)); }
    K.add('alu', cyl(.030, .030, .012, 22), M(DX, .60, -.012, PI / 2 - .2));
    // head restraint collar and its tethers
    K.add('black', tube([[DX - .115, .985, -.02], [DX - .12, 1.025, .07], [DX - .07, 1.055, .135], [DX, 1.065, .15], [DX + .07, 1.055, .135], [DX + .12, 1.025, .07], [DX + .115, .985, -.02]], .017, 60, 10));
    const g = K.done(mats, { cast: true }); g.children.forEach(m => { if (m.name === 'belt') { m.material.side = THREE.DoubleSide; } }); return g;
  }

  // helmet: open-face port cut from a full shell, separate clear visor on side pivots
  const HC = [0, .108, -.030];
  const helmetSD = p => {
    let d = ell(p, [0, .012, .012], [.1335, .148, .158]); d = su(d, ell(p, [0, -.070, -.052], [.108, .070, .128]), .05); d = su(d, ell(p, [0, -.062, .030], [.124, .092, .128]), .04);
    d = su(d, cap(p, [0, -.112, -.10], [0, -.112, -.135], .034, .020), .05);
    d = ss(d, box(p, [0, .014, -.16], [.124, .052, .132], .036), .010);
    return ss(d, ell(p, [0, -.002, .008], [.116, .128, .134]), .006);
  };
  function head() {
    const K = new Kit(), o = M(...HC);
    const cut = p => max(helmetSD(p), -(p[1] + .134));
    K.add('helmet', solid(cut, [-.16, -.15, -.21], [.16, .18, .19], .0048));       // stays in helmet coordinates for the paint
    K.add('face', solid(p => su(ell(p, [0, 0, .01], [.100, .118, .112]), ell(p, [0, -.05, -.05], [.06, .06, .07]), .04), [-.12, -.13, -.13], [.12, .13, .14], .009));
    for (const s of [-1, 1]) {
      K.add('dkalu', cyl(.0165, .0165, .008, 26), M(s * .1465, .003, .002, 0, 0, PI / 2)); K.add('alu', cyl(.0075, .0075, .011, 6), M(s * .1480, .003, .002, 0, 0, PI / 2)); K.add('black', cyl(.011, .011, .018, 16), M(s * .138, .003, .002, 0, 0, PI / 2));
      K.add('dkalu', rbox(.030, .040, .008, .006), M(s * .1285, -.078, .040, 0, PI / 2, 0)); K.add('alu', cyl(.0075, .0075, .010, 16), M(s * .1335, -.078, .040, 0, 0, PI / 2));   // tether anchor
      K.add('black', tube([[s * .134, -.078, .040], [s * .134, -.112, .075], [s * .100, -.150, .115]], .0065, 20, 8));
      for (let i = 0; i < 2; i++) K.add('slit', new THREE.SphereGeometry(.0055, 10, 8), M(s * (.030 + i * .017), -.082, -.170 + i * .009, 0, 0, 0, [1, 1, .5]));
    }
    const g = K.done(mats, { cast: true });
    // visor: a curved shell, broad in front and drawn in to a pivot at each side
    const pos = [], nor = [], uv = [], idx = [], nx = 64, ny = 22, SX = .1475, SY = .166, SZ = .1880, c = [0, .010, .010];
    const P = (a, b) => { const az = (a - .5) * 2 * 1.74, f = abs(az) / 1.74, cap_ = sqrt(max(0, 1 - pow(max(0, (f - .82) / .18), 2))), lo = -.04 - (.085 + .24 * (1 - f * f)) * cap_, hi = -.04 + (.13 + .68 * pow(1 - pow(f, 1.9), .80)) * cap_, el = lerp(lo, hi, b); return [c[0] + sin(az) * cos(el) * SX, c[1] + sin(el) * SY, c[2] - cos(az) * cos(el) * SZ]; };
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const a = i / nx, b = j / ny, p = P(a, b); pos.push(...p); const n = V3((p[0] - c[0]) / SX ** 2, (p[1] - c[1]) / SY ** 2, (p[2] - c[2]) / SZ ** 2).normalize(); nor.push(n.x, n.y, n.z); uv.push(a, b); if (i < nx && j < ny) { const k = i * (ny + 1) + j; idx.push(k, k + ny + 1, k + 1, k + 1, k + ny + 1, k + ny + 2); } }
    const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); vg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); vg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); vg.setIndex(idx);
    const v = new THREE.Mesh(vg, null); v.frustumCulled = false; v.renderOrder = 5; v.name = 'visor'; g.add(v);
    const edge = []; for (let j = 0; j <= 60; j++) edge.push(P(j / 60, 1)); for (let j = 0; j <= 60; j++) edge.push(P(1 - j / 60, 0));
    const em = new THREE.Mesh(tube(edge, .0016, 260, 5, true), mats.black); em.frustumCulled = false; g.add(em); g.userData.visor = v; g.userData.edge = em;
    return { g, o };
  }

  // ---- arms: two bones solved to the wrists every frame, skinned as a sleeve
  class Sleeve {
    constructor(sd) {
      this.sd = sd; this.nl = 34; this.nr = 22; const n = (this.nl + 1) * (this.nr + 1), g = this.g = new THREE.BufferGeometry(), idx = [], uv = [];
      for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
      for (let i = 0; i <= this.nl; i++) for (let j = 0; j <= this.nr; j++) { uv.push(j / this.nr, i / this.nl); if (i < this.nl && j < this.nr) { const a = i * (this.nr + 1) + j; idx.push(a, a + 1, a + this.nr + 1, a + 1, a + this.nr + 2, a + this.nr + 1); } }
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); this.mesh = new THREE.Mesh(g, mats.cloth); this.mesh.frustumCulled = false; this.mesh.userData.cast = true; this.mesh.name = 'cloth';
      this.tag = null;
      if (sd > 0) { const p = new THREE.BufferGeometry(); this.tg = p; p.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 2 * 3), 3)); p.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9 * 2 * 3), 3)); const u = [], ix = []; for (let i = 0; i < 9; i++) { u.push(i / 8, 0, i / 8, 1); if (i < 8) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); } p.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); p.setIndex(ix); this.tag = new THREE.Mesh(p, mats.tag); this.tag.frustumCulled = false; mats.tag.side = THREE.DoubleSide; }
    }
    set(S, Wr, Wd) {   // shoulder, wrist, direction the hand points back along
      const L1 = .272, L2 = .262, end = Wr.clone().addScaledVector(Wd, .012), D = end.clone().sub(S); let d = min(D.length(), L1 + L2 - .004); D.normalize();
      const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = sqrt(max(1e-5, L1 * L1 - a * a)), pole = V3(this.sd * .62, -1, .10); pole.addScaledVector(D, -pole.dot(D)).normalize();
      const E = S.clone().addScaledVector(D, a).addScaledVector(pole, h), C = new THREE.CatmullRomCurve3([S.clone().add(V3(-this.sd * .05, .0, .012)), S, S.clone().lerp(E, .55), E.clone().addScaledVector(pole, -.012), E.clone().lerp(end, .5), end, end.clone().addScaledVector(Wd, -.03)], false, 'centripetal');
      const pos = this.g.attributes.position, nor = this.g.attributes.normal, q = V3(), T = V3(), X = V3(), Y = V3(), n = V3(), bendK = 1 - clamp(d / (L1 + L2)); let k = 0;
      X.copy(pole);
      for (let i = 0; i <= this.nl; i++) {
        const t = i / this.nl; C.getPoint(t, q); C.getTangent(t, T); Y.crossVectors(T, X).normalize(); X.crossVectors(Y, T).normalize();
        const el = exp(-(((t - .53) / .10) ** 2)), R0 = lerp(.076, .041, sstep(0, 1, t)) + .004 * el - .006 * sstep(.95, 1, t);
        for (let j = 0; j <= this.nr; j++) {
          const f = j / this.nr * TAU, ca = cos(f), sa = sin(f), inner = max(0, -ca);
          const r = R0 + .0038 * sin(t * 62 + sin(f * 2 + t * 9) * 1.4) * (.3 + el * 1.5 * (.4 + inner)) * (1 + bendK) + .0024 * sin(t * 23 + f * 3 + this.sd);
          n.copy(X).multiplyScalar(ca).addScaledVector(Y, sa); pos.setXYZ(k, q.x + n.x * r, q.y + n.y * r, q.z + n.z * r); k++;
        }
      }
      pos.needsUpdate = true; this.g.computeVertexNormals();
      for (let i = 0; i <= this.nl; i++) { const a0 = i * (this.nr + 1), b0 = a0 + this.nr; nor.setXYZ(b0, nor.getX(a0), nor.getY(a0), nor.getZ(a0)); }
      if (this.tag) { const p = this.tg.attributes.position, m = this.tg.attributes.normal; for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) { const li = 8 + round(i * .75), rj = 14 + j * 3, s = li * (this.nr + 1) + rj, o = .0025; p.setXYZ(i * 2 + j, pos.getX(s) + nor.getX(s) * o, pos.getY(s) + nor.getY(s) * o, pos.getZ(s) + nor.getZ(s) * o); m.setXYZ(i * 2 + j, nor.getX(s), nor.getY(s), nor.getZ(s)); } p.needsUpdate = m.needsUpdate = true; }
    }
  }

  // ---- wiper: one long arm, pivot below the glass
  function wiper() {
    const K = new Kit(); K.add('wiper', rbox(.012, .30, .006, .002), M(0, .15, .010)); K.add('wiper', cyl(.014, .014, .02, 16), M(0, 0, .006, PI / 2)); K.add('wiper', rbox(.007, .50, .010, .002), M(0, .285, -.002)); K.add('wiper', rbox(.016, .05, .012, .003), M(0, .29, .006));
    K.add('wiper', rbox(.005, .20, .005, .001), M(.012, .17, .012)); const g = K.done(mats, { shell: true }); return g;
  }

  const parts = {}, groups = [];
  function build() {
    const add = (n, g) => { parts[n] = g; g.matrixAutoUpdate = false; cabin.add(g); groups.push(g); return g; };
    add('shell', shell()); add('dash', dashboard()); add('cage', cage()); add('wheel', wheel()); add('column', column()); add('driver', driver());
    const h = head(); add('head', h.g); parts.visor = h.g.userData.visor; add('wiper', wiper());
    parts.armR = new Sleeve(1); parts.armL = new Sleeve(-1); const arms = new THREE.Group(); arms.add(parts.armR.mesh, parts.armL.mesh, parts.armR.tag); add('arms', arms);
    cabin.traverse(o => { o.matrixAutoUpdate = false; });
  }
  const WM = 1.38, wipAng = t => PI / 2 + 1.20 * sin(t * TAU / WM), m = new THREE.Matrix4(), q = V3(), w = V3(), H = M(...HC);
  const wrist = (a, my, out, dir) => { out.set(.163 + HAND.wrist[0], HAND.wrist[1] * my, HAND.wrist[2]).applyMatrix4(m.makeRotationZ(a)).applyMatrix4(parts.wheel.matrix); dir.set(.02, -.30 * my, .92).normalize().transformDirection(m).transformDirection(parts.wheel.matrix); };
  function pose(o, t, headYaw) {
    parts.wheel.matrix.makeRotationX(TILT).setPosition(WHEEL).multiply(m.makeRotationZ(o.steer));
    parts.head.matrix.makeRotationFromEuler(new THREE.Euler(o.headPitch, headYaw, o.headRoll, 'YXZ')).setPosition(NECK.x + o.headX, NECK.y + o.headY, NECK.z).multiply(H);
    const s = V3(), d = V3(), up = o.headY * .5; wrist(HAND.R, 1, s, d); parts.armR.set(SH.R.clone().add(V3(0, up, 0)), s, d); wrist(HAND.L, -1, s, d); parts.armL.set(SH.L.clone().add(V3(0, up, 0)), s, d);
    const a = wipAng(t), p = Glass.at(Glass.pivot[0], Glass.pivot[1], -.012); parts.wiper.matrix.makeBasis(V3(1, 0, 0), Glass.up, Glass.nrm).setPosition(p).multiply(m.makeRotationZ(a - PI / 2));
    drawDash(o.gear, o.rpm, t); cabin.updateMatrixWorld(true);
  }
  
  // ---- chassis, seen only in the breakdown: space frame, wheels, coil-over suspension, driveline
  const FZ = -1.22, RZ = 1.20, TR = .70, WR = .315;
  function chassis() {
    const K = new Kit(), t = (r, ...p) => K.add('steel', pipe(p, r, .05));
    for (const s of [-1, 1]) {
      t(.021, [s * .60, .30, -.60], [s * .655, .34, -.58], [s * .655, .34, .72], [s * .50, .32, 1.02]); t(.021, [s * .655, .34, -.60], [s * .43, .32, -1.02], [s * .38, .33, -1.60]);
      t(.019, [s * .655, .93, -.585], [s * .52, .80, -1.10], [s * .40, .58, -1.62], [s * .38, .33, -1.60]); t(.016, [s * .43, .32, -1.02], [s * .52, .80, -1.10]); t(.016, [s * .655, .36, -.60], [s * .52, .79, -1.08]);
      t(.019, [s * .565, 1.42, .72], [s * .47, .90, 1.20], [s * .46, .40, 1.62], [s * .46, .32, .98]); t(.016, [s * .64, .92, .72], [s * .47, .88, 1.20]); t(.016, [s * .655, .36, .72], [s * .47, .88, 1.19]);
      for (const [z, m] of [[FZ, 'amber'], [RZ, 'teal']]) {
        t(.017, [s * .34, .27, z - .17], [s * .62, .235, z], [s * .34, .27, z + .17]); t(.012, [s * .36, .34, z + .10], [s * .61, .33, z + .06]);
        K.add('dkalu', cyl(.066, .066, .022, 28), M(s * .50, .895, z)); K.add('dkalu', cyl(.072, .058, .018, 28), M(s * .50, .915, z)); K.add('alu', cyl(.016, .016, .05, 12), M(s * .50, .94, z)); K.add('rim', rbox(.055, .17, .07, .01), M(s * .615, .30, z));
      }
      K.add('alu', cyl(.010, .010, .28, 10), M(s * .48, .315, FZ, 0, 0, PI / 2)); K.add('black', cyl(.026, .040, .07, 16), M(s * .42, .315, RZ, 0, 0, PI / 2));
    }
    for (const [y, z] of [[.33, -1.60], [.58, -1.62], [.80, -1.10], [.32, -1.02], [.32, .98], [.88, 1.20], [.40, 1.62]]) { const w = { '-1.6': .38, '-1.62': .40, '-1.1': .52, '-1.02': .43, '0.98': .46, '1.2': .47, '1.62': .46 }[z]; t(.017, [-w, y, z], [w, y, z]); }
    t(.014, [-.38, .33, -1.60], [.43, .32, -1.02]); t(.014, [.46, .32, .98], [-.46, .40, 1.62]);
    // engine block, tunnel, axle, tank: plain masses
    K.add('skin', rbox(.44, .30, .52, .03), M(.04, .53, -1.12)); K.add('dkalu', rbox(.36, .07, .46, .02), M(.04, .71, -1.12)); for (let i = 0; i < 4; i++) K.add('alu', cyl(.024, .024, .12, 14), M(-.18, .66, -1.28 + i * .11, 0, 0, 1.2));
    K.add('skin', rbox(.24, .20, .56, .05), M(.05, .46, -.58)); K.add('steel', cyl(.030, .030, 1.30, 16), M(.03, .40, .45, PI / 2)); K.add('dkalu', new THREE.SphereGeometry(.12, 24, 16), M(.02, .33, RZ, 0, 0, 0, [1, 1, 1.15])); K.add('steel', cyl(.028, .028, 1.10, 14), M(0, .315, RZ, 0, 0, PI / 2));
    K.add('skin', rbox(.62, .24, .34, .04), M(0, .56, 1.0)); K.add('skin', rbox(.56, .34, .05, .01), M(0, .47, -1.56));
    K.add('steel', cyl(.013, .013, .52, 12), M(-.31, .72, -.72, 1.05)); K.add('alu', cyl(.020, .020, .62, 12), M(0, .38, -1.04, 0, 0, PI / 2));
    return K.done(mats, { studio: true });
  }
  function mountedCamera() {   // onboard camera and its clamp on the rear hoop
    const K = new Kit();
    K.add('black', rbox(.060, .046, .070, .006), M(camBase.x, camBase.y, camBase.z + .055, camBase.pitch, camBase.yaw)); K.add('dkalu', cyl(.015, .017, .02, 20), M(camBase.x, camBase.y, camBase.z + .014, PI / 2)); K.add('amber', pipe([[camBase.x, camBase.y + .02, camBase.z + .06], [camBase.x, 1.33, .56], [camBase.x, 1.42, .72]], .007, .05)); K.add('amber', new THREE.TorusGeometry(.024, .006, 8, 24), M(camBase.x, 1.425, .72, 0, PI / 2));
    return K.done(mats, { studio: true });
  }
  function roadWheel() {
    const K = new Kit(), lathe = p => { const g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 72); g.rotateZ(PI / 2); return g; };
    K.add('rubber', lathe([[.205, -.088], [.235, -.103], [.275, -.108], [.302, -.098], [.312, -.082], [.3145, -.045], [.309, -.043], [.309, -.036], [.315, -.034], [.315, -.004], [.309, -.002], [.309, .004], [.315, .006], [.315, .036], [.309, .038], [.309, .045], [.3145, .047], [.312, .082], [.302, .098], [.275, .108], [.235, .103], [.205, .088]]));
    for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; for (const s of [-1, 1]) K.add('rubber', new THREE.BoxGeometry(.040, .010, .017), new THREE.Matrix4().makeRotationX(a).multiply(M(s * .068, .3135, 0, 0, s * .3))); }
    K.add('rim', lathe([[.210, -.090], [.214, -.084], [.196, -.074], [.180, -.04], [.180, .05], [.198, .078], [.214, .086], [.210, .092], [.196, .086]]));
    for (let i = 0; i < 8; i++) K.add('rim', rbox(.022, .135, .032, .006), new THREE.Matrix4().makeRotationX(i / 8 * TAU).multiply(M(.050, .118, 0, 0, 0, -.12)));
    K.add('rim', cyl(.050, .058, .03, 28), M(.052, 0, 0, 0, 0, PI / 2)); K.add('dkalu', cyl(.022, .022, .03, 8), M(.070, 0, 0, 0, 0, PI / 2)); for (let i = 0; i < 5; i++) K.add('alu', cyl(.0055, .0055, .012, 6), new THREE.Matrix4().makeRotationX(i / 5 * TAU).multiply(M(.070, .036, 0, 0, 0, PI / 2)));
    K.add('dkalu', cyl(.142, .142, .010, 48), M(-.005, 0, 0, 0, 0, PI / 2));
    return K.done(mats, { studio: true });
  }
  function spring(mat) { const p = [], n = 5.6; for (let i = 0; i <= 150; i++) { const a = i / 150 * n * TAU; p.push([cos(a) * .050, i / 150 * .37, sin(a) * .050]); } const K = new Kit(); K.add(mat, tube(p, .0085, 300, 9)); return K.done(mats, { studio: true }); }
  const damper = () => new Kit().add('alu', cyl(.013, .013, .40, 12), M(0, .16, 0)).add('steel', cyl(.024, .024, .30, 16), M(0, -.10, 0)).add('dkalu', cyl(.058, .058, .010, 24), M(0, -.004, 0)).done(mats, { studio: true });
  const floorMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uFade: { value: 1 }, uSp: { value: 0 } }, vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; uniform float uFade,uSp; float b(vec2 q,vec2 c,vec2 s){ vec2 d=(q-c)/s; return exp(-dot(d,d)); }
      void main(){ vec2 q=p.xz; float s=0.; for(int i=0;i<4;i++){ vec2 c=vec2(i<2?-.70:.70,(i==0||i==2)?-1.22:1.20); s=max(s,b(q,c,vec2(.17,.26))); } s=max(s,.62*b(q,vec2(0.,0.),vec2(.8,1.7)));
      float r=length(q*vec2(1.,.8)); vec3 c=mix(vec3(.050,.088,.108),vec3(.012,.020,.027),smoothstep(.3,4.6,r)); float l=smoothstep(.985,1.,cos(6.2832*(q.y+uSp)/1.6))*smoothstep(.06,.02,abs(abs(q.x)-1.05)); c+=vec3(.16,.14,.08)*l*smoothstep(4.5,1.,r);
      c*=1.-.86*s; float a=smoothstep(5.2,2.6,r)*uFade; gl_FragColor=vec4(pow(c*.25,vec3(1./3.)),a); }`
  });
  function buildStudio() {
    const add = (n, g) => { parts[n] = g; g.matrixAutoUpdate = false; cabin.add(g); return g; }; add('chassis', chassis()); add('camBody', mountedCamera());
    const w = roadWheel(); parts.corners = [[-1, FZ, 'amber'], [1, FZ, 'amber'], [-1, RZ, 'teal'], [1, RZ, 'teal']].map(([s, z, m], i) => ({ s, z, wheel: add('w' + i, i ? w.clone() : w), spring: add('s' + i, spring(m)), damper: add('d' + i, damper()) }));
    const g = new THREE.PlaneGeometry(14, 14); g.rotateX(-PI / 2); const f = new THREE.Mesh(g, floorMat); f.frustumCulled = false; f.renderOrder = 2.5; f.userData.studio = true; add('floor', f);
    cabin.traverse(o => { o.matrixAutoUpdate = false; if (o.userData.studio) o.visible = false; });
  }
  function poseStudio(o, dist) {
    const r = new THREE.Matrix4(), ang = -dist / WR;
    parts.corners.forEach((c, i) => {
      const dy = clamp(o.susp[i] * 1.4, -.05, .05), y = WR + dy;
      c.wheel.matrix.makeTranslation(c.s * TR, y, c.z); if (i < 2) c.wheel.matrix.multiply(r.makeRotationY(o.steer * .30)); c.wheel.matrix.multiply(r.makeRotationX(ang)); if (c.s < 0) c.wheel.matrix.multiply(r.makeRotationY(PI));
      const base = .50 + dy, top = .885, bx = lerp(.565, .50, .5); c.spring.matrix.makeTranslation(c.s * .515, base, c.z).multiply(r.makeScale(1, (top - base) / .37, 1)); c.damper.matrix.makeTranslation(c.s * .515, base, c.z);
    });
    floorMat.uniforms.uSp.value = -dist; cabin.updateMatrixWorld(true);
  }
  function showStudio(on) { cabin.traverse(o => { if (o.userData.studio) o.visible = on; if (o.userData.shell) o.visible = !on; }); }
  return { buildStudio, poseStudio, showStudio, floorMat, cabin, parts, mats, build, pose, WM, DX, WHEEL, NECK, HC };
})();
