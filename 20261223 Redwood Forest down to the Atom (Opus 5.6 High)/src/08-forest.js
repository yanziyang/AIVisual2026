// The redwood grove, in metres, with the target atom at 0,0,0. The ground lies about 1.8 m below it.
const FOREST = (() => {
  const R = rng(2024), GROUND = -1.79;
  const trailX = z => z > 0 ? 3.1 * Math.exp(-z / 9) + .5 * Math.sin(z * .05) + z * .075 * smooth(20, 120, z) - z * .06 * (1 - smooth(10, 70, z)) : 3.1 + .12 * -z;
  const bump = (x, z) => .45 * Math.sin(x * .071 + 1.3) * Math.cos(z * .063) + .22 * Math.sin(x * .19 + z * .13) + .10 * Math.sin(x * .47 - z * .39 + 2);
  function height(x, z) {
    const near = smooth(2, 16, Math.hypot(x, z)), t = Math.abs(x - trailX(z)); let h = GROUND + bump(x, z) * near;
    h += 15 * smooth(-30, -260, z) + 7 * smooth(45, 190, Math.abs(x)) * smooth(150, 60, z) - 2.2 * smooth(108, 150, z);
    h += .5 * Math.exp(-(((Math.abs(x + .38) - 2.1) / .9) ** 2)) * smooth(1.5, -1, z) * smooth(-26, -20, z);   // litter banked against the log
    return h - .16 * Math.exp(-((t / 1.1) ** 2)) * smooth(130, 100, z);
  }
  // --- pictures: foliage spray, fern frond, bark
  const canv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); f(g, w, h); const d = g.getImageData(0, 0, w, h).data; // spread colour into the empty parts, so distant leaves keep their colour
    let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; } r /= n; gg /= n; b /= n; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 200) { const a = d[i + 3] / 200; d[i] = mix(r, d[i], a); d[i + 1] = mix(gg, d[i + 1], a); d[i + 2] = mix(b, d[i + 2], a); } return texture(w, h, gl.SRGB8_ALPHA8, { data: new Uint8Array(d.buffer), mips: true, af: 4 }); };
  const tLeaf = canv(1024, 512, (g, w, h) => {
    const r = rng(5), twig = (x, y, a, len, lw, depth) => {
      const n = Math.max(6, len / 7 | 0), bend = r.range(-.25, .25); g.lineCap = 'round'; let px = x, py = y; const pts = []; for (let i = 0; i <= n; i++) { const t = i / n, q = a + bend * t; px = x + Math.cos(q) * len * t; py = y + Math.sin(q) * len * t; pts.push([px, py, q]); }
      g.strokeStyle = depth ? '#4b3a20' : '#3f2c1b'; g.lineWidth = lw; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
      for (let i = 1; i < pts.length; i++) { const t = i / n, [X, Y, q] = pts[i], l = (depth ? 17 : 13) * Math.sin(Math.PI * Math.min(1, .18 + t * .8)) * r.range(.75, 1.15); for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const v = r(), aa = q + s * r.range(.85, 1.25); g.strokeStyle = v < .05 ? '#7d5a2c' : `hsl(${r.range(78, 112)},${r.range(38, 58)}%,${r.range(19, 40)}%)`; g.lineWidth = r.range(2.2, 3.4); g.beginPath(); const X1 = X + r.range(-3, 3), Y1 = Y + r.range(-2, 2); g.moveTo(X1, Y1); g.lineTo(X1 + Math.cos(aa) * l, Y1 + Math.sin(aa) * l); g.stroke(); } }
      return pts;
    };
    const main = twig(6, h / 2, 0, w * .93, 7, 0);
    for (let i = 3; i < main.length - 2; i += 4) { const t = i / main.length, [x, y] = main[i], s = (i - 3) / 4 & 1 ? 1 : -1, len = h * .47 * Math.sin(Math.PI * Math.min(1, .22 + t * .74)) * r.range(.5, 1.18) / .82, a = s * r.range(.75, 1.05), p = twig(x, y, a, len, 4, 1); for (let k = 5; k < p.length - 3; k += r.range(3, 6) | 0) twig(p[k][0], p[k][1], p[k][2] + (k & 1 ? 1 : -1) * r.range(.5, .9), len * .34 * r.range(.6, 1.2), 2.5, 2); }
  });
  const tFern = canv(1024, 256, (g, w, h) => {
    const r = rng(6); g.lineCap = 'round'; g.strokeStyle = '#5d5a26'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w * .98, h / 2); g.stroke();
    for (let i = 0; i < 64; i++) { const t = i / 63, x = 40 + t * (w - 60), l = h * .47 * Math.min(1, .45 + t * 2.6) * Math.pow(1 - t, .62) + 3; for (const s of [-1, 1]) { const len = l * r.range(.9, 1.06), wd = 6.2 - 2.6 * t, tip = r.range(5, 12); g.fillStyle = `hsl(${r.range(84, 108)},${r.range(38, 55)}%,${r.range(20, 33)}%)`; g.beginPath(); g.moveTo(x - wd, h / 2); g.quadraticCurveTo(x - wd + 2, h / 2 + s * len * .6, x + tip, h / 2 + s * len); g.quadraticCurveTo(x + wd + 3, h / 2 + s * len * .5, x + wd, h / 2); g.fill(); } }
  });
  const tBark = (() => { const w = 512, h = 1024, H = new Float32Array(w * h), r = rng(12), wave = Array.from({ length: 9 }, () => [Math.round(r.range(1, 4)), Math.round(r.range(1, 5)), r() * TAU, r.range(.4, 1)]), bands = [[9, 1], [21, .62], [46, .34]];
    const D = (new Float32Array(128 * 128)).map(() => r()), vn = (x, y, px, py) => { const X = Math.floor(x), Y = Math.floor(y), u = smooth(0, 1, x - X), v = smooth(0, 1, y - Y), q = (i, j) => D[((Y + j) % py + py) % py * 128 + ((X + i) % px + px) % px]; return mix(mix(q(0, 0), q(1, 0), u), mix(q(0, 1), q(1, 1), u), v); };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x / w, Y = y / h; let k = 0; for (const [a, b, p, m] of wave) k += m * Math.sin(TAU * (a * X + b * Y) + p); k *= .007; let v = 0; for (const [n, m] of bands) { const f = X * n + k * n + (vn(X * n, Y * 7, n, 7) - .5) * .62, t = Math.abs((f % 1 + 1) % 1 * 2 - 1); v += m * (1 - Math.pow(t, 2.6)); } v += .35 * vn(X * 64, Y * 22, 64, 22) + .16 * vn(X * 128, Y * 70, 128, 70); H[y * w + x] = v / 2.45; }
    const o = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, dx = H[y * w + (x + 1) % w] - H[y * w + (x + w - 1) % w], dy = H[(y + 1) % h * w + x] - H[(y + h - 1) % h * w + x], l = Math.hypot(dx * 3.4, dy * 3.4, .5); o[i * 4] = 127.5 - 127 * dx * 3.4 / l; o[i * 4 + 1] = 127.5 - 127 * dy * 3.4 / l; o[i * 4 + 2] = 255 * clamp(H[i]); o[i * 4 + 3] = 255 * vn(x / w * 12, y / h * 24, 12, 24); }
    return texture(w, h, gl.RGBA8, { data: o, mips: true, wrap: gl.REPEAT, af: 8 }); })();
  // --- where the trees stand: never on the trail, on the camera's way or in the sunbeam that reaches the log
  const way = []; for (let L = 2.48; L > -.2; L -= .02) { const c = cameraAt(L); way.push([c.dir[0] * c.d, c.dir[1] * c.d, c.dir[2] * c.d]); }
  const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
  const sun = sunAt(0), trees = [];
  function free(x, z, r, crown, H) {
    if (Math.abs(x + .38) < r + 3 && z < 2 && z > -27) return false; if (z < 125 && z > -5 && Math.abs(x - trailX(z)) < r + 1.6) return false;
    for (const p of way) { if (Math.hypot(x - p[0], z - p[2]) < r + (p[2] < 30 ? 2.6 : 4.2)) return false; if (segD(x, z, [p[0], p[2]], [0, 0]) < r + (H < 30 ? 2.6 : 1.5)) return false; }
    for (let t = 4; t < 150; t += 2) if (Math.hypot(x - sun[0] * t, z - sun[2] * t) < (sun[1] * t > H * .36 ? crown * .55 : r + 1.4) && sun[1] * t < H) return false;
    return true;
  }
  const plant = (x, z, r, H, crown) => { if (!free(x, z, r, crown, H)) return; for (const t of trees) if (Math.hypot(t.x - x, t.z - z) < (t.r + r) * 1.35 + (H > 30 && t.H > 30 ? 1.7 : .6)) return; trees.push({ x, z, y: height(x, z) - .25, r, H, crown, rot: R() * TAU, seed: R(), v: R() * 3 | 0 }); };
  for (const [x, z, r, H] of [[-10, 96, 2.3, 92], [19, 104, 2.6, 97], [-7.4, 61, 1.9, 84], [12.5, 66, 2.2, 90], [-9.5, 33, 2.5, 95], [7.6, 30, 1.7, 80], [-7.2, 9, 1.6, 78], [9.8, 12, 2.4, 93], [7.4, -11, 1.5, 76], [-8.5, -13, 2.7, 98], [-20, 112, 2.0, 86], [31, 98, 2.1, 88]]) plant(x, z, r, H, 9.5);
  for (let i = 0; i < 14000 && trees.length < 520; i++) { const x = R.range(-1, 1), z = R.range(-210, 116 - 26 * Math.abs(x) + 9 * Math.sin(x * 9)), X = x * mix(170, 135, smooth(40, -200, z)); const r = .75 + 1.75 * Math.pow(R(), 1.5); plant(X, z, r, 46 + r * 19 + R.range(-6, 6), 6.4 + r * 1.7); }
  for (let i = 0; i < 900 && trees.length < 610; i++) { const x = R.range(-90, 90), z = R.range(-70, 126); plant(x, z, R.range(.1, .28), R.range(5, 19), R.range(1.7, 3)); }
  // --- tree geometry
  const TV = [], trunkMesh = (seg, rows) => { const p = [], ix = []; for (let j = 0; j <= rows; j++) { const t = Math.pow(j / rows, 2.3); for (let i = 0; i <= seg; i++) p.push(Math.cos(i / seg * TAU), Math.sin(i / seg * TAU), t, i / seg); } for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } return [new Float32Array(p), new Uint16Array(ix)]; };
  const instBuf = n => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, n * 32, gl.DYNAMIC_DRAW); return b; }, inst = b => [[4, 4, b, 1, 32, 0], [5, 4, b, 1, 32, 16]];
  const crownMesh = (seed, branches, wide, segs) => {   // unit tree: height 1, crown radius 1
    const r = rng(seed), v = [], ix = []; let az = r() * TAU;
    for (let i = 0; i < branches; i++) {
      const t = (i + r()) / branches, y = .30 + .695 * Math.pow(t, .92), top = (1 - y) / .7, prof = Math.min(1, Math.pow(top, .80) * 1.25) * mix(.5, 1, smooth(.30, .46, y)); az += 2.399 + r.range(-.5, .5); const len = Math.max(.10, prof * r.range(.5, 1.15)), droop = mix(-.16, .30, 1 - top) + r.range(-.1, .1), w = Math.max(.085, len * wide * r.range(.8, 1.2)), ca = Math.cos(az), sa = Math.sin(az), HY = 8.2 / 80;
      for (const roll of [r.range(-.35, .35), r.range(1.0, 1.7)]) { const b0 = v.length / 10; for (let s = 0; s <= segs; s++) { const q = s / segs, out = .02 + len * q, up = (len * (droop * q - .34 * q * q + .16 * q * q * q)) * HY; for (const e of [-1, 1]) { const side = e * w * .5 * Math.cos(roll), lift = e * w * .5 * Math.sin(roll) * HY; let nx = ca * .8, nz = sa * .8, ny = .75; const l = Math.hypot(nx, ny, nz); v.push(ca * out - sa * side, y + up + lift, sa * out + ca * side, q, e * .5 + .5, nx / l, ny / l, nz / l, mix(.30, 1, Math.pow(q, .7)) * mix(.62, 1, smooth(.3, .75, y)), r()); } } for (let s = 0; s < segs; s++) { const a = b0 + s * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
    } return [new Float32Array(v), new Uint16Array(ix)];
  };
  const crownVAO = ([v, ix], b) => { const vb = buffer(v); return mesh([[0, 3, vb, 0, 40, 0], [1, 2, vb, 0, 40, 12], [2, 3, vb, 0, 40, 20], [3, 2, vb, 0, 40, 32], ...inst(b)], ix); };
  const group = (max, make) => { const b = instBuf(max); return { b, data: new Float32Array(max * 8), n: 0, m: make(b) }; }, near = [0, 1, 2].map(v => group(640, b => crownVAO(crownMesh(50 + v, 230, .46, 2), b))), far = [0, 1, 2].map(v => group(640, b => crownVAO(crownMesh(50 + v, 230, .46, 1), b)));
  const tm = trunkMesh(36, 18), tf = trunkMesh(12, 6), trunkN = group(640, b => mesh([[0, 4, tm[0]], ...inst(b)], tm[1])), trunkF = group(640, b => mesh([[0, 4, tf[0]], ...inst(b)], tf[1]));
  // --- ferns
  const ferns = []; { const add = (x, z, s, y) => ferns.push({ x, z, y: y ?? height(x, z) - .04, s, rot: R() * TAU, seed: R() });
    for (let i = 0; i < 16000 && ferns.length < 4300; i++) { const q = Math.pow(R(), .82) * 118, a = R() * TAU, x = Math.cos(a) * q * .62, z = Math.sin(a) * q + 12; if (z > 122 || Math.abs(x - trailX(z)) < 1.35 + R() * .8 || Math.abs(x + .38) < 2.0 && z < 1 && z > -26) continue; if (bump(x * 2.3, z * 2.1) + R.range(-.35, .5) < -.14) continue; let ok = Math.hypot(x, z) > 2.6; for (const p of way) if (p[2] < 9 && Math.hypot(x - p[0], z - p[2]) < 1.5 || p[2] < 40 && segD(x, z, [p[0], p[2]], [0, 0]) < 1.0) { ok = false; break; } if (!ok) continue; for (const t of trees) if (Math.abs(t.x - x) < 5 && Math.hypot(t.x - x, t.z - z) < t.r * 1.35) { ok = false; break; } if (ok) add(x, z, R.range(.6, 1.35)); }
    for (const [x, z, s] of [[-2.5, .7, .9], [-3.1, 1.7, 1.1], [2.0, .45, .7], [-2.35, -.6, 1.0], [2.5, -1.4, .95], [2.3, -3.4, 1.1], [-2.7, -2.6, 1.2], [-4.2, .4, 1.2], [-3.9, 3.0, 1.0]]) add(x, z, s); for (let i = 0; i < 26; i++) { const z = R.range(-22, -.8); add(-.38 + R.range(-.7, .7), z, R.range(.25, .5), 1.02 + R.range(-.03, .03)); }
  }
  const fernGeo = seg => { const r = rng(3), v = [], ix = [], N = 13; for (let i = 0; i < N; i++) { const az = i * 2.399 + r.range(-.3, .3), up = r.range(.35, 1.15), len = r.range(.75, 1.08), w = .125, ca = Math.cos(az), sa = Math.sin(az), b = v.length / 10; for (let s = 0; s <= seg; s++) { const q = s / seg, ang = up * (1 - q * 1.35) + .1, x = len * (q * Math.cos(up * .7) + .05), y = len * (Math.sin(up) * q - .62 * q * q * (.6 + up * .5)); for (const e of [-1, 1]) { const o = e * w * len; v.push(ca * x - sa * o, y + .03 - Math.abs(e) * .012, sa * x + ca * o, q, e * .5 + .5, -ca * Math.sin(ang) * .6, .9, -sa * Math.sin(ang) * .6, mix(.35, 1, q), r()); } } for (let s = 0; s < seg; s++) { const a = b + s * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } } return [new Float32Array(v), new Uint16Array(ix)]; };
  const fernN = group(ferns.length, b => crownVAO(fernGeo(5), b)), fernF = group(ferns.length, b => crownVAO(fernGeo(2), b));
  // --- ground: a grid that is finer near the log
  const ground = (() => { const n = 170, v = [], ix = [], g = t => 300 * Math.sinh(t * 3.6) / Math.sinh(3.6); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = g(i / n * 2 - 1), z = g(j / n * 2 - 1) + 6, e = .25; const h = height(x, z), hx = height(x + e, z) - h, hz = height(x, z + e) - h, l = Math.hypot(hx / e, 1, hz / e); v.push(x, h, z, -hx / e / l, 1 / l, -hz / e / l, Math.abs(x - trailX(z))); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const vb = buffer(new Float32Array(v)); return mesh([[0, 3, vb, 0, 28, 0], [1, 3, vb, 0, 28, 12], [2, 1, vb, 0, 28, 24]], new Uint16Array(ix)); })();
  // --- the fallen trunk
  const log = (() => { const n = 200, m = 70, v = [], ix = [], P = WOOD.pith; const rad = (a, z) => (WOOD.R + barkAt(a)) / 1000 / (1 + wobble(a)) * (1 - .0045 * -z) + .02 * Math.sin(a * 31 + z * .7) * smooth(0, -.4, z) + .035 * Math.sin(a * 9 + Math.sin(z * .5) * 2) * smooth(0, -.6, z) - .004; for (let j = 0; j <= m; j++) { const z = -24 * Math.pow(j / m, 1.9); for (let i = 0; i <= n; i++) { const a = i / n * TAU, r = rad(a, z), e = .02, d = (rad(a + e, z) - r) / e, c = Math.cos(a), s = Math.sin(a); let nx = c * r + s * d, ny = s * r - c * d; const l = Math.hypot(nx, ny); v.push(P[0] + c * r, P[1] + s * r - .0 * z, z, nx / l, ny / l, 0, a / TAU); } } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } const vb = buffer(new Float32Array(v)); return mesh([[0, 3, vb, 0, 28, 0], [1, 3, vb, 0, 28, 12], [2, 1, vb, 0, 28, 24]], new Uint16Array(ix)); })();
  // --- shaders
  const S1 = 4096, S2 = 2048, d1 = texture(S1, S1, gl.DEPTH_COMPONENT32F, { compare: true }), d2 = texture(S2, S2, gl.DEPTH_COMPONENT32F, { compare: true }), sr = V.norm(V.cross([0, 1, 0], sun)), su = V.cross(sun, sr);
  const shM = (half, c, depth) => mat.mul(mat.ortho(half, half, 1, depth * 2), mat.view(sr, su, sun, V.add(c, V.mul(sun, depth)))), M1 = shM(135, [0, 22, 8], 210), M2 = shM(8, [0, 0, -1.5], 210);
  const LIT = GLSL + `uniform sampler2DShadow tShadow,tShadow2;uniform mat4 uSh,uSh2;uniform vec3 uEye;
float shade(vec3 p,float r){vec4 a=uSh2*vec4(p,1.);vec3 c=a.xyz*.5+.5;float t=6.2832*ign(gl_FragCoord.xy);vec2 o=vec2(cos(t),sin(t));
  if(all(greaterThan(c.xy,vec2(.02)))&&all(lessThan(c.xy,vec2(.98)))){float s=0.;for(int i=0;i<4;i++){s+=texture(tShadow2,vec3(c.xy+o*(.5+.5*float(i))*.0011,c.z-.0012));o=vec2(-o.y,o.x);}return s*.25;}
  a=uSh*vec4(p,1.);c=a.xyz*.5+.5;if(any(lessThan(c.xy,vec2(.002)))||any(greaterThan(c.xy,vec2(.998))))return 1.;return .5*(texture(tShadow,vec3(c.xy+o*r*.0005,c.z-.0018))+texture(tShadow,vec3(c.xy-o.yx*r*.0009,c.z-.0018)));}
vec3 skyLight(vec3 n){return mix(vec3(.17,.16,.09),vec3(.47,.58,.52),n.y*.5+.5)+vec3(.10,.09,.06)*sat(n.z);}
vec3 lit(vec3 alb,vec3 n,float sh,float ao){return alb*(SUNC*sat(dot(n,uSun))*sh+skyLight(n)*ao*1.15);}`;
  const beam = `if(uShadowPass>.5){float t=dot(vP,uSun);vec3 q=vP-uSun*t;if(t>1.&&length(q)<1.75+1.6*nz(q.xy*.21+.2).r)discard;}`;
  const treeVS = `layout(location=0) in vec4 p;layout(location=4) in vec4 i0;layout(location=5) in vec4 i1;uniform mat4 uVP;uniform vec3 uEye;uniform float uInv;out vec3 vP,vN;out vec2 vUV;out float vH,vSd;
void main(){float H=i1.x,r=i0.w,h=p.z*H,fl=exp(-h/(r*1.5)),taper=pow(max(1.-p.z,0.),.82)*(1.-.18*smoothstep(0.,.2,p.z));float a=p.w*6.2832+i1.z;vec2 d=vec2(cos(a),sin(a));
  float flute=1.+(.12*cos(a*5.+i1.w*40.)+.07*cos(a*9.+i1.w*17.))*(.25+fl)*smoothstep(40.,0.,h);float R=r*(taper+.62*fl*step(.35,r))*flute;vP=vec3(i0.x+d.x*R,i0.y+h,i0.z+d.y*R);float sl=r*(.82/H+.62*fl/(r*1.5));
  float df=-(.6*sin(a*5.+i1.w*40.)+.63*sin(a*9.+i1.w*17.))*(.25+fl)*smoothstep(40.,0.,h);vN=normalize(vec3(d.x,sl,d.y)-.8*df*vec3(-d.y,0.,d.x));vUV=vec2(p.w*max(1.,floor(r*3.2+.5)),h/4.4+i1.w);vH=h;vSd=i1.w;gl_Position=uVP*vec4((vP-uEye*uShift())*uInv,1.);}`.replace('uEye*uShift()', 'vec3(0.)');
  const barkFS = LIT + `in vec3 vP,vN;in vec2 vUV;in float vH,vSd;layout(location=0) out vec4 o;uniform sampler2D tBark;
void main(){vec4 b=texture(tBark,vUV),m=nz(vP.xz*.05+vP.y*.021);vec3 n0=normalize(vN),t=normalize(vec3(-n0.z,0.,n0.x)),n=normalize(n0*.8+t*(b.r*2.-1.)*1.25+vec3(0.,1.,0.)*(b.g*2.-1.)*.9);
  float h=b.b;vec3 A=mix(vec3(.055,.026,.016),mix(vec3(.30,.155,.095),vec3(.27,.205,.165),smoothstep(.3,.7,m.g+vSd*.3-.15)),smoothstep(.15,.85,h));A*=.75+.5*b.a;
  float burn=smoothstep(.62,.8,nz(vec2(vSd*7.+vUV.x*.05,vH*.012)).r)*smoothstep(14.,3.,vH);A=mix(A,vec3(.02,.018,.017),burn*.8);
  float ms=smoothstep(.45,.75,m.r+.25*smoothstep(5.,0.,vH)-.12)*smoothstep(9.,1.,vH)*(.4+.6*sat(-dot(n0,uSun)+.4));A=mix(A,vec3(.075,.115,.028)*(.6+.7*b.a),ms*.85);
  float d=length(vP-uEye);o=vec4(lit(A,n,shade(vP+n0*.12,1.),(.35+.65*h)*mix(.55,1.,smoothstep(0.,2.5,vH))),1.);}`;
  const leafVS = `layout(location=0) in vec3 p;layout(location=1) in vec2 uv;layout(location=2) in vec3 n;layout(location=3) in vec2 s;layout(location=4) in vec4 i0;layout(location=5) in vec4 i1;uniform mat4 uVP;uniform float uInv,uFern,uWind;out vec3 vP,vN;out vec2 vUV,vS;out float vSd;
void main(){float c=cos(i1.z),q=sin(i1.z);vec3 l=uFern>.5?p*i1.x:vec3(p.x*i1.y,p.y*i1.x,p.z*i1.y);vP=i0.xyz+vec3(l.x*c-l.z*q,l.y,l.x*q+l.z*c);float w=uv.x*uWind;vP+=vec3(sin(w*0.+uWind*.9+i1.w*30.+s.y*20.),.5*sin(uWind*1.3+s.y*31.),cos(uWind*.8+s.y*13.))*.03*uv.x*(uFern>.5?.35:2.);
  vN=normalize(vec3(n.x*c-n.z*q,n.y,n.x*q+n.z*c));vUV=uv;vS=s;vSd=i1.w;gl_Position=uVP*vec4(vP*uInv,1.);}`;
  const leafFS = `in vec3 vP,vN;in vec2 vUV,vS;in float vSd;uniform sampler2D tLeaf;uniform float uFern,uShadowPass;`;
  const LEAF = LIT + leafFS + `layout(location=0) out vec4 o;void main(){vec4 t=texture(tLeaf,vUV);float a=(t.a-.42)/max(fwidth(t.a),.001)+.5;if(a<ign(gl_FragCoord.xy)*.8+.1)discard;
  vec3 A=t.rgb*(uFern>.5?vec3(1.05,1.25,.66):vec3(.50,.74,.50))*(.55+.75*vS.y)*mix(.85,1.15,vSd);A=mix(A,A.g*vec3(1.35,1.,.35),.28*step(.8,vSd)*uFern);vec3 v=normalize(uEye-vP),n=normalize(vN);if(uFern>.5&&!gl_FrontFacing)n=-n*vec3(1.,-1.,1.);
  float sh=shade(vP+uSun*.35,uFern>.5?1.:3.),nl=dot(n,uSun),back=pow(sat(-dot(v,uSun)),3.);float ao=vS.x;vec3 c=A*(SUNC*sh*(sat(nl*.6+.4)*.62*ao+ao*(.22+1.3*back)*vec3(1.05,1.15,.45))+skyLight(n)*ao*ao*1.25);o=vec4(c,1.);}`;
  const groundVS = `layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in float t;uniform mat4 uVP;uniform float uInv;out vec3 vP,vN;out float vT;void main(){vP=p;vN=n;vT=t;gl_Position=uVP*vec4(p*uInv,1.);}`;
  const groundFS = LIT + `in vec3 vP,vN;in float vT;layout(location=0) out vec4 o;void main(){vec4 a=nz(vP.xz*.013),b=nz(vP.xz*.09+.3),c=nz(vP.xz*.61),d=nz(vP.xz*2.7);float ds=length(vP-uEye),f=1.-smoothstep(12.,70.,ds);
  c=mix(c,vec4(.5),smoothstep(50.,190.,ds)*.85);vec3 A=mix(vec3(.105,.052,.028),vec3(.22,.115,.062),c.r)*(.6+.8*mix(.5,d.b,f));vec3 n=normalize(vN+vec3((c.r-.5)*1.1+(d.r-.5)*1.3*f,0.,(c.g-.5)*1.1+(d.g-.5)*1.3*f));
  float so=smoothstep(.46,.60,b.r*.6+a.g*.45+.05*(c.b-.5)-.02);vec3 G=mix(vec3(.035,.075,.018),vec3(.105,.175,.045),smoothstep(.35,.75,d.b*.7+c.g*.4));A=mix(A,G,so*.9);
  float tr=smoothstep(1.35,.65,vT+(c.r-.5)*.9)*smoothstep(124.,112.,vP.z);A=mix(A,mix(vec3(.17,.115,.075),vec3(.25,.18,.125),c.g)*(.75+.5*d.r),tr*.85);
  float me=smoothstep(108.,128.,vP.z+18.*(a.r-.5));A=mix(A,mix(vec3(.10,.125,.035),vec3(.23,.215,.085),b.g)*(.6+.8*c.b),me);
  float lg=smoothstep(2.6,1.2,abs(vP.x+.38))*smoothstep(.7,-.6,vP.z)*smoothstep(-26.,-23.,vP.z);o=vec4(lit(A,n,shade(vP+vec3(0.,.05,0.),1.5),(.55+.45*d.b)*(1.-.7*lg)),1.);}`;
  const logFS = LIT + `in vec3 vP,vN;in float vT;layout(location=0) out vec4 o;uniform sampler2D tBark;void main(){vec4 b=texture(tBark,vec2(vT*5.,vP.z*.24)),m=nz(vec2(vT*3.,vP.z*.11)),k=nz(vec2(vT*22.,vP.z*1.1));vec3 n0=normalize(vN),t=vec3(-n0.y,n0.x,0.),n=normalize(n0*.8+t*(b.r*2.-1.)*1.2+vec3(0.,0.,1.)*(b.g*2.-1.)*.9);
  vec3 A=mix(vec3(.05,.025,.016),vec3(.27,.165,.115),smoothstep(.15,.85,b.b))*(.75+.5*b.a);float ms=smoothstep(.15,.75,n0.y+.9*(m.r-.45)+.3*(k.r-.5));A=mix(A,mix(vec3(.05,.085,.018),vec3(.15,.21,.045),k.g)*(.7+.5*b.a),ms);n=normalize(mix(n,n0+vec3(k.r-.5,0.,k.g-.5),ms));
  o=vec4(lit(A,n,shade(vP+n0*.04,1.),(.4+.6*b.b)*smoothstep(-1.9,-.7,vP.y)*.9+.1),1.);}`;
  const DEPTH_LEAF = GLSL + leafFS + `void main(){if(texture(tLeaf,vUV).a<.4)discard;${beam}}`, DEPTH = `void main(){}`;
  const pBark = prog('bark', treeVS, barkFS), pLeaf = prog('leaves', leafVS, LEAF), pGround = prog('ground', groundVS, groundFS), pLog = prog('log', groundVS, logFS), sBark = prog('bark shadow', treeVS, DEPTH), sLeaf = prog('leaf shadow', leafVS, DEPTH_LEAF), sLog = prog('log shadow', groundVS, DEPTH);
  const pSky = prog('sky', VS_SCREEN.replace('vec4(p,0.,1.)', 'vec4(p,1.,1.)').replace('out vec2 uv;', 'out vec2 uv;out vec3 vR;uniform vec3 uRt,uUp,uFw;uniform vec2 uT;').replace('uv=p*.5+.5;', 'uv=p*.5+.5;vR=uFw+uRt*p.x*uT.x+uUp*p.y*uT.y;'), GLSL + `in vec2 uv;in vec3 vR;layout(location=0) out vec4 o;void main(){vec3 d=normalize(vR);float m=sat(dot(d,uSun)),cl=nz(d.xz/(max(d.y,.03)+.25)*.16+uTime*.0004).r;vec3 c=mix(vec3(.93,.90,.80),vec3(.30,.50,.74),smoothstep(-.02,.5,d.y));c=mix(c,vec3(1.05,1.0,.93),smoothstep(.42,.72,cl)*.6);c+=vec3(1.,.8,.5)*(.55*pow(m,6.)+.35*pow(m,40.));o=vec4(c*1.25,1.);}`);
  const stats = { trees: trees.length, ferns: ferns.length, drawn: 0, drawnFerns: 0 };
  const upload = g => { if (!g.n) return; gl.bindBuffer(gl.ARRAY_BUFFER, g.b); gl.bufferData(gl.ARRAY_BUFFER, g.data, gl.STREAM_DRAW, 0, g.n * 8); }, add = (g, t, w = t.r) => { g.data.set([t.x, t.y, t.z, w, t.H ?? t.s, t.crown ?? 0, t.rot, t.seed], g.n++ * 8); };
  function fill(list) { for (const g of [...near, ...far, trunkN, trunkF]) g.n = 0; for (const [t, lod, , crown] of list) { if (crown) add((lod ? far : near)[t.v], t); add(lod ? trunkF : trunkN, t); } for (const g of [...near, ...far, trunkN, trunkF]) upload(g); }
  const all = { tShadow: d1, uSh: M1, tShadow2: d2, uSh2: M2, tBark };
  return { stats, shadow1: { tShadow: d1, uSh: M1 }, shadow2: { tShadow2: d2, uSh2: M2 }, trees, height,
    bake() {
      fill(trees.map(t => [t, 0, 0, true])); fernN.n = 0; for (const f of ferns) if (Math.hypot(f.x, f.z) < 14) add(fernN, f); upload(fernN);
      for (const [d, M, close] of [[d1, M1, 0], [d2, M2, 1]]) { const t = target([], d); t.bind(); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
        const u = { uVP: M, uInv: 1, uNoise: noiseTex, uSun: sun, uFrame: 0, uWind: 1 }; sBark.use(u); trunkN.m.draw(trunkN.n); sLog.use(u); log.draw(); sLeaf.use({ ...u, uFern: 0, uShadowPass: 1, tLeaf }); for (const g of near) if (g.n) g.m.draw(g.n); if (close) { sLeaf.set({ uFern: 1, tLeaf: tFern }); fernN.m.draw(fernN.n); } gl.disable(gl.POLYGON_OFFSET_FILL); t.free(); }
    },
    draw(cam, U, sees) {
      const eye = V.mul(cam.dir, cam.d), k = 1 / cam.d, list = [], C = { ...U, ...all, uSun: sun, uInv: k, uEye: eye, uWind: U.uTime, uShadowPass: 0 };
      for (const t of trees) { const d = Math.hypot(t.x - eye[0], t.z - eye[2]); if (sees([t.x * k, (t.y + t.H / 2) * k, t.z * k], (t.H * .52 + 3) * k)) list.push([t, d > (t.H < 30 ? 45 : 75) ? 1 : 0, d, sees([t.x * k, (t.y + t.H * .64) * k, t.z * k], (t.H * .37 + 1) * k)]); }
      list.sort((a, b) => a[2] - b[2]); fill(list); stats.drawn = list.length;
      fernN.n = fernF.n = 0; const reach = 80; for (const f of ferns) { const d = Math.hypot(f.x - eye[0], f.y - eye[1], f.z - eye[2]); if (d < reach * f.s + 25 && sees([f.x * k, (f.y + .4) * k, f.z * k], 1.4 * f.s * k)) add(d < 13 ? fernN : fernF, f); } upload(fernN); upload(fernF); stats.drawnFerns = fernN.n + fernF.n;
      log && pLog.use(C); log.draw(); pBark.use(C); if (trunkN.n) trunkN.m.draw(trunkN.n); if (trunkF.n) trunkF.m.draw(trunkF.n);
      pLeaf.use({ ...C, uFern: 1, tLeaf: tFern }); if (fernN.n) fernN.m.draw(fernN.n); if (fernF.n) fernF.m.draw(fernF.n); pGround.use(C); ground.draw();
      pLeaf.use({ ...C, uFern: 0, tLeaf }); for (const g of [...near, ...far]) if (g.n) g.m.draw(g.n);
      gl.depthFunc(gl.LEQUAL); pSky.use({ ...C, uRt: cam.r, uUp: cam.u, uFw: cam.f, uT: [TAN * canvas.width / canvas.height, TAN] }); screenTri.draw(); gl.depthFunc(gl.LESS);
    } };
})();
