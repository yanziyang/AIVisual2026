// The room around the farm: an oak frame on a table by a window, everything behind it out of focus.
const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material(`in vec3 position; uniform mat4 uInv; out vec3 vD; void main() { vec4 a = uInv * vec4(position.xy, 1., 1.); vD = a.xyz / a.w - uCam; gl_Position = vec4(position.xy, 1., 1.); }`, `
in vec3 vD;
float blob(vec2 p, vec2 c, vec2 r, float s) { p = (p - c) / r; return smoothstep(1. + s, 1. - s, length(p)); }
float box(vec2 p, vec2 c, vec2 r, float s) { p = abs(p - c) - r; return smoothstep(s, -s, p.x) * smoothstep(s, -s, p.y); }
void main() {
  vec3 d = normalize(vD); vec3 h = uCam + d * ((-620. - uCam.z) / min(d.z, -.05)); vec2 p = (h.xy - vec2(uCam.x * .35, 0.)) / 100.;
  vec3 c = mix(vec3(.34, .30, .25), vec3(.50, .46, .39), smoothstep(-4.5, 5., p.y - p.x * .35));                    // plaster wall, brighter towards the window
  float w = box(p + vec2(p.y * .32, 0.), vec2(-1.25, 1.5), vec2(.62, 1.5), .28) + box(p + vec2(p.y * .32, 0.), vec2(.55, 1.5), vec2(.62, 1.5), .28); c += vec3(.62, .50, .34) * w * .8;          // sunlight falling on it
  float leaf = 0.; for (int i = 0; i < 9; i++) { float a = float(i), t = a * .7 - 2.7; vec2 q = vec2(3.25, -.2) + vec2(sin(t), cos(t) * 1.1 + .7) * (.95 + .35 * sin(a * 2.3)); vec2 e = p - q; float r = t * .8; e = mat2(cos(r), sin(r), -sin(r), cos(r)) * e; leaf = max(leaf, smoothstep(1.25, .45, length(e / vec2(.30, .85))) * (.7 + .3 * sin(a * 5.))); }
  c = mix(c, vec3(.13, .20, .08) + vec3(.10, .12, .04) * p.y * .3, leaf * .86); c = mix(c, vec3(.40, .25, .17), box(p, vec2(3.25, -2.3), vec2(.62, .95), .3) * .9);                  // plant, far out of focus
  c = mix(c, vec3(.17, .13, .10), box(p, vec2(-3.7, -2.2), vec2(.75, 1.2), .4) * .75); c = mix(c, vec3(.30, .16, .10), box(p, vec2(-3.5, -.75), vec2(1.0, .2), .25) * .6);
  o = vec4(film(c * 1.45), 1.);
}`, { uInv: { value: new THREE.Matrix4() } }, { depthTest: false, depthWrite: false })); bg.frustumCulled = false; bg.renderOrder = -10; scene.add(bg);

const FR = 11, TABLE = YB - FR - 5;                  // frame thickness, table height
const woodMat = material(`in vec3 position, normal, aAxis; out vec3 vP, vN, vA; void main() { vP = (modelMatrix * vec4(position, 1.)).xyz; vN = mat3(modelMatrix) * normal; vA = aAxis; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`, `
in vec3 vP, vN, vA; float N(vec3 p) { return textureLod(uGrainF, p, 0.).a; }
void main() {
  vec3 n = normalize(vN), v = normalize(uCam - vP); vec3 q = vA.x > .5 ? vP : vP.yxz; float px = length(uCam - vP) * uPx, near = smoothstep(.5, .1, px);
  float warp = N(q * vec3(.0012, .009, .009)) * 9. + q.y * .10 + q.z * .16, ring = fract(warp * 1.35), line = smoothstep(0., .75, ring) * smoothstep(1., .9, ring), fib = N(q * vec3(.004, .16, .16)), pore = smoothstep(.60, .74, N(q * vec3(.010, .33, .33))) * near;
  vec3 c = mix(vec3(.50, .31, .155), vec3(.33, .175, .075), line * .75) * (.72 + .55 * fib); c *= 1. - .45 * pore; n = normalize(n + (fib - .5) * .10);
  float key = max(dot(n, uL), 0.), inner = 1.; if (abs(vP.x) < ${-XL}. && vP.y < ${AIR}. && vP.y > ${YB}.) inner = .5; float ao = (.55 + .45 * smoothstep(${TABLE}., ${TABLE}. + 26., vP.y)) * mix(inner, 1., smoothstep(-1., 5., vP.z)); vec3 h = normalize(uL + v); float fr = .04 + .96 * pow(1. - max(dot(n, v), 0.), 5.);
  vec3 col = c * (KEY * key * .62 * (vP.z < -1. && inner < 1. ? .35 : 1.) + ambient(n) * ao) + env(reflect(-v, n), .55) * fr * .55 * ao + KEY * pow(max(dot(n, h), 0.), 26.) * .05; o = vec4(film(col), 1.);
}`);
function bar(x0, x1, y0, y1, z0, z1, horizontal, r = 1.3) {   // rounded bar
  const w = x1 - x0, h = y1 - y0, s = new THREE.Shape(), a = horizontal ? h : w, d = z1 - z0; s.moveTo(-a / 2 + r, -d / 2); for (const [sx, sy, t] of [[1, -1, -1.5708], [1, 1, 0], [-1, 1, 1.5708], [-1, -1, 3.1416]]) s.absarc(sx * (a / 2 - r), sy * (d / 2 - r), r, t, t + 1.5708);
  const g = new THREE.ExtrudeGeometry(s, { depth: horizontal ? w : h, bevelEnabled: false, curveSegments: 5 }), p = g.attributes.position, n = g.attributes.normal, ax = new Float32Array(p.count * 3), L = horizontal ? w : h;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i), q = p.getY(i), l = p.getZ(i) - L / 2, nu = n.getX(i), nq = n.getY(i), nl = n.getZ(i), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2; if (horizontal) { p.setXYZ(i, cx + l, cy + u, cz + q); n.setXYZ(i, nl, nu, nq); ax[i * 3] = 1; } else { p.setXYZ(i, cx + u, cy + l, cz + q); n.setXYZ(i, nu, nl, nq); } }
  const pos = p.array, nn = n.array; for (let i = 0; i < p.count; i += 3) { const [A, B, C] = [0, 1, 2].map(k => new THREE.Vector3(pos[(i + k) * 3], pos[(i + k) * 3 + 1], pos[(i + k) * 3 + 2])), f = B.sub(A).cross(C.sub(A)); if (f.x * nn[i * 3] + f.y * nn[i * 3 + 1] + f.z * nn[i * 3 + 2] < 0) for (let k = 0; k < 3; k++) { [pos[(i + 1) * 3 + k], pos[(i + 2) * 3 + k]] = [pos[(i + 2) * 3 + k], pos[(i + 1) * 3 + k]]; [nn[(i + 1) * 3 + k], nn[(i + 2) * 3 + k]] = [nn[(i + 2) * 3 + k], nn[(i + 1) * 3 + k]]; } }
  g.setAttribute('aAxis', new THREE.BufferAttribute(ax, 3)); g.deleteAttribute('uv'); const m = new THREE.Mesh(g, woodMat); m.renderOrder = 0; scene.add(m);
}
{ const R = -XL, z0 = -DEPTH - 7, z1 = 7; bar(-R - FR, R + FR, YB - FR, YB, z0, z1, true); bar(-R - FR, R + FR, AIR, AIR + FR - 2, z0, z1, true); bar(-R - FR, -R, YB, AIR, z0, z1 - .4, false); bar(R, R + FR, YB, AIR, z0, z1 - .4, false); for (const s of [-1, 1]) bar(s * (R - 14) - 16, s * (R - 14) + 16, TABLE, YB - FR, z0 - 16, z1 + 14, true, 2); }
const table = new THREE.Mesh(new THREE.PlaneGeometry(2600, 1300), material(`in vec3 position; out vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`, `
in vec3 vP; float N(vec3 p) { return textureLod(uGrainF, p, 0.).a; }
void main() {
  vec3 v = normalize(uCam - vP); float w = N(vec3(vP.x * .0006, vP.z * .004, .2)), f = N(vec3(vP.x * .0016, vP.z * .05, .6)), blur = smoothstep(20., -260., vP.z); vec3 c = mix(vec3(.30, .19, .115), vec3(.20, .115, .06), w * (1. - blur * .7)) * (.78 + .44 * mix(f, .5, blur));
  vec2 q = vec2(max(abs(vP.x + (vP.z + 5.) * -.0) - ${-XL + FR}., 0.), 0.); float under = smoothstep(26., -2., vP.z) * smoothstep(-150., -14., vP.z + max(0., -vP.z - 17.) * .2), e = smoothstep(44., 0., q.x); float sh = 1. - .80 * under * e; float throwS = smoothstep(70., 0., max(abs(vP.x - 46. - (-vP.z) * .55) - ${-XL}., 0.)) * smoothstep(-230., -20., vP.z) * smoothstep(0., -14., vP.z); sh *= 1. - .5 * throwS;
  vec3 col = c * (KEY * .42 * sh + ambient(vec3(0, 1, 0)) * (.45 + .55 * sh)); float fr = .04 + .5 * pow(1. - max(v.y, 0.), 4.); vec3 r = reflect(-v, vec3(0, 1, 0)); float t = (-6. - vP.z) / min(r.z, -.02); vec3 h = vP + r * t; float inF = step(vP.z, 40.) * smoothstep(${-XL + FR + 6}., ${-XL + FR - 6}., abs(h.x)) * smoothstep(${AIR + FR}. + 6., ${AIR}., h.y) * step(0., vP.z + 12.); vec3 rc = mix(vec3(.50, .46, .40), vec3(.34, .22, .12), inF); col += rc * fr * .55;
  col = mix(col, vec3(.50, .45, .375), smoothstep(-60., -520., vP.z)); o = vec4(film(col), 1.);
}`)); table.rotation.x = -Math.PI / 2; table.position.set(0, TABLE, -330); table.frustumCulled = false; table.renderOrder = -1; scene.add(table);

// The front pane: faint reflections of the window, a little dust and a few smudges. It clears as the camera comes close
const glass = new THREE.Mesh(new THREE.PlaneGeometry(W, SOIL + AIR), material(`in vec3 position; out vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`, `
in vec3 vP; uniform float uNear;
void main() { vec3 d = normalize(vP - uCam), r = reflect(d, vec3(0, 0, 1)); float fr = .035 + .965 * pow(1. - abs(d.z), 5.); vec2 q = vP.xy; float band = smoothstep(.0, 26., q.x + q.y * .55 + 128.) * smoothstep(64., 34., q.x + q.y * .55 + 128.) + .55 * smoothstep(.0, 9., q.x + q.y * .55 + 52.) * smoothstep(24., 13., q.x + q.y * .55 + 52.);
  float smudge = textureLod(uGrainF, vec3(q * .0045, .4), 0.).a, dust = smoothstep(.93, 1., textureLod(uGrainF, vec3(q * .051, .1), 0.).g) * smoothstep(.8, 1., textureLod(uGrainF, vec3(q * .051, .1), 0.).r); vec3 c = env(r, .6) * fr * .9 + vec3(1., .98, .94) * (band * (.028 + .03 * smoothstep(.45, .6, smudge)) * smoothstep(-110., 40., q.y)) + dust * .05; o = vec4(c * uNear, 0.); }`, { uNear: { value: 1 } }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })); glass.position.set(0, (AIR - SOIL) / 2, .4); glass.renderOrder = 20; scene.add(glass);
