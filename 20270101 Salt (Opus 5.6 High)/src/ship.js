// A three-masted ship, 36 m long, bow along +x. Hull lofted from sections, every rope a thin cylinder. Used life-size, and once more inside the bottle.
import * as THREE from 'three';
import { textured, U } from './stage.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), sm = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); }, mix = (a, b, t) => a + (b - a) * t;
export function merged(list) { // many small geometries -> one
  const gs = list.map((g) => (g.index ? g.toNonIndexed() : g)), n = gs.reduce((s, g) => s + g.attributes.position.count, 0), p = new Float32Array(3 * n), q = new Float32Array(3 * n), u = new Float32Array(2 * n); let i = 0;
  for (const g of gs) { if (!g.attributes.normal) g.computeVertexNormals(); p.set(g.attributes.position.array, 3 * i); q.set(g.attributes.normal.array, 3 * i); if (g.attributes.uv) u.set(g.attributes.uv.array, 2 * i); i += g.attributes.position.count; }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(q, 3)); o.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return o;
}
export function rod(a, b, r0, r1 = r0, sides = 5) { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), sides, 1, sides < 5); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }
export function patch(nu, nv, f) { const P = [], T = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); P.push(p.x, p.y, p.z); T.push(i / nu, j / nv); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }

const L = 34, rail = (x) => 2.5 + 1.5 * ((x + 1) / 17) ** 2 * (x > 0 ? 1 : .55) + .75 * (1 - sm(-10.2, -9.6, x)), deckAt = (x) => rail(x) - 1;
const beam = (s) => 4.1 * (s < .4 ? mix(.72, 1, sm(0, .4, s)) : s < .55 ? 1 : Math.pow(Math.max(0, 1 - Math.pow((s - .55) / .45, 2.3)), .8));
function hullPoint(s, v, side) { const x = -17 + L * s, k = mix(-3.1, rail(x), v), fine = 1 + 2.2 * sm(.6, 1, s) + 1.3 * (1 - sm(0, .25, s)), y = Math.max(k, -3.1 + 2.2 * (1 - sm(0, .2, s)) + 2.6 * sm(.86, 1, s)); return V(x + sm(.75, 1, s) * 1.9 * v * v, y, side * (beam(s) * Math.pow(Math.sin(Math.min(1, v * 1.28) * Math.PI / 2), .62 * fine) * (1 - .05 * sm(.75, 1, v)) + .05)); }

export function makeShip({ storm = false, glow = null } = {}) {
  const ship = new THREE.Group(), std = (o) => new THREE.MeshStandardMaterial(o), add = (geo, m, name) => { const x = new THREE.Mesh(geo, m); x.name = name; x.castShadow = x.receiveShadow = true; ship.add(x); return x; };
  const hull = textured(std({ color: '#ffffff', roughness: .6, side: THREE.DoubleSide }), 'hull', `
    float x = P.x, r = 2.5 + 1.5 * pow((x + 1.) / 17., 2.) * (x > 0. ? 1. : .55) + .75 * (1. - smoothstep(-10.2, -9.6, x)), y = P.y - r, g = fbm(P * vec3(.7, 6., .7));
    vec3 black = vec3(.018, .017, .018), white = vec3(.62, .58, .49), copper = vec3(.16, .075, .045);
    float band = smoothstep(-1.72, -1.69, y) * (1. - smoothstep(-.86, -.83, y)); C = mix(black, white, band); float port = step(abs(fract(x / 2.1) - .5), .17) * step(abs(y + 1.28), .28) * step(abs(x + .5), 13.5); C = mix(C, vec3(.012), port * .97);
    C = mix(C, vec3(.3, .17, .07), smoothstep(-.1, -.06, y)); C = mix(copper * (.6 + .8 * g), C, smoothstep(-.05, .05, P.y)); float seam = smoothstep(.0, .09, abs(fract(P.y * 3.4) - .5) * .5); C *= (.72 + .5 * g) * mix(.75, 1., seam); R = .5 + .3 * g; B = .012 * seam;`);
  const skins = [-1, 1].map((side) => { const g = patch(70, 20, (u, v) => hullPoint(u, v, side)); if (side > 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.computeVertexNormals(); } return g; });
  add(merged(skins), hull, 'hull'); add(patch(8, 20, (u, v) => { const a = hullPoint(0, v, 1); return V(a.x, a.y, mix(-a.z, a.z, u)); }), hull, 'transom');
  const wood = (c, rough = .75) => textured(std({ color: c, roughness: rough, side: THREE.DoubleSide }), 'plank', 'float g = fbm(P * vec3(1.2, 9., 9.)), s = smoothstep(.0, .1, abs(fract(P.z * 5.) - .5)); C *= (.6 + .8 * g) * mix(.5, 1., s); R += .15 * (g - .5);');
  const deck = []; deck.push(patch(70, 4, (u, v) => { const s = .004 + .985 * u, a = hullPoint(s, .8, 1); return V(-17 + L * s + sm(.75, 1, s) * 1.2, deckAt(-17 + L * s), mix(-a.z, a.z, v)); }));
  const box = (x, y, z, w, h, d) => deck.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z)); box(3.6, deckAt(3.6) + .4, 0, 2.4, .8, 2.2); box(-5.2, deckAt(-5.2) + .9, 0, 3.4, 1.9, 2.8); box(-13.5, deckAt(-13.5) + .5, 0, 1.6, 1, 1.4); add(merged(deck), wood('#8d6b45'), 'deck');
  const spar = [], rope = [], sails = [], R = (a, b, r = .032) => rope.push(rod(a, b, r, r, 3)), yaw = storm ? .5 : .3, c = Math.cos(yaw), s0 = Math.sin(yaw);
  const masts = [{ x: 8.8, h: 23.5, k: .94 }, { x: -1.2, h: 26.5, k: 1.05 }, { x: -10.6, h: 20.5, k: .76 }], stage = [.27, .33, .22, .16];
  masts.forEach(({ x, h, k }, n) => {
    const y0 = deckAt(x), tip = V(x - h * .035, y0 + h, 0), at = (f) => V(x, y0 - .5, 0).lerp(tip, f); spar.push(rod(at(0), at(.55), .34 * k, .26 * k, 9), rod(at(.5), at(1), .2 * k, .07, 7)); for (const f of [.45, .76]) spar.push(new THREE.CylinderGeometry(.9 * k, .55 * k, .16, 8).translate(...at(f).toArray()));
    let f = .15; const widths = [12.4, 11.2, 8.8, 6.6, 4.6].map((w) => w * k), yard = (q, w) => { const a = at(q), e = V(s0, 0, c).multiplyScalar(w / 2); a.x += .35; spar.push(rod(a.clone().sub(e), a.clone().add(e), .05, .05, 5), rod(a.clone().addScaledVector(e, -.55), a.clone().addScaledVector(e, .55), .13 * k, .13 * k, 6)); for (const q2 of [-1, 1]) R(a.clone().addScaledVector(e, q2 * .97), at(Math.min(1, q + .16)), .02); return [a, e]; };
    const sheets = []; let low = yard(f, widths[0]);
    stage.forEach((d, i) => {
      f += d * .82; const high = yard(f, widths[i + 1]), set = storm ? i === 1 && n < 2 : !(n === 2 && i === 0);
      if (set) { const g = patch(14, 12, (u, v) => { const w = u * 2 - 1, a = low[0].clone().addScaledVector(low[1], w * .95), b = high[0].clone().addScaledVector(high[1], w * .9), p = a.lerp(b, v), H = high[0].y - low[0].y, belly = (storm ? .2 : .25) * H * Math.pow(Math.sin(Math.PI * Math.pow(v * .96 + .02, .8)), .75) * Math.pow(Math.cos(w * Math.PI / 2 * .93), .7); p.x += c * belly + .1; p.z -= s0 * belly; p.y += (1 - v) ** 3 * .16 * H * (1 - w * w); return p; }); sails.push(g); }
      else spar.push(rod(high[0].clone().addScaledVector(high[1], -.8).add(V(.12, .16, 0)), high[0].clone().addScaledVector(high[1], .8).add(V(.12, .16, 0)), .17, .17, 6)); // furled
      low = high; });
    for (const side of [-1, 1]) for (let i = 0; i < 6; i++) { const X = x - .4 - i * .62, s = (X + 17) / L, foot = V(X, rail(X) - .1, side * (beam(s) + .12)); R(foot, at(.45)); if (i % 2 === 0) R(foot, at(.76), .024); }
    for (const side of [-1, 1]) for (let j = 1; j < 15; j++) { const q = j / 15.5, pt = (i) => { const X = x - .4 - i * .62; return V(X, rail(X) - .1, side * (beam((X + 17) / L) + .12)).lerp(at(.45), q); }; R(pt(0), pt(5), .014); }
  });
  const nose = V(24.5, 6.9, 0), heel = V(13.5, 3.6, 0); spar.push(rod(heel, nose, .28, .09, 8)); const fm = (f) => V(8.8 - 23.5 * .035 * f, deckAt(8.8) + 23.5 * f, 0), jib = [[.98, 1], [.8, .8], [.62, .52], [.45, .25]];
  jib.forEach(([a, b], i) => { const head = fm(a), tack = heel.clone().lerp(nose, b); R(head, tack, .028); if (i < 3 && (!storm || i === 2)) { const clew = V(10.6 + i * .4, 5.2 - i * .3, .9); sails.push(patch(8, 12, (u, v) => { const luff = tack.clone().lerp(head, .04 + v * .84), leech = clew.clone().lerp(head, .04 + v * .84), p = luff.lerp(leech, u); p.z += .9 * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v + .15)) * (1 - v * .6); return p; })); } });
  const mz = (f) => V(-10.6 - 20.5 * .035 * f, deckAt(-10.6) + 20.5 * f, 0), g0 = mz(.5), g1 = V(-17.8, g0.y + 2.9, 1.2), b0 = mz(.13), b1 = V(-20, b0.y + .5, 1.7); spar.push(rod(g0, g1, .12, .07, 6), rod(b0, b1, .15, .09, 6)); if (!storm) sails.push(patch(10, 10, (u, v) => { const p = b0.clone().lerp(b1, u).lerp(g0.clone().lerp(g1, u), v); p.z += .8 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v); return p; }));
  for (const [a, b] of [[fm(.98), V(-1.2, deckAt(-1) + 20, 0)], [V(-2.1, deckAt(-1) + 26, 0), fm(.76)], [V(-1.7, deckAt(-1) + 12, 0), V(8.5, deckAt(8), 0)], [mz(.96), V(-1.8, deckAt(-1) + 15, 0)], [mz(.96), V(-17, rail(-17), 0)]]) R(a, b, .03);
  add(merged(spar), wood('#7a5230', .55), 'spars'); add(merged(rope), std({ color: '#2b231b', roughness: .95 }), 'ropes');
  const cloth = textured(std({ color: storm ? '#8d8a80' : '#efe6d2', roughness: .9, side: THREE.DoubleSide }), 'sail', 'float s = smoothstep(.0, .035, abs(fract(P.z * 1.25 + .1 * P.x) - .5)), g = fbm(P * 1.3); C *= (.84 + .28 * g) * mix(.82, 1., s); R = .9;'), old = cloth.onBeforeCompile, back = glow ?? { value: new THREE.Vector3() };
  cloth.onBeforeCompile = (p, r) => { old.call(cloth, p, r); Object.assign(p.uniforms, { uBack: back, uSunS: U.uSun }); p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uBack, uSunS;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uBack * pow(max(dot(-normal, normalize((viewMatrix * vec4(uSunS, 0.)).xyz)), 0.), .7);'); };
  add(merged(sails), cloth, 'sails');
  const lamps = [V(-17.6, 5.6, 0), V(-2, 5.2, 1.2)].map((p) => { const m = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 6, 1.6) })); m.position.copy(p); m.name = 'lantern'; ship.add(m); return m; }); ship.userData = { lamps, back };
  return ship;
}
