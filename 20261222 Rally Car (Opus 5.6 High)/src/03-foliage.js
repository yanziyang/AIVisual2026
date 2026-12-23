// Trees, bushes and grass are modelled here from thousands of triangles, then photographed once at startup
// into a 4096 x 2048 atlas. The scene uses those pictures, which is what lets a laptop draw a whole forest.
const Foliage = (() => {
  const AW = 4096, AH = 2048;
  function builder() {
    const pos = [], col = [];
    const tri = (a, b, c, ca, cb = ca, cc = cb) => {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      col.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
    };
    const quad = (a, b, c, d, ca, cd = ca) => { tri(a, b, c, ca, ca, cd); tri(a, c, d, ca, cd, cd); };
    // a flat ribbon along a path, turned to the viewer (+z)
    const stem = (p, w0, w1, c) => {
      for (let i = 0; i < p.length - 1; i++) {
        const a = p[i], b = p[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1e-6, nx = -dy / l, ny = dx / l;
        const wa = lerp(w0, w1, i / (p.length - 1)) / 2, wb = lerp(w0, w1, (i + 1) / (p.length - 1)) / 2;
        const lc = [c[0] * .5, c[1] * .5, c[2] * .5];
        quad([a[0] - nx * wa, a[1] - ny * wa, a[2]], a, b, [b[0] - nx * wb, b[1] - ny * wb, b[2]], lc);
        quad(a, [a[0] + nx * wa, a[1] + ny * wa, a[2]], [b[0] + nx * wb, b[1] + ny * wb, b[2]], b, c);
      }
    };
    return { pos, col, tri, quad, stem };
  }
  const mul = (c, s) => [c[0] * s, c[1] * s, c[2] * s];
  const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  // conifer branch with hanging needle sprays; light comes from an overcast sky above
  function sprays(B, R, o, d, len, droop, green, lightY, dens = 1) {
    const n = max(3, len * 5.5 * dens | 0), side = [-d[2], 0, d[0]];
    const path = [];
    for (let i = 0; i <= 6; i++) { const t = i / 6; path.push([o[0] + d[0] * len * t, o[1] + d[1] * len * t - droop * len * t * t + .12 * len * t * t * t, o[2] + d[2] * len * t]); }
    B.stem(path, .05 + len * .012, .012, [.05, .042, .035]);
    for (let i = 0; i < n; i++) {
      const t = (i + R()) / n, q = t * 6, a = path[min(5, q | 0)], b = path[min(6, (q | 0) + 1)], f = q - (q | 0);
      const c = [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
      for (const sd of [-1, 1]) {
        const tl = (.28 + .5 * (1 - t)) * min(1, len * .55) * (.6 + R() * .7), fw = .35 + R() * .5;
        const e = [c[0] + (side[0] * sd + d[0] * fw) * tl, c[1] - tl * (.25 + R() * .45), c[2] + (side[2] * sd + d[2] * fw) * tl];
        const lit = lightY * (.32 + .68 * t) * (.65 + R() * .6), g = mul(mix3(green, [.12, .17, .06], R() * .3), lit);
        for (let m = 0; m < 5; m++) {
          const u = m / 5 + R() * .15, r = [lerp(c[0], e[0], u), lerp(c[1], e[1], u), lerp(c[2], e[2], u)];
          const hl = .13 + R() * .17, hx = (R() - .5) * .22, w = .035 + R() * .03;
          B.tri([r[0] - w, r[1] + .02, r[2]], [r[0] + w, r[1] + .03, r[2]], [r[0] + hx, r[1] - hl, r[2] + (R() - .5) * .1], mul(g, 1.25), mul(g, 1.1), mul(g, .55));
        }
      }
    }
  }
  function spruce(seed, H, W, base, green) {
    const B = builder(), R = rng(seed), tr = [];
    for (let i = 0; i <= 10; i++) tr.push([noise1(i * .5, seed) * .1, H * i / 10 * .98, 0]);
    B.stem(tr, .42, .03, [.085, .07, .058]);
    const st_ = H / 19; B.stem([[0, H * .93, 0], [0, H * 1.012, 0]], .05 * st_ + .02, .01, mul(green, 1.1));
    for (let y = base; y < H * .99; y += (.22 + .24 * (1 - y / H)) * max(.42, st_)) {
      const f = (y - base) / (H - base), rad = W * pow(1 - f, .82) * (f < .06 ? .75 : 1), nb = 5 + (R() * 3 | 0), a0 = R() * TAU;
      for (let i = 0; i < nb; i++) {
        if (R() < .12) continue;
        const a = a0 + i / nb * TAU + R() * .5, len = max(.22, rad * (.62 + R() * .55));
        const back = .72 + .28 * sin(a);
        sprays(B, R, [0, y, 0], [cos(a), .12 + f * .5, sin(a)], len, .5 - f * .2, green, (.42 + .75 * f) * back, .75);
      }
    }
    return B;
  }
  // plantation tree: long bare trunk, dead grey branches, canopy above
  function pole(seed, H, W) {
    const B = builder(), R = rng(seed), tr = [], lean = (R() - .5) * .9;
    for (let i = 0; i <= 12; i++) tr.push([lean * i / 12 + noise1(i * .6, seed) * .09, H * i / 12, 0]);
    for (let y = 1.1; y < H * .62; y += .2 + R() * .3) {
      const a = R() * TAU, len = (.7 + R() * 2.3) * (.5 + y / H), s = .55 + R() * .6, p = [];
      let px = lean * y / H, py = y, pz = 0;
      for (let i = 0; i <= 5; i++) { p.push([px, py, pz]); px += cos(a) * len / 5; pz += sin(a) * len / 5; py += -.02 - .055 * i * len * .4 + (R() - .5) * .07; }
      B.stem(p, .045, .01, mul([.115, .11, .1], s));
      for (let i = 1; i < 5; i++) for (let j = 0; j < 3; j++) {
        const c = p[i], l = .18 + R() * .5;
        B.stem([c, [c[0] + (R() - .5) * l, c[1] - R() * l * .8, c[2]]], .016, .005, mul([.1, .1, .088], s));
      }
    }
    B.stem(tr, .36, .14, [.125, .105, .088]);
    for (let i = 0; i < 260; i++) {   // bark
      const y = R() * H * .9, x = lean * y / H + (R() - .5) * .28 * (1 - y / H * .6), h = .1 + R() * .5, w = .012 + R() * .02;
      B.quad([x, y, .2], [x + w, y, .2], [x + w, y + h, .2], [x, y + h, .2], mul([.12, .115, .1], .35 + R() * 1.1));
    }
    for (let y = H * .5; y < H * .99; y += .33) {
      const f = (y - H * .5) / (H * .5), nb = 5;
      for (let i = 0; i < nb; i++) {
        const a = R() * TAU, len = max(.3, W * pow(1 - f, .7) * min(1, .35 + f * 3) * (.5 + R() * .6));
        sprays(B, R, [lean * y / H, y, 0], [cos(a), .15 + f * .4, sin(a)], len, .5, [.055, .085, .04], (.42 + .7 * f) * (.75 + .25 * sin(a)), .7);
      }
    }
    return B;
  }
  // broadleaf: a trunk that forks toward a cloud of leafy lobes, each lit from above and shaded underneath
  function broadleaf(seed, H, W, leafA, leafB, opt = {}) {
    const B = builder(), R = rng(seed), bark = opt.bark || [.2, .19, .17], leaf = opt.leaf || .085, lobes = [], n = opt.lobes || 26, base = H * (opt.trunk ?? .3), stems = opt.stems || 1;
    for (let i = 0; i < n; i++) {
      const f = (i + R() * .8) / n, y = base + (H - base) * (.10 + .84 * f), env = pow(sin(PI * min(1, .16 + .80 * f)), .75), a = i * 2.4 + R() * 1.4, q = sqrt(R()) * .86;
      const r = (.17 + .13 * R()) * W * (.62 + .5 * env) * (1 - .35 * f); lobes.push([cos(a) * q * env * (W / 2 - r * .7), y - r * .25, sin(a) * q * env * W * .4, r, .62 + R() * .62, R()]);
    }
    if (base > .1) for (const l of lobes) {
      const x0 = (floor(R() * stems) - (stems - 1) / 2) * W * .07, y0 = base * (.35 + R() * .6), p = [];
      for (let k = 0; k <= 5; k++) { const t = k / 5; p.push([lerp(x0, l[0], t * t) + (R() - .5) * .05 * W * t, lerp(y0, l[1], t), l[2] * t]); } B.stem(p, H * .011, H * .003, mul(bark, .35 + .4 * R()));
    }
    for (let k = 0; k < stems; k++) { const x0 = (k - (stems - 1) / 2) * W * .07, p = []; for (let i = 0; i <= 8; i++) p.push([x0 * (1 + i * .35) + noise1(i * .7, seed + k) * .035 * W, H * .82 * i / 8, 0]); B.stem(p, H * .022 + .015, H * .004, mul(bark, .6 + .4 * R())); }
    lobes.sort((a, b) => a[2] - b[2]);
    for (const [lx, ly, lz, r, li, hue] of lobes) {
      const cc = mix3(leafA, leafB, hue * hue), cnt = (opt.n || 330) * (r / W * 4.4) ** 2 | 0;
      for (let i = 0; i < cnt; i++) {
        const u = R() * 2 - 1, a = R() * TAU, k = sqrt(1 - u * u), rr = r * (.55 + .55 * sqrt(R())), x = lx + cos(a) * k * rr * 1.12, y = ly + u * rr * .8, z = lz + sin(a) * k * rr; if (y < .03) continue;
        const l = li * (.20 + .55 * (u * .5 + .5) ** 1.3 + .45 * clamp((y - base) / (H - base))) * (.7 + .6 * R()) * (z < lz ? .55 : 1), t = R() * TAU, s = leaf * (.55 + R() * .8), w = .3 + R() * .5, dx = cos(t) * s, dy = sin(t) * s, c = mix3(mul(cc, l), mul(leafB, l), R() * .25);
        B.quad([x - dx, y - dy, z], [x + dy * w, y - dx * w, z], [x + dx, y + dy, z], [x - dy * w, y + dx * w, z], mul(c, 1.15), mul(c, .85));
      }
    }
    return B;
  }
  function grass(seed, H, W, cA, cB, n, lean = .5) {
    const B = builder(), R = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = (R() + R() + R() - 1.5) / 1.5 * W * .42, h = H * (.35 + .62 * R()) * (1 - .5 * abs(x) / (W * .5)), l = (R() - .5) * lean + x * .5, w = .007 + R() * .009;
      const c = mul(mix3(cA, cB, R()), .55 + R() * .75), z = R() * .3;
      let px = x, py = 0;
      for (let j = 0; j < 4; j++) {
        const t = (j + 1) / 4, nx = x + l * t * t, ny = h * (t - .28 * t * t * abs(l)), wa = w * (1 - j / 4), wb = w * (1 - t);
        B.quad([px - wa, py, z], [px + wa, py, z], [nx + wb, ny, z], [nx - wb, ny, z], mul(c, .28 + .8 * j / 4), mul(c, .28 + .8 * t));
        px = nx; py = ny;
      }
      if (R() < .18) for (let m = 0; m < 5; m++) { const s = .012 + R() * .015; B.tri([px - s, py - m * .03, z], [px + s, py - m * .03 + .01, z], [px, py + .04 - m * .03, z], mul(cB, 1.15)); }
    }
    return B;
  }
  function bracken(seed, H, W, cA, cB) {
    const B = builder(), R = rng(seed);
    for (let i = 0; i < 46; i++) {
      const a = (R() - .5) * 2.5, len = H * (.65 + R() * .5), x0 = (R() - .5) * W * .3, c = mix3(cA, cB, R()), z = R(), li = .5 + R() * .6; let px = x0, py = 0;
      for (let j = 1; j <= 16; j++) {
        const t = j / 16, nx = x0 + sin(a) * len * t * .95, ny = cos(a * t * 1.1) * len * t * .85;
        B.stem([[px, py, z], [nx, ny, z]], .012, .008, mul(c, .5));
        if (t > .25) for (const sd of [-1, 1]) {
          const l = .2 * (1.15 - t) * (.8 + R() * .5), lc = mul(c, li * (.35 + .9 * ny / H));
          B.tri([nx, ny - .015, z], [nx, ny + .018, z], [nx + sd * l * cos(a * .5), ny - l * .35 + sd * l * -sin(a) * .5, z], lc, lc, mul(lc, 1.3));
        }
        px = nx; py = ny;
      }
    }
    return B;
  }

  // atlas cells: x, y, w, h in pixels, size in metres, average colour behind the cut-out
  const D = [];
  const add = (px, py, pw, ph, H, bg, make) => { D.push({ px, py, pw, ph, H, W: H * pw / ph, bg, make }); return D.length - 1; };
  const kinds = { spruce: [], pole: [], leafy: [], shrub: [], bracken: [], grass: [], young: [] };
  const G = [.05, .085, .042];
  kinds.spruce.push(add(0, 1024, 512, 1024, 19, [.03, .045, .027], () => spruce(11, 18.6, 3.9, 1.2, G)));
  kinds.spruce.push(add(512, 1024, 512, 1024, 22, [.03, .042, .027], () => spruce(23, 21.6, 4.3, 2.6, [.045, .075, .042])));
  kinds.spruce.push(add(1024, 1024, 512, 1024, 16, [.034, .05, .027], () => spruce(35, 15.7, 3.5, .5, [.058, .095, .042])));
  kinds.pole.push(add(1536, 1024, 512, 1024, 21, [.055, .055, .046], () => pole(41, 20.6, 3)));
  kinds.pole.push(add(2048, 1024, 512, 1024, 22, [.055, .055, .046], () => pole(52, 21.6, 3.2)));
  kinds.pole.push(add(2560, 1024, 512, 1024, 20, [.055, .055, .046], () => pole(66, 19.6, 2.8)));
  kinds.young.push(add(3072, 1024, 512, 1024, 7, [.045, .07, .035], () => { const B = spruce(77, 15.6, 3.7, .2, [.055, .095, .045]); B.pos = B.pos.map(v => v * .435); return B; }));
  kinds.leafy.push(add(3584, 1024, 512, 1024, 11, [.10, .13, .035], () => broadleaf(83, 10.8, 5.0, [.12, .17, .035], [.30, .24, .04], { trunk: .22, leaf: .075, lobes: 34, n: 420, bark: [.34, .33, .30] })));
  kinds.leafy.push(add(0, 0, 768, 1024, 9, [.08, .12, .03], () => broadleaf(91, 8.8, 6.3, [.09, .15, .035], [.17, .20, .045], { trunk: .16, leaf: .075, stems: 2, lobes: 34, n: 420 })));
  kinds.leafy.push(add(768, 0, 768, 1024, 8, [.25, .14, .03], () => broadleaf(107, 7.8, 5.5, [.36, .20, .03], [.30, .10, .02], { trunk: .16, leaf: .068, stems: 2, lobes: 28, n: 420 })));
  kinds.leafy.push(add(1536, 0, 768, 1024, 7.5, [.13, .15, .04], () => broadleaf(113, 7.3, 5.2, [.14, .18, .04], [.30, .21, .035], { trunk: .12, leaf: .062, stems: 3, lobes: 30, n: 420 })));
  kinds.shrub.push(add(2304, 0, 896, 512, 2, [.07, .10, .03], () => broadleaf(127, 1.85, 3.2, [.085, .12, .03], [.13, .16, .04], { trunk: .02, leaf: .034, stems: 5, lobes: 30, n: 420 })));
  kinds.shrub.push(add(2304, 512, 896, 512, 1.8, [.09, .09, .03], () => broadleaf(131, 1.65, 2.9, [.11, .12, .035], [.21, .125, .035], { trunk: .02, leaf: .030, stems: 5, lobes: 30, n: 420 })));
  kinds.bracken.push(add(3200, 0, 896, 512, 1.15, [.12, .07, .022], () => bracken(139, 1.05, 1.9, [.24, .12, .03], [.13, .12, .03])));
  kinds.grass.push(add(3200, 512, 448, 512, .95, [.12, .11, .045], () => grass(151, .9, .82, [.24, .19, .085], [.13, .15, .045], 260)));
  kinds.grass.push(add(3648, 512, 448, 512, .8, [.09, .11, .035], () => grass(163, .74, .7, [.1, .14, .035], [.24, .2, .08], 260, .8)));

  function bake(renderer) {
    const atlas = new THREE.WebGLRenderTarget(AW, AH, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 });
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, vertexShader: 'attribute vec3 col; varying vec3 c; void main(){c=col; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 c; void main(){gl_FragColor=vec4(sqrt(c),1.);}'
    });
    const copy = fsPass('uniform sampler2D t; varying vec2 vUv; void main(){gl_FragColor=texture2D(t,vUv);}', { t: { value: null } });
    const auto = renderer.autoClear; renderer.autoClear = false;
    atlas.texture.generateMipmaps = false;
    D.forEach((d, i) => {
      const B = d.make(), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3)); g.setAttribute('col', new THREE.Float32BufferAttribute(B.col, 3));
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m);
      const cam = new THREE.OrthographicCamera(-d.W / 2, d.W / 2, d.H, 0, -40, 40);
      const rt = new THREE.WebGLRenderTarget(d.pw, d.ph, { samples: 4 });
      renderer.setRenderTarget(rt); renderer.setClearColor(new THREE.Color(...d.bg.map(Math.sqrt)), 0); renderer.clear(); renderer.render(s, cam);
      copy.u.t.value = rt.texture; atlas.viewport.set(d.px, d.py, d.pw, d.ph); atlas.scissor.set(d.px, d.py, d.pw, d.ph); atlas.scissorTest = true;
      if (i === D.length - 1) atlas.texture.generateMipmaps = true;
      copy.render(renderer, atlas);
      renderer.setRenderTarget(null); rt.dispose(); g.dispose(); d.make = null;
    });
    renderer.autoClear = auto; mat.dispose();
    atlas.viewport.set(0, 0, AW, AH); atlas.scissorTest = false;
    return atlas.texture;
  }
  return { bake, kinds, defs: D, AW, AH };
})();
