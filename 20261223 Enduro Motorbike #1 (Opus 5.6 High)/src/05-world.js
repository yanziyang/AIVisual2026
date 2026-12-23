// Everything that stands still: sky, mountains, moor, trail mesh, basalt columns, pines, stones, roots, grass and water. Sun shade is worked out once here.
const L_ = { all: 0, main: 1, bike: 2, head: 3, grass: 4, lite: 6, liteHead: 7 };
let World_roots = null;
const World = (() => {
  const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = false;
  const T = Trail, R = rng(2026), add = (m, layer = 0) => { m.layers.set(layer); m.matrixAutoUpdate = false; if (layer === L_.bike || layer === L_.head) m.renderOrder = -9;  scene.add(m); return m; };

  // ---- sky, painted once into a round picture with softer and softer copies for rough reflections
  const skyRT = new THREE.WebGLRenderTarget(2048, 1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  skyRT.texture.wrapS = THREE.RepeatWrapping;
  const skyBake = fsPass(/* glsl */`precision highp float; uniform sampler2D uNoise; uniform vec3 uSun; varying vec2 vUv;
    float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
    float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float fb(vec3 p,int o){float a=.5,v=0.;for(int i=0;i<8;i++){if(i>=o)break;v+=a*vn(p);p=p*2.03+vec3(3.1,1.7,2.3);a*=.5;}return v;}
    float dens(vec2 q,float cov,int o){ vec3 p=vec3(q,3.7); float w=fb(p*.7+9.,3); return smoothstep(1.-cov,1.-cov+.34,fb(p+vec3(w*1.1,w*.7,0.),o)); }
    void main(){
      float az=(vUv.x-.5)*6.2831853, th=vUv.y*3.14159265; vec3 d=vec3(sin(az)*sin(th),cos(th),cos(az)*sin(th)); float y=max(d.y,0.), sd=max(dot(d,uSun),0.), side=dot(normalize(d.xz+1e-5),normalize(uSun.xz))*.5+.5;
      vec3 zen=vec3(.105,.185,.40), mid=vec3(.33,.44,.62), hor=mix(vec3(.62,.52,.56),vec3(2.0,.86,.30),pow(side,3.2));
      vec3 c=mix(hor,mix(mid,vec3(1.0,.66,.42),pow(side,5.)*.6),smoothstep(0.,.20,y)); c=mix(c,zen,smoothstep(.10,.78,y)*(1.-.35*pow(side,4.)));
      c+=vec3(1.,.52,.20)*(pow(sd,7.)*.42+pow(sd,60.)*2.2+pow(sd,900.)*9.);
      if(d.y>.004){
        vec2 q=d.xz/(d.y+.10); vec2 s2=normalize(uSun.xz);
        float hi=dens(q*vec2(1.15,.75)*.62+4.,.50,6); c=mix(c,mix(vec3(.75,.62,.62),vec3(3.1,1.75,.92),pow(side,2.)),hi*.42*smoothstep(.02,.18,d.y));   // thin high cloud
        vec2 p=q*.62; float cov=.56+.10*(1.-side)+.05*sin(az*2.+.6), a=dens(p,cov,7); float b=dens(p+s2*.13,cov,5), b2=dens(p+s2*.34,cov,4);
        float lit=exp(-(b*1.5+b2*1.1)), rim=a*(1.-a)*4.; vec3 under=mix(vec3(.125,.14,.20),vec3(.30,.19,.18),pow(side,2.)), gold=mix(vec3(1.25,.80,.62),vec3(3.6,1.72,.72),pow(side,1.6));
        vec3 cl=mix(under,gold,lit*.85)+gold*rim*pow(sd,2.)*.8; cl=mix(cl,hor*.9,smoothstep(.12,.0,d.y)*.62); c=mix(c,cl,a*.94*smoothstep(.0,.07,d.y));
        c+=vec3(9.,5.6,2.9)*smoothstep(.99945,.99985,dot(d,uSun))*8.*(1.-a*.75);
      } else { vec3 g=mix(vec3(.10,.082,.068),vec3(.30,.19,.10),pow(side,3.)); c=mix(hor*.55,g,smoothstep(0.,-.16,d.y)); }
      gl_FragColor=vec4(c,1.); }`, { uNoise: U.uNoise, uSun: U.uSun });
  const dome = add(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ uniforms: mergeU({}), side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: GLSL + 'varying vec3 vD; void main(){ vec3 c=uPass>.5&&uPass<1.5?vec3(.004):skyTex(normalize(vD),0.); gl_FragColor=vec4(c,1.); }' })));
  dome.frustumCulled = false; dome.renderOrder = 5;

  // ---- the moor as a 2.5 m grid, lowered under the trail strip
  const X0 = -135, Z0 = -220, CS = 2.5, NX = 209, NZ = 205, OH = new Float32Array(NX * NZ), OL = new Float32Array(NX * NZ), OS = new Float32Array(NX * NZ);
  for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) { const x = X0 + i * CS, z = Z0 + j * CS, l = T.locateFar(x, z); let d = l.lat; if (abs(d) < 7 && hypot(x - T.X[l.i], z - T.Z[l.i]) > 7.6) d = 7.5; OL[k] = d; OS[k] = l.s; OH[k] = T.base(x, z, l.s, d); }
  const outerH = (x, z) => { const u = clamp((x - X0) / CS, 0, NX - 1.001), v = clamp((z - Z0) / CS, 0, NZ - 1.001), i = floor(u), j = floor(v), f = u - i, g = v - j, k = j * NX + i; return f + g < 1 ? OH[k] + (OH[k + 1] - OH[k]) * f + (OH[k + NX] - OH[k]) * g : OH[k + NX + 1] + (OH[k + NX] - OH[k + NX + 1]) * (1 - f) + (OH[k + 1] - OH[k + NX + 1]) * (1 - g); };
  T.setOuter(outerH);

  // ---- basalt columns along the gorge
  const cols = [], gS = T.S;
  for (const side of [-1, 1]) for (let r = 0; r < 6; r++) for (let s = gS.gorge0 - 6; s < gS.gorge1 + 6; s += .92) {
    const edge = T.win(s, gS.gorge0 + 2, gS.gorge1 - 3, 7), wv = .7 * noise1(s * .10, 200 + side) + .35 * noise1(s * .5, 202 + side), lat = side * (4.0 + wv + r * .84 + .10 * R()), ss = s + (r % 2) * .46 + .06 * R(), p = T.pos(ss, lat);
    const h = edge * (1.1 + r * 1.45 + 2.4 * noise1(ss * .16, 210 + side) + 1.4 * (R() - .5) + (R() < .12 ? -1.6 : 0)); if (h < .35) continue; cols.push({ x: p.x, z: p.z, y: T.ground(p.x, p.z), h, a: R() * 6, t: R() });
  }

  // ---- pines of the grove
  const trees = [];
  for (let n = 0; n < 5200 && trees.length < 105; n++) { const s = lerp(gS.grove0 - 6, gS.grove1 + 8, R()), d = 3.4 + pow(R(), 1.5) * 25, lat = d * (R() < .5 ? -1 : 1), p = T.pos(s, lat), l = T.locate(p.x, p.z); if (abs(abs(l.lat) - d) > .3 || trees.some(t => hypot(t.x - p.x, t.z - p.z) < 2.1 + d * .05)) continue; const sc = .8 + R() * .55; trees.push({ x: p.x, z: p.z, y: T.ground(p.x, p.z) - .1, s: sc, a: (R() - .5) * 1.3, v: floor(R() * 4), t: R() }); }

  // ---- how much sun reaches a point: march over a half-metre height map, then test pine crowns
  const RS = .5, RW = floor((NX - 1) * CS / RS), RD = floor((NZ - 1) * CS / RS), RH = new Float32Array(RW * RD);
  for (let j = 0; j < RD; j++) for (let i = 0; i < RW; i++) RH[j * RW + i] = outerH(X0 + i * RS, Z0 + j * RS) - .12;
  for (const c of cols) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const x = round((c.x - X0) / RS) + i, z = round((c.z - Z0) / RS) + j; if (abs(i) + abs(j) < 2) RH[z * RW + x] = max(RH[z * RW + x], c.y + c.h); }
  const sl = hypot(SUN.x, SUN.z), dx = SUN.x / sl, dz = SUN.z / sl, dy = SUN.y / sl, crowns = trees.map(t => [t.x + .9 * t.s, t.y + 4.0 * t.s, t.z + .7 * t.s, 1.75 * t.s]), cg = new Map();
  crowns.forEach((c, i) => { for (let t = -2; t < 16; t += 1.5) for (const o of [-2, 0, 2]) { const k = floor((c[0] - dx * t - dz * o) / 4) * 999 + floor((c[2] - dz * t + dx * o) / 4); const a = cg.get(k) || []; if (!a.includes(i)) a.push(i); cg.set(k, a); } });
  function sun(x, y, z) {
    let v = 1; for (let t = .7; t < 75 && v > 0; t *= 1.09, t += .22) { const i = (x + dx * t - X0) / RS + .5 | 0, j = (z + dz * t - Z0) / RS + .5 | 0; if (i < 0 || j < 0 || i >= RW || j >= RD) break; v = min(v, (y + dy * t - RH[j * RW + i]) / (t * .035) + .6); }
    v = clamp(v); const near = v > 0 && cg.get(floor(x / 4) * 999 + floor(z / 4)); if (near) for (const i of near) { const c = crowns[i], ax = c[0] - x, ay = c[1] - y, az = c[2] - z, t = ax * SUN.x + ay * SUN.y + az * SUN.z; if (t < 0) continue; const d = hypot(ax - SUN.x * t, (ay - SUN.y * t) * 1.5, az - SUN.z * t) + .35 * noise2(x * 2.3, z * 2.3, 300); v *= 1 - .9 * sstep(c[3] * 1.05, c[3] * .55, d); }
    return v;
  }
  const canopy = (x, z) => { let a = 0; const n = cg.get(floor(x / 4) * 999 + floor(z / 4)); if (n) for (const i of n) { const c = crowns[i]; a = max(a, 1 - hypot(c[0] - x, c[2] - z) / 4); } return clamp(a); };
  const moorMat = (s, lat, h, x, z, o) => { const zn = T.zone(s), [a] = T.stream(x, z), rk = zn.gorge * .8 * (1 - sstep(10, 18, abs(lat))) + sstep(.25, .6, noise2(x * .09, z * .09, 401)) * .5; o[0] = clamp(.28 + .3 * noise2(x * .1, z * .1, 400) + (1 - sstep(5, 10, abs(a)))); o[1] = clamp(rk); o[2] = clamp(zn.sand * .55 * (1 - sstep(10, 26, abs(lat)) * .5)); o[3] = clamp(1 - zn.sand * .4 - zn.gorge * .5 * (1 - sstep(10, 16, abs(lat)))); };

  const meshGeo = (pos, nor, w, l) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aW', new THREE.BufferAttribute(w, 4, true)); g.setAttribute('aL', new THREE.BufferAttribute(l, 2, true)); return g; };
  { // moor patches
    const PN = 26, w4 = [0, 0, 0, 0], idx = []; for (let j = 0; j < PN; j++) for (let i = 0; i < PN; i++) { const a = j * (PN + 1) + i; idx.push(a, a + PN + 1, a + 1, a + PN + 1, a + PN + 2, a + 1); } const ib = new THREE.BufferAttribute(new Uint16Array(idx), 1);
    for (let pj = 0; pj < NZ - 1; pj += PN) for (let pi = 0; pi < NX - 1; pi += PN) {
      const n = (PN + 1) ** 2, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), w = new Uint8Array(n * 4), l = new Uint8Array(n * 2); let k = 0;
      for (let j = 0; j <= PN; j++) for (let i = 0; i <= PN; i++, k++) { const a = min(pi + i, NX - 1), b = min(pj + j, NZ - 1), q = b * NX + a, x = X0 + a * CS, z = Z0 + b * CS, d = abs(OL[q]), h = OH[q]; pos.set([x, h - (d < 3 ? 1.7 : d < 7 ? .16 : 0), z], k * 3);
        const gx = (OH[b * NX + min(a + 1, NX - 1)] - OH[b * NX + max(a - 1, 0)]) / (2 * CS), gz = (OH[min(b + 1, NZ - 1) * NX + a] - OH[max(b - 1, 0) * NX + a]) / (2 * CS), m = 127 / hypot(gx, 1, gz); nor.set([-gx * m, m, -gz * m, 0], k * 4); moorMat(OS[q], OL[q], h, x, z, w4); w.set(w4.map(v => v * 255), k * 4); l.set([sun(x, h + .25, z) * 255, (1 - .4 * canopy(x, z)) * 245], k * 2); }
      const g = meshGeo(pos, nor, w, l); g.setIndex(ib); g.computeBoundingSphere(); add(new THREE.Mesh(g, Mats.ground));
    }
  }

  // ---- stones. One mesh per shape; each stone on the trail also tells the wheels its exact top
  const rockGeo = (seed, detail) => {
    const g0 = new THREE.IcosahedronGeometry(1, detail), p = g0.attributes.position, m = new Map(), pos = [], idx = [];
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = [x, y, z].map(v => round(v * 1e4)).join(); if (!m.has(k)) { m.set(k, pos.length / 3); let r = 1 + .30 * noise3(x * 1.1 + seed, y * 1.1, z * 1.1, 5) + .13 * noise3(x * 2.6, y * 2.6 + seed, z * 2.6, 6); for (let c = 0; c < 13; c++) { const u = ih(c, seed, 1) * TAU, q = ih(c, seed, 2) * 2 - 1, s = sqrt(1 - q * q), d = x * s * cos(u) + y * q + z * s * sin(u); if (d > .01) r = min(r, (.66 + .24 * ih(c, seed, 3)) / d); } pos.push(x * r, y * r, z * r); } idx.push(m.get(k)); }
    return Shape.geo(pos, null, null, idx);
  };
  const DARK = { c: [.150, .146, .150], r: .72, m: 0, k: 5, d: 0 }, rockG = [0, 1, 2, 3].map(i => Shape.paint(rockGeo(i * 7 + 3, 2), DARK)), rockL = [0, 1, 2, 3].map(i => Shape.paint(rockGeo(i * 7 + 3, 1), DARK)), bigG = [0, 1, 2].map(i => Shape.paint(rockGeo(i * 5 + 41, 3), DARK)), bigL = [0, 1, 2].map(i => Shape.paint(rockGeo(i * 5 + 41, 1), DARK)), pebG = Shape.paint(rockGeo(77, 1), DARK);
  const TM = 40, tops = rockG.map(g => { const a = new Float32Array((TM + 1) ** 2).fill(-9), p = g.attributes.position, ix = g.index.array; for (let t = 0; t < ix.length; t += 3) { const [A, B, C] = [ix[t], ix[t + 1], ix[t + 2]].map(i => [p.getX(i), p.getY(i), p.getZ(i)]), D = (B[2] - C[2]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[2] - C[2]); if (abs(D) < 1e-7) continue; for (let j = 0; j <= TM; j++) for (let i = 0; i <= TM; i++) { const x = (i / TM * 2 - 1) * 1.3, z = (j / TM * 2 - 1) * 1.3, u = ((B[2] - C[2]) * (x - C[0]) + (C[0] - B[0]) * (z - C[2])) / D, v = ((C[2] - A[2]) * (x - C[0]) + (A[0] - C[0]) * (z - C[2])) / D; if (u < 0 || v < 0 || u + v > 1) continue; const k = j * (TM + 1) + i; a[k] = max(a[k], u * A[1] + v * B[1] + (1 - u - v) * C[1]); } } return a; });
  const rocks = [[], [], [], []], big = [[], [], []], E = new THREE.Euler(), Q = new THREE.Quaternion(), rockSh = (x, y, z) => sun(x, y, z);
  function putRock(list, v, x, y, z, sx, sy, sz, yaw, moss, tilt = 0) { E.set(tilt, yaw, tilt * .6); list[v].push({ m: new THREE.Matrix4().compose(V3(x, y, z), Q.setFromEuler(E), V3(sx, sy, sz)), i: [rockSh(x + SUN.x * sx, y + sy, z + SUN.z * sx), moss, R(), 0], x, z }); }
  const trailRocks = [];
  function trailRock(s, lat, r, up) {                                    // half-buried stone the wheels must climb
    const p = T.pos(s, lat), g = T.ground(p.x, p.z), v = floor(R() * 4), sx = r * (.8 + R() * .5), sz = r * (.8 + R() * .5), sy = r * .8, y = g + up - sy * .85, yaw = R() * TAU, c = cos(yaw), q = sin(yaw), map = tops[v];
    putRock(rocks, v, p.x, y, p.z, sx, sy, sz, yaw, .1);
    T.addItem({ x: p.x, z: p.z, r: max(sx, sz) * 1.3, top(x, z) { x -= p.x; z -= p.z; const u = ((x * c - z * q) / sx / 1.3 * .5 + .5) * TM, w = ((x * q + z * c) / sz / 1.3 * .5 + .5) * TM; if (u < 0 || w < 0 || u >= TM || w >= TM) return -1e3; const i = floor(u), j = floor(w), f = u - i, h = w - j, k = j * (TM + 1) + i, a = map[k], b = map[k + 1], d = map[k + TM + 1], e = map[k + TM + 2]; return min(a, b, d, e) < -5 ? -1e3 : y + sy * lerp(lerp(a, b, f), lerp(d, e, f), h); } }); trailRocks.push({ s, lat, r });
  }
  const nearPuddle = s => T.puddles.some(p => abs(s - p.s) < p.len * 1.5);
  for (let s = 8; s < T.L; s += .6) { const z = T.zone(s), dens = z.gorge * .55 + z.moor * .10 + z.grove * .13 + z.sand * .035 + (abs(s - gS.ford) < 11 ? .5 : 0) + (s > gS.sand1 + 5 ? .16 : 0); if (R() < dens && !nearPuddle(s) && abs(s - gS.crest - 3) > 12) trailRock(s, (R() * 2 - 1) * 1.7, .12 + pow(R(), 2) * .20, .035 + R() * .075); }
  for (let n = 0; n < 760; n++) { const s = R() * T.L, z = T.zone(s), d = 2.7 + pow(R(), 2.0) * 34; if (z.gorge > .4 && d > 3.6) continue; const lat = d * (R() < .5 ? -1 : 1), p = T.pos(s, lat), l = T.locate(p.x, p.z); if (abs(abs(l.lat) - d) > .4) continue; let r = .16 + pow(R(), 4) * 1.5; if (d < 4) r = min(r, .42); const y = T.ground(p.x, p.z), b = r > .55; putRock(b ? big : rocks, floor(R() * (b ? 3 : 4)), p.x, y + r * .06, p.z, r * (.8 + R() * .5), r * (.55 + R() * .4), r * (.8 + R() * .5), R() * TAU, z.sand > .5 ? .12 : .45 + R() * .55, R() * .3); }
  for (let n = 0; n < 60; n++) { const u = (R() * 2 - 1) * 45, a = (R() < .5 ? -1 : 1) * (2.4 + R() * 4), me = 7 * sin(u * .045) * sstep(9, 34, abs(u)), f = T.ford, x = f.x + f.tz * u + f.tx * (a - me), z = f.z - f.tx * u + f.tz * (a - me); if (abs(u) < 2.6) continue; const r = .16 + pow(R(), 2) * .55, b = r > .4; putRock(b ? big : rocks, floor(R() * (b ? 3 : 4)), x, T.ground(x, z) + r * .2, z, r, r * .7, r * 1.1, R() * TAU, R() * .5); }
  const lods = [], withLod = (m, lo) => { const g = lo.clone(); g.setAttribute('iInfo', m.geometry.attributes.iInfo); lods.push([m, m.geometry, g]); return m; }, inst = (g, list, mat, layer = 0) => { if (!list.length) return; const m = new THREE.InstancedMesh(g.clone(), mat, list.length), a = new Float32Array(list.length * 4); list.forEach((o, i) => { m.setMatrixAt(i, o.m); a.set(o.i, i * 4); }); m.geometry.setAttribute('iInfo', new THREE.InstancedBufferAttribute(a, 4)); m.computeBoundingSphere(); return add(m, layer); };
  const rockMat = Mats.solid({ INST: 1 }), colMat = Mats.solid({ INST: 1, COLUMN: 1 }), chunkOf = (list, fn) => { const m = new Map(); for (const o of list) { const k = floor(T.locate(o.x, o.z).s / 40); (m.get(k) || m.set(k, []).get(k)).push(o); } m.forEach(fn); };
  rocks.forEach((l, v) => chunkOf(l, c => withLod(inst(rockG[v], c, rockMat), rockL[v]))); big.forEach((l, v) => chunkOf(l, c => withLod(inst(bigG[v], c, rockMat), bigL[v])));
  { // columns: six-sided, slightly domed tops
    const g = new THREE.CylinderGeometry(.50, .52, 1, 6, 1, true), cap = new THREE.CylinderGeometry(.0, .50, .035, 6, 1, true); g.translate(0, .5, 0); cap.translate(0, 1.0, 0); const G = Shape.paint(Shape.join([g.toNonIndexed(), cap.toNonIndexed()].map(q => { q.computeVertexNormals(); return q; })), { ...DARK, c: [.128, .124, .128], r: .62 });
    chunkOf(cols.map(c => ({ x: c.x, z: c.z, m: new THREE.Matrix4().compose(V3(c.x, c.y - .3, c.z), Q.setFromEuler(E.set((R() - .5) * .05, c.a, (R() - .5) * .05)), V3(1, c.h + .3, 1)), i: [0, c.y, c.t, 0], c })), l => { const a = inst(G, l, colMat); const s = a.geometry.attributes.iInfo; l.forEach((o, i) => s.setX(i, (sun(o.x + dx * .6, o.c.y + o.c.h * .55, o.z + dz * .6) + sun(o.x + dx * .6, o.c.y + o.c.h * .95, o.z + dz * .6)) / 2)); });
  }

  // ---- roots across the trail in the grove
  const rootParts = [];
  for (let s = gS.grove0 + 4; s < gS.grove1 - 2; s += 1.5 + R() * 2.4) {
    if (nearPuddle(s)) continue; const sk = (R() - .5) * 2.4, r0 = .026 + R() * .03, l0 = -2.6 + R() * 1.5, l1 = 1.0 + R() * 1.7, n = 11, pts = [], seg = [], flip = R() < .5 ? -1 : 1;
    for (let i = 0; i < n; i++) { const t = i / (n - 1), lat = lerp(l0, l1, t) * flip, p = T.pos(s + sk * (t - .5) + .22 * noise1(t * 5, floor(s * 9)), lat), y = T.ground(p.x, p.z), r = r0 * (1.25 - .75 * t); const sink = (i === 0 || i === n - 1) ? -.05 : r * .25 + .012 * noise1(t * 7, floor(s * 7)); pts.push([p.x, y + sink, p.z, r]); }
    rootParts.push(Shape.sweep(pts.map(p => [p[0], p[1], p[2], p[3], p[3], 2]), 5, 7, false));
    const cv = i => { const a = floor(i), t = i - a, g = (k, c) => pts[clamp(k, 0, n - 1)][c]; return [0, 1, 2, 3].map(c => .5 * (2 * g(a, c) + (g(a + 1, c) - g(a - 1, c)) * t + (2 * g(a - 1, c) - 5 * g(a, c) + 4 * g(a + 1, c) - g(a + 2, c)) * t * t + (3 * g(a, c) - g(a - 1, c) - 3 * g(a + 1, c) + g(a + 2, c)) * t * t * t)); };
    for (let i = 0; i < (n - 1) * 5; i++) seg.push([...cv(i / 5), ...cv((i + 1) / 5)]); const mx = (pts[0][0] + pts[n - 1][0]) / 2, mz = (pts[0][2] + pts[n - 1][2]) / 2;
    T.addItem({ x: mx, z: mz, r: 2.9, top(x, z) { let h = -1e3; for (const q of seg) { const ax = q[4] - q[0], az = q[6] - q[2], t = clamp(((x - q[0]) * ax + (z - q[2]) * az) / (ax * ax + az * az)), d2 = (x - q[0] - ax * t) ** 2 + (z - q[2] - az * t) ** 2, r = lerp(q[3], q[7], t); if (d2 < r * r) h = max(h, lerp(q[1], q[5], t) + sqrt(r * r - d2)); } return h; } });
  }
  { const g = Shape.paint(Shape.join(rootParts), { c: [.17, .115, .075], r: .62, k: 8, d: 0 }), p = g.attributes.position, m = Mats.solid({ INST: 1 }), im = new THREE.InstancedMesh(g, m, 1); im.setMatrixAt(0, new THREE.Matrix4()); g.setAttribute('iInfo', new THREE.InstancedBufferAttribute(new Float32Array([.55, 0, .6, 0]), 4)); im.frustumCulled = false; World_roots = add(im, L_.main); }

  // ---- pines: a wind-bent trunk with forked limbs and tufts of needles on small cards
  const needleTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = rng(5); x.lineCap = 'round'; for (let k = 0; k < 13; k++) { const bx = 128 + (r() - .5) * 160, by = 136 + (r() - .5) * 140; for (let i = 0; i < 46; i++) { const a = r() * TAU, l = 14 + r() * 26, g = 90 + r() * 140; x.strokeStyle = `rgba(${g * .62 | 0},${g * .78 | 0},${g * .34 | 0},1)`; x.lineWidth = 1.3 + r() * 1.1; x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + cos(a) * l * .6, by + sin(a) * l * .6 - 6, bx + cos(a) * l, by + sin(a) * l); x.stroke(); } } const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t; })();
  const leafMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: mergeU({ tLeaf: { value: needleTex }, uClipY: Mats.clip }),
    vertexShader: `attribute vec4 iInfo; uniform float uTime; varying vec3 vW,vN; varying vec2 vUv; varying vec4 vI; void main(){ vUv=uv; vI=iInfo; vec4 p=instanceMatrix*vec4(position,1.); vN=normalize(mat3(instanceMatrix)*normal); p.xyz+=vec3(.6,.1,.5)*sin(uTime*1.7+p.x*1.3+p.z*.9+position.y*2.)*.022*position.y*.4; vW=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: GLSL + `uniform sampler2D tLeaf; uniform float uClipY; varying vec3 vW,vN; varying vec2 vUv; varying vec4 vI; void main(){ if(vW.y<uClipY) discard; vec4 t=texture2D(tLeaf,vUv); if(t.a<.42) discard; vec3 v=normalize(cameraPosition-vW), n=normalize(vN), c=t.rgb/max(t.a,.4)*vec3(.115,.120,.075)*(.7+.6*vI.z); float s=vI.x, w=dot(n,uSun);
      vec3 col=c*(ambient(n)*(.45+.4*n.y)+uSunCol*s*(sat(w*.65+.35)*.24+pow(sat(dot(-v,uSun)),4.)*.55)); if(uPass>.5&&uPass<1.5) col=vec3(.01); gl_FragColor=vec4(fogged(col,vW),1.); }` });
  const pines = [0, 1, 2, 3].map(v => {
    const r = rng(500 + v * 13), bark = { c: [.20, .125, .085], r: .85, k: 8, d: 0 }, parts = [], tips = [], H = 5.2 + r() * 1.6, bend = 1.1 + r() * .9, tr = []; for (let i = 0; i <= 7; i++) { const t = i / 7; tr.push([bend * t * t * .95 + .16 * noise1(t * 4, v), t * H * .86, bend * t * t * .75 + .16 * noise1(t * 4, v + 9), .115 * (1 - t * .74) + (i === 0 ? .06 : 0), undefined, 2]); }
    parts.push(Shape.sweep(tr, 2, 8, false)); const at = t => { const f = t * 7, i = min(floor(f), 6), g = f - i; return [0, 1, 2].map(k => lerp(tr[i][k], tr[i + 1][k], g)); };
    for (let b = 0; b < 15; b++) { const t = .42 + b / 15 * .58, a = b * 2.4 + r(), l = (1.65 - t * .85) * (.7 + r() * .6), o = at(t), e = [o[0] + cos(a) * l + .35, o[1] + .25 + r() * .55, o[2] + sin(a) * l + .28], m = [lerp(o[0], e[0], .5), lerp(o[1], e[1], .5) - .10, lerp(o[2], e[2], .5)]; parts.push(Shape.sweep([[...o, .036], [...m, .025], [...e, .010]].map(q => [q[0], q[1], q[2], q[3], q[3], 2]), 2, 5, false)); tips.push([e, .52], [m.map((q, i) => lerp(q, e[i], .55) + (i === 1 ? .1 : 0)), .44]); }
    tips.push([at(1), .5]); const cards = []; for (const [p, s] of tips) for (let k = 0; k < 7; k++) { const g = new THREE.PlaneGeometry(s * 1.55, s * 1.2), n = V3(r() - .5, .35 + r() * .8, r() - .5).normalize(); g.applyMatrix4(Shape.M(p[0] + (r() - .5) * s * .9, p[1] + (r() - .35) * s * .55, p[2] + (r() - .5) * s * .9, (r() - .5) * 2.0, r() * TAU, (r() - .5) * .9)); const N = g.attributes.normal; for (let i = 0; i < 4; i++) N.setXYZ(i, n.x, n.y, n.z); cards.push(g); }
    return { wood: Shape.paint(Shape.join(parts), bark), leaf: Shape.join(cards) };
  });
  const treeMeshes = [], woodMat = Mats.solid({ INST: 1 });
  pines.forEach((p, v) => { const l = trees.filter(t => t.v === v).map(t => ({ m: new THREE.Matrix4().compose(V3(t.x, t.y, t.z), Q.setFromEuler(E.set(0, t.a, 0)), V3(t.s, t.s, t.s)), i: [sun(t.x + dx * 2.4, t.y + 4.6 * t.s, t.z + dz * 2.4) * .8 + .2, 0, t.t, 0] })); treeMeshes.push(inst(p.wood, l, woodMat), inst(p.leaf, l, leafMat)); });

  // ---- the trail strip in 6 m pieces, with three levels of detail
  const strips = [], CC = T.C + 2, lod = [];
  for (const st of [1, 2, 4, 8]) { const cs = [0]; for (let c = 1; c <= T.C; c++) if ((c - 1) % st === 0 || c === T.C) cs.push(c); cs.push(CC - 1); const id = []; for (let r = 0; r < T.RCH; r += st) for (let q = 0; q < cs.length - 1; q++) { const a = r * CC + cs[q], b = r * CC + cs[q + 1], c = (r + st) * CC + cs[q], d = (r + st) * CC + cs[q + 1]; id.push(a, c, b, c, d, b); } lod.push(new THREE.BufferAttribute(new Uint16Array(id), 1)); }
  { const { N, C, X, Z, TX, TZ, H, MAT, LAT } = T, SH = new Uint8Array(N * C), AO = new Uint8Array(N * C), NR = new Int8Array(N * C * 4);
    for (let i = 0, k = 0; i < N; i++) { const a = T.wr(i - 1), b = T.wr(i + 1), i4 = T.wr(i - 4), j4 = T.wr(i + 4), gz = T.zone(i * T.ds).gorge; for (let c = 0; c < C; c++, k++) {
      const la = LAT[c], x = X[i] + TZ[i] * la, z = Z[i] - TX[i] * la, h = H[k], c0 = max(c - 1, 0), c1 = min(c + 1, C - 1), hl = (H[i * C + c1] - H[i * C + c0]) / (LAT[c1] - LAT[c0]), hs = (H[b * C + c] - H[a * C + c]) / (2 * T.ds * max(.3, 1 - la * T.K[i])), m = 127 / hypot(1, hl, hs); NR.set([(-hl * TZ[i] - hs * TX[i]) * m, m, (hl * TX[i] - hs * TZ[i]) * m, 0], k * 4);
      const cv = (H[i * C + max(c - 3, 0)] + H[i * C + min(c + 3, C - 1)] + H[i4 * C + c] + H[j4 * C + c]) / 4 - h; AO[k] = clamp(1 - cv * 4.5, .35, 1) * (1 - .42 * canopy(x, z)) * (1 - .34 * gz) * 255; SH[k] = (i % 2 && abs(la) > 2.5) ? SH[k - C] : sun(x, h + .02, z) * 255; } }
    for (const t of trailRocks) { const i0 = round(t.s / T.ds), rr = t.r; const p = T.pos(t.s, t.lat); for (let di = -8; di <= 8; di++) for (let c = 0; c < C; c++) { const i = T.wr(i0 + di), la = LAT[c], x = X[i] + TZ[i] * la - p.x, z = Z[i] - TX[i] * la - p.z, al = -(x * dx + z * dz), ac = abs(x * dz - z * dx), k = i * C + c, d = hypot(x, z); AO[k] *= 1 - .5 * sstep(rr * 1.9, rr * .8, d); if (al > -rr * .3 && al < rr * 2.4 && ac < rr * (1.05 - al / rr * .3)) SH[k] *= .12; } }
    for (let s = 0; s < N; s += T.RCH) { const n = (T.RCH + 1) * CC, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), w = new Uint8Array(n * 4), l = new Uint8Array(n * 2); let q = 0;
      for (let r = 0; r <= T.RCH; r++) { const i = T.wr(s + r); for (let c = 0; c < CC; c++, q++) { const e = clamp(c - 1, 0, C - 1), k = i * C + e, sk = c === 0 || c === CC - 1, la = LAT[e] * (sk ? 1.03 : 1); pos.set([X[i] + TZ[i] * la, H[k] - (sk ? .55 : 0), Z[i] - TX[i] * la], q * 3); for (let a = 0; a < 4; a++) { nor[q * 4 + a] = NR[k * 4 + a]; w[q * 4 + a] = MAT[k * 4 + a]; } l[q * 2] = SH[k]; l[q * 2 + 1] = AO[k]; } }
      const g = meshGeo(pos, nor, w, l); g.setIndex(lod[0]); g.computeBoundingSphere(); const m = add(new THREE.Mesh(g, Mats.ground)); m.renderOrder = -4; strips.push(m); } }

  // ---- water sheets
  const sheet = (nu, nv, f) => { const pos = [], d = [], id = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [x, y, z, st, al] = f(i / nu, j / nv); pos.push(x, y, z); d.push(y - T.ground(x, z), st, sun(x, y + .05, z), al); if (i < nu && j < nv) { const a = i * (nv + 1) + j; id.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1); } } const g = Shape.geo(pos, null, null, id); g.setAttribute('aD', new THREE.Float32BufferAttribute(d, 4)); const m = add(new THREE.Mesh(g, Mats.water), L_.main); m.renderOrder = 6; return m; };
  for (const p of T.puddles) sheet(44, 26, (u, v) => { const q = T.pos(p.s + (u * 2 - 1) * p.len * 1.35, p.lat + (v * 2 - 1) * p.wid * 1.45); return [q.x, p.level, q.z, 0, 0]; });
  sheet(130, 26, (u, v) => { const w = lerp(-62, 62, u), a = (v * 2 - 1) * (T.ford.half + 2.4) - 7 * sin(w * .045) * sstep(9, 34, abs(w)), f = T.ford; return [f.x + f.tz * w + f.tx * a, f.level, f.z - f.tx * w + f.tz * a, 1, w]; });

  // ---- tussock grass and loose pebbles, in 20 m sections
  const grassMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: mergeU({ uClipY: Mats.clip }),
    vertexShader: `attribute vec4 iP,iQ; attribute vec3 aB; uniform sampler2D uNoise; uniform float uTime; uniform vec3 uBikePos; varying vec3 vW,vN; varying vec3 vC; varying float vT; void main(){ float c=cos(iP.w),s=sin(iP.w); vec3 p=position*vec3(iQ.x,iQ.y,iQ.x); p.xz=mat2(c,-s,s,c)*p.xz; float t=aB.x; vec3 w=iP.xyz+p; float g=texture2D(uNoise,iP.xz*.02+vec2(uTime*.05,uTime*.035)).r; w.xz+=vec2(.62,.60)*t*t*iQ.y*((g-.25)*.95+.10*sin(uTime*5.+iP.x*3.+aB.y*6.)*g); vec2 d=w.xz-uBikePos.xz; float l=length(d)+.01; w.xz+=d/l*t*t*.35*smoothstep(1.2,.2,l); w.y-=t*t*.22*smoothstep(1.,.2,l); vW=w; vT=t; vC=vec3(iQ.z,iQ.w,aB.y); vN=normalize(vec3(mat2(c,-s,s,c)*normal.xz*.55,1.)).xzy; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: GLSL + `uniform float uClipY; varying vec3 vW,vN,vC; varying float vT; void main(){ if(vW.y<uClipY) discard; vec3 v=normalize(cameraPosition-vW), n=normalize(vN); vec3 a=mix(vec3(.40,.265,.095),vec3(.22,.20,.060),smoothstep(.45,.75,vC.x)), c=a*mix(.30,1.18,vT)*(.72+.5*vC.z); float s=vC.y*bikeShadow(vW,vec3(0.,1.,0.)), th=pow(sat(dot(-v,uSun)),3.);
      vec3 col=c*(ambient(n)*mix(.28,.95,vT)+uSunCol*s*mix(.35,1.,vT)*(.15+.62*th)); if(uLampOn>0.) col+=c*lamp(vW,vec3(0.,1.,0.))*vT; if(uPass>.5&&uPass<1.5) col=vec3(.006); gl_FragColor=vec4(fogged(col,vW),1.); }` });
  const tuft = (blades, seg, wid, seed) => { const r = rng(seed), pos = [], nor = [], b = [], id = []; for (let k = 0; k < blades; k++) { const a = r() * TAU, l = .62 + r() * .5, o = .10 * sqrt(r()), cv = .25 + r() * .55, w = wid * (.7 + r() * .6), ox = cos(a) * o, oz = sin(a) * o, q = r(), i0 = pos.length / 3; for (let i = 0; i <= seg; i++) { const t = i / seg, out = cv * t * t * l * .75, y = l * t * (1 - .25 * cv * t), ww = w * (1 - t * .92); for (const e of [-1, 1]) { if (i === seg && e > 0) continue; pos.push(ox + cos(a) * out - sin(a) * ww * e * (i === seg ? 0 : 1), y, oz + sin(a) * out + cos(a) * ww * e * (i === seg ? 0 : 1)); nor.push(cos(a), 0, sin(a)); b.push(t, q, 0); } if (i < seg - 1) { const z = i0 + i * 2; id.push(z, z + 1, z + 2, z + 1, z + 3, z + 2); } else if (i === seg - 1) { const z = i0 + i * 2; id.push(z, z + 1, z + 2); } } } const g = Shape.geo(pos, nor, null, id); g.deleteAttribute('uv'); g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 3)); return g; };
  const tuftG = [tuft(24, 3, .0056, 1), tuft(9, 2, .013, 2), tuft(6, 1, .034, 3)], SEC = 10, sections = []; let grassN = 0;
  for (let s0 = 0; s0 < T.L; s0 += SEC) {
    const P = [], Qa = [], peb = []; let cx = 0, cy = 0, cz = 0;
    for (let n = 0; n < 900; n++) { const s = s0 + R() * SEC, z = T.zone(s), d = 1.35 + pow(R(), 1.75) * 27; const den = (z.moor * 1.0 + z.grove * .62 + z.sand * .16 + (d < 5 ? z.gorge * .16 : z.gorge * .5 * (d > 10 ? 1 : 0))) * sstep(1.2, 3.0, d + noise1(s * .7, 77)); if (R() > den) continue; const lat = d * (R() < .5 ? -1 : 1), p = T.pos(s, lat); if (noise2(p.x * .13, p.z * .13, 500) < -.28 + (d < 4 ? 0 : .06)) continue; const l = T.locate(p.x, p.z); if (abs(abs(l.lat) - d) > .3) continue; const y = T.ground(p.x, p.z); if (y < T.water(p.x, p.z, l.s, l.lat) + .03) continue; const sc = (.36 + .42 * R()) * (d < 2.6 ? .72 : 1.1) * (1 - z.sand * .3); P.push(p.x, y - .03, p.z, R() * TAU); Qa.push(sc * (1.05 + R() * .7), sc, clamp(.5 + .5 * noise2(p.x * .05, p.z * .05, 501) + (R() - .5) * .4), sun(p.x, y + sc * .5, p.z)); }
    for (let n = 0; n < 95; n++) { const s = s0 + R() * SEC, z = T.zone(s), lat = (R() * 2 - 1) * (1 + R() * 3.6); if (R() > .35 + z.gorge * .6 + z.sand * .5) continue; const p = T.pos(s, lat), l = T.locate(p.x, p.z), y = T.ground(p.x, p.z), r = .012 + pow(R(), 3) * .05; peb.push({ m: new THREE.Matrix4().compose(V3(p.x, y + r * .25, p.z), Q.setFromEuler(E.set(R() * 3, R() * 6, 0)), V3(r * 1.2, r * .8, r)), i: [sun(p.x, y + .03, p.z), 0, R(), 0] }); }
    const c = T.pos(s0 + SEC / 2, 0); c.y = T.ground(c.x, c.z); const n = P.length / 4; grassN += n; const sec = { c, g: [], peb: peb.length ? inst(pebG, peb, rockMat, L_.main) : null };
    if (n) { const a = new THREE.InstancedBufferAttribute(new Float32Array(P), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(Qa), 4); for (const t of tuftG) { const g = new THREE.InstancedBufferGeometry(); g.index = t.index; for (const k of ['position', 'normal', 'aB']) g.setAttribute(k, t.attributes[k]); g.setAttribute('iP', a); g.setAttribute('iQ', b); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(c, 30); sec.g.push(add(new THREE.Mesh(g, grassMat), L_.grass)); } }
    sections.push(sec);
  }

  // ---- far mountains and the old volcano
  { const NA = 220, NR_ = 38, pos = [], id = [], cxx = 120, czz = 20, vol = [.62, .78]; const mh = (a, r) => { const x = cos(a) * r, z = sin(a) * r, k = sstep(230, 900, r), rg = 1 - abs(fbm2(x * .0016 + 7, z * .0016, 5, 60) * 2.1); let h = -9 + k * (40 + 260 * pow(clamp(rg), 2.2) * sstep(400, 1500, r)) + 26 * fbm2(x * .006, z * .006, 4, 61) * k; const dv = hypot(x - vol[0] * 2050, z - vol[1] * 2050); const cone = min(700 * pow(max(0, 1 - dv / 1300), 1.9), 545 + 14 * noise1(atan2(z - vol[1] * 2050, x - vol[0] * 2050) * 4, 63)); h = max(h, h * .35 + cone * (1 + .10 * noise1(atan2(z - vol[1] * 2050, x - vol[0] * 2050) * 9, 62))); return h; };
    for (let j = 0; j <= NR_; j++) { const r = 205 * pow(16, pow(j / NR_, .9)); for (let i = 0; i <= NA; i++) { const a = i / NA * TAU; { const x = cxx + cos(a) * r, z = czz + sin(a) * r, ox = max(X0 - x, x - X0 - (NX - 1) * CS, 0), oz = max(Z0 - z, z - Z0 - (NZ - 1) * CS, 0), od = hypot(ox, oz); pos.push(x, lerp(outerH(x, z) - (od > 0 ? .5 : 5), mh(a, r), sstep(0, 170, od)), z); } if (i < NA && j < NR_) { const q = j * (NA + 1) + i; id.push(q, q + 1, q + NA + 1, q + 1, q + NA + 2, q + NA + 1); } } }
    const g = Shape.geo(pos, null, null, id), m = add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: mergeU({}), vertexShader: 'varying vec3 vW,vN; void main(){ vW=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: GLSL + `varying vec3 vW,vN; void main(){ vec3 n=normalize(vN),w=vW-cameraPosition; float d=length(w); vec4 a=texture2D(uNoise,vW.xz*.0021),b=texture2D(uNoise,vW.xz*.013); n=normalize(n+vec3(a.r-.5,0.,b.r-.5)*1.1+vec3(b.g-.5,0.,a.g-.5)*.7+(texture2D(uNoise,vW.xz*.05).rgb-.5)*vec3(.5,0.,.5)); vec2 vc=vec2(1391.,1619.),vd=vW.xz-vc; float st=texture2D(uNoise,vec2(atan(vd.y,vd.x)*2.2,length(vd)*.00035)).r; float sn=smoothstep(330.,470.,vW.y+(b.r-.5)*160.+(st-.5)*430.*smoothstep(1500.,600.,length(vd))+(a.r-.5)*90.-(1.-n.y)*190.);
      vec3 c=mix(mix(vec3(.12,.10,.045),vec3(.095,.085,.085),smoothstep(20.,130.,vW.y+a.r*60.)),vec3(.72,.76,.84),sn); vec3 col=c*(ambient(n)+uSunCol*sat(dot(n,uSun))/PI*1.15); if(uPass>.5&&uPass<1.5) col=vec3(.004); float f=1.-exp(-d*.00052*(.45+.9*exp(-max(vW.y,0.)*.006))); gl_FragColor=vec4(mix(col,uPass>.5&&uPass<1.5?vec3(0.):fogCol(w/d)*.95,f),1.); }` }))); m.frustumCulled = false; m.renderOrder = 4; }

  const v = V3();
  function update(eye, far) {      // choose detail by distance
    for (const m of strips) { const b = m.geometry.boundingSphere, d = eye.distanceTo(b.center) - 7; m.geometry.index = lod[d < 16 * far ? 0 : d < 42 * far ? 1 : d < 95 ? 2 : 3]; m.userData.d = d; }
    for (const q of lods) { const b = q[0].boundingSphere, d = eye.distanceTo(b.center) - b.radius; q.d = d; q[0].geometry = d < 14 * far ? q[1] : q[2]; q[0].visible = d < 130; }
    for (const s of sections) { const d = max(0, hypot(eye.x - s.c.x, eye.z - s.c.z) - 10); const k = d < 5 * far ? 0 : d < 26 * far ? 1 : d < 105 ? 2 : 3; s.d = d; s.k = k; s.g.forEach((m, i) => m.visible = i === k); if (s.peb) s.peb.visible = d < 24; }
    const g = Trail.pos((gS.grove0 + gS.grove1) / 2, 0, v), on = hypot(eye.x - g.x, eye.z - g.z) < 230; for (const m of treeMeshes) if (m) m.visible = on; if (World_roots) World_roots.visible = hypot(eye.x - g.x, eye.z - g.z) < 90;
  }
  const thinGrass = on => { for (const q of lods) { q[0].geometry = on || q.d >= 14 ? q[2] : q[1]; q[0].visible = q.d < (on ? 60 : 130); } for (const m of strips) { const d = m.userData.d; m.geometry.index = lod[on ? (d < 14 ? 1 : d < 40 ? 2 : 3) : d < 16 ? 0 : d < 42 ? 1 : d < 95 ? 2 : 3]; } for (const s of sections) if (s.g.length) s.g.forEach((m, i) => m.visible = i === (on ? (s.d < 45 ? 2 : 3) : s.k)); };
  return { thinGrass, scene, skyRT, skyBake, update, sun, stats: { grass: grassN, trees: trees.length, columns: cols.length, stones: Trail.items.length }, add, leafMat };
})();
