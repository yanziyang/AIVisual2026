// Draws the soil. For each pixel a ray enters at the glass and steps through the grid until it meets soil, so tunnels are really hollow.
const soilMat = material(`in vec3 position; out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `
in vec3 vP; uniform mat4 uVP;
float gLod; float amp; vec3 off;
const mat3 TURN = mat3(.4597, .6278, -.6282, -.8101, .5863, -.0069, .3640, .5121, .7780);   // tilted, so the glass never cuts the repeating block the same way twice
vec4 grain(vec3 p) { return textureLod(uGrain, TURN * (p + off) / ${grainMM}., gLod); }
float F(vec3 p) { float f = (.5 - textureLod(uSoil, uvw(p), 0.).r) * 1.05; if (f > .24) return f - .05; return f - (grain(p).r - .62) * amp; }
float Q(vec3 p) { float f = (.5 - textureLod(uSoil, uvw(p), 0.).r) * 1.05; if (f > .24) return f - .05; return f - (textureLod(uGrainF, TURN * (p + off) / ${grainMM}., gLod).r - .62) * amp; }
vec3 pal(float i) { return i < 1. ? vec3(.205, .135, .080) : i < 2. ? vec3(.560, .375, .185) : i < 3. ? vec3(.430, .205, .085) : i < 4. ? vec3(.600, .455, .270) : vec3(.300, .205, .125); }
vec3 strata(vec3 p) {                         // layers laid down one over another, with uneven borders
  float a = textureLod(uGrainF, vec3(p.x * .0041, p.z * .004, .3), 0.).a, b = textureLod(uGrainF, vec3(p.x, p.y * .6, p.z) * .021, 0.).a, h = p.y + (a - .5) * 34. + (b - .5) * 7. + p.x * .022;
  float w = 1.4; vec3 c = pal(0.); c = mix(c, pal(1.), smoothstep(-9. + w, -9. - w, h)); c = mix(c, pal(2.), smoothstep(-37. + w, -37. - w, h)); c = mix(c, pal(3.), smoothstep(-50. + w, -50. - w, h)); c = mix(c, pal(1.) * .93, smoothstep(-74., -77., h)); c = mix(c, pal(4.), smoothstep(-87. + w * 2., -87. - w * 2., h));
  return c * (.74 + .54 * b);
}
void main() {
  vec3 d = normalize(vP - uCam), p = vP; off = textureLod(uGrainF, vec3(vP.xy * .0037, .5), 0.).aga * vec3(9., 0., 7.); float dist = length(vP - uCam), px = dist * uPx; gLod = max(0., log2(px * ${(GR / grainMM).toFixed(4)}) + .1); amp = .30 * smoothstep(3.2, .8, gLod);
  float t = 0., tmax = -${DEPTH}. / d.z, f = (.5 - textureLod(uSoil, uvw(p), 0.).r) * 1.05; vec4 g = vec4(0); if (f < .13) { g = grain(p); f -= (g.r - .62) * amp; } bool glass = f < 0., hit = glass;
  if (!glass) for (int i = 0; i < 44; i++) {
    t += f > .37 && occAt(p) < .004 ? 1.5 : max(f * .86, .035); if (t > tmax) break; p = vP + d * t; f = Q(p); if (f < .012) { hit = true; if (f < -.03) { t += f * .8; p = vP + d * t; } break; }
  }
  if (!hit && (t > tmax || p.z < -9.9)) discard;
  if (!glass) g = grain(p); float m0 = textureLod(uSoil, uvw(p - vec3(0, 0, .2)), 0.).g, m = m0; if (m0 < .55 && p.y > -6.) { vec3 fz = textureLod(uGrainF, p * .13, 0.).aga - .5; m = min(.5, textureLod(uSoil, uvw(p + fz * vec3(2.4, 1.6, 0.) + vec3((g.g - .5) * .7, (g.r - .5) * .5, -.2)), 0.).g); }
  vec4 g2 = textureLod(uGrain, TURN * p / ${grainMM}. * 3.7 + .3, gLod + 1.9);
  float stone = 0., rim = 1.; vec3 round_ = vec3(0.);
  if (m0 > .52) {                             // stones: a softened, slightly uneven outline, and shading as if rounded
    vec3 w = p - vec3(0, 0, .2) + (textureLod(uGrainF, p * .19, 0.).aga - .5) * vec3(1.5, 1.5, 0.); vec2 q = vec2(.75, 0.);
    float a = textureLod(uSoil, uvw(w + q.xyy), 0.).g, b = textureLod(uSoil, uvw(w - q.xyy), 0.).g, c1 = textureLod(uSoil, uvw(w + q.yxy), 0.).g, d1 = textureLod(uSoil, uvw(w - q.yxy), 0.).g, sm = (a + b + c1 + d1 + 2. * m0) / 6.;
    stone = smoothstep(.70, .74, sm); rim = smoothstep(.68, .98, sm); round_ = vec3(b - a, d1 - c1, 0.) * 1.5;
  }
  float spoil = smoothstep(.34, .2, m), e = max(.10, px * .9); vec3 n;
  if (glass) { vec2 q = vec2(e, 0); vec2 dg = vec2(grain(p + q.xyy).r, grain(p + q.yxy).r) - g.r; n = normalize(vec3(-dg * .95 * (1. - stone), 1.)); }
  else { vec2 k = vec2(1, -1); n = normalize(k.xyy * F(p + k.xyy * e) + k.yyx * F(p + k.yyx * e) + k.yxy * F(p + k.yxy * e) + k.xxx * F(p + k.xxx * e)); }
  n = normalize(n + round_ * stone + (g2.rgb - .5) * vec3(.5, .5, .2) * smoothstep(1., -1., gLod - .2) * (1. - stone * .7));
  // colour: layer, then each grain its own shade; dug-out soil is a mix of all layers in little pellets
  vec3 c = strata(p);
  if (spoil > 0.) { vec4 lump = textureLod(uGrain, TURN * p / ${grainMM}. * .32 + .17, max(0., gLod - 1.5)); float l = lump.g * 5.; vec3 mixd = mix(pal(1.) * .92, pal(floor(l)), .55) * (.72 + .5 * lump.r); c = mix(c, mixd, spoil); }
  float id = g.g; c *= mix(vec3(1.), mix(vec3(.55, .50, .46), vec3(1.45, 1.42, 1.34), id), .85); c = mix(c, c * vec3(1.25, .82, .58), smoothstep(.30, .36, id) * smoothstep(.46, .40, id) * .8); c = mix(c, vec3(.74, .70, .62), smoothstep(.93, .95, id) * .45 * (1. - spoil * .5)); c = mix(c, vec3(.060, .045, .040), smoothstep(.085, .065, id) * .8);
  c *= mix(.42 + .34 * g2.g * smoothstep(.1, .5, g2.r), 1.05, smoothstep(.05, .55, g.r)); c *= .9 + .2 * g2.b;
  if (p.y > -13. && !(spoil > .5)) { float veg = textureLod(uGrainF, p * vec3(.09, .11, .3) + .6, 0.).a; c = mix(c, vec3(.05, .032, .02), smoothstep(.66, .7, veg) * smoothstep(-13., -5., p.y) * .7); }
  if (stone > 0.) {
    float v = textureLod(uGrainF, p * .045 + floor(p.x * .02), 0.).a, v2 = textureLod(uGrainF, p * .16, 0.).a; vec4 fine = textureLod(uGrain, TURN * p * .52, max(0., gLod + 1.3));
    vec3 sc = mix(vec3(.30, .28, .26), vec3(.46, .37, .28), smoothstep(.35, .65, v)) * (.55 + .8 * v2) * (.70 + .6 * fine.g); sc = mix(sc, vec3(.09, .08, .075), smoothstep(.86, .90, fine.g) * .7); c = mix(c, sc * mix(.45, 1., rim), stone);
  }
  float damp = texture(uOver, uvw(p).xy).r; c *= mix(1., .50, damp * (1. - stone * .5));
  if (!glass) c *= .78;                       // freshly cut walls are a little damp
  // light: straight from the window through the glass, softened by what is in the way; and soft light from everywhere the glass can see
  float ndl = max(dot(n, uL), 0.), sh = frameShade(p), z = -p.z, ao = 1.;
  if (!glass) {
    float L = min(z / uL.z, 13.), j = hash(gl_FragCoord.xy) * .6 + .5, st = L / 7.; for (int i = 0; i < 7; i++) { vec3 q = p + n * .25 + uL * (float(i) + j) * st; if (q.z > 0.) break; sh *= 1. - smoothstep(.36, .72, textureLod(uSoil, uvw(q), 0.).r); if (sh < .02) break; }
    vec3 o1 = p + n * 1.3 + vec3(0, 0, .5), o2 = p + n * 2.6 + vec3(0, 0, 1.6); ao = (1. - .72 * occAt(o1)) * (1. - .68 * occAt(o2)) * mix(.95, .50, smoothstep(0., 7., z));
  } else ao = .94;
  if (!glass) { sh *= antShade(p + n * .05, .16); ao *= .62 + .38 * antShade(p + n * .1, 1.1); }
  vec3 amb = ambient(n) * ao + (glass ? vec3(0) : vec3(.34, .25, .17) * ao * .6);
  vec3 col = c * (KEY * ndl * sh * .62 + amb);
  vec3 h = normalize(uL - d); float gloss = mix(.05, .9, damp) * (1. - spoil * .6) + step(.93, id) * .5 * (1. - spoil); col += KEY * sh * gloss * .16 * pow(max(dot(n, h), 0.), 48.); col += glass ? vec3(.006) : env(reflect(d, n), .5) * (.02 + .05 * damp) * ao;
  if (uScent > 0.) { float s = texture(uOver, uvw(p).xy).g; col = mix(col, col * vec3(.42, .82, 1.) + vec3(.0, .15, .30) * (.4 + ndl), uScent * sqrt(s) * (glass ? .35 : .75)); }
  o = vec4(film(col), 1.); vec4 cp = uVP * vec4(p, 1.); gl_FragDepth = clamp(cp.z / cp.w * .5 + .5, 0., 1.);
}`, { uVP: { value: new THREE.Matrix4() } });
{
  const g = new THREE.BufferGeometry(), a = -XL, t = AIR; g.setAttribute('position', new THREE.Float32BufferAttribute([-a, YB, 0, a, YB, 0, a, t, 0, -a, t, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new THREE.Mesh(g, soilMat); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
}
