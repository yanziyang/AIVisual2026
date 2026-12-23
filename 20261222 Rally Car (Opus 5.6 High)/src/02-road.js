// The stage: a closed 2.5 km loop, what grows beside it, and the drive around it.
// The whole lap is solved once, so the car's state is a pure function of time and any moment can be replayed exactly.
const Road = (() => {
  const wig = [0, 34, -30, 26, 44, -20, -46, 6, 40, -8, -44, 18, 50, 8, -38, -30, 30, 38, -26, -40, 14, 46, -6, -34, 20, -16];
  const pts = wig.map((w, i) => {
    const a = -i / wig.length * TAU, r = 372 + w + 26 * sin(a * 2 + 1);
    return V3(cos(a) * r * 1.12, 0, sin(a) * r * .92);
  });
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  curve.arcLengthDivisions = 6000;
  const L = floor(curve.getLength()), wrap = i => (i % L + L) % L;
  const F = () => new Float32Array(L);
  const x = F(), y = F(), z = F(), psi = F(), k = F(), slope = F();
  const p = V3();
  for (let i = 0; i < L; i++) {
    curve.getPointAt(i / L, p); x[i] = p.x; z[i] = p.z;
    const a = i / L * TAU;
    y[i] = 5.5 * sin(a * 3 + .4) + 2.6 * sin(a * 8 + 2) + 1.05 * sin(a * 19 + .5) + .32 * sin(a * 41);
  }
  const smooth = (arr, w) => {
    const o = F(); let s = 0;
    for (let j = -w; j <= w; j++) s += arr[wrap(j)];
    for (let i = 0; i < L; i++) { o[i] = s / (2 * w + 1); s += arr[wrap(i + w + 1)] - arr[wrap(i - w)]; }
    return o;
  };
  for (let i = 0; i < L; i++) {
    const a = wrap(i - 1), b = wrap(i + 1);
    psi[i] = atan2(-(x[b] - x[a]), -(z[b] - z[a])); slope[i] = (y[b] - y[a]) / 2;
  }
  for (let i = 0; i < L; i++) {
    let d = psi[wrap(i + 2)] - psi[wrap(i - 2)]; d -= TAU * round(d / TAU); k[i] = d / 4;
  }
  k.set(smooth(k, 4));

  // speed: corner limit, then braking and acceleration limits swept around the loop
  const v = F();
  for (let i = 0; i < L; i++) v[i] = min(38, sqrt(8.2 / max(abs(k[i]), 1e-4)));
  for (let n = 0; n < 2; n++) for (let i = L - 1; i >= 0; i--) v[i] = min(v[i], sqrt(v[wrap(i + 1)] ** 2 + 2 * 7.5));
  for (let n = 0; n < 2; n++) for (let i = 0; i < L; i++) v[i] = min(v[i], sqrt(v[wrap(i - 1)] ** 2 + 2 * max(1.2, 6.2 - v[wrap(i - 1)] * .12)));
  const vs = smooth(v, 5), al = F(), at = F();
  for (let i = 0; i < L; i++) { al[i] = vs[i] * (vs[wrap(i + 1)] - vs[wrap(i - 1)]) / 2; at[i] = vs[i] ** 2 * k[i]; }
  const time = new Float32Array(L + 1);
  for (let i = 0; i < L; i++) time[i + 1] = time[i] + 1 / vs[i];
  const kS = smooth(smooth(k, 9), 9), alS = smooth(al, 8), atS = smooth(at, 8);
  const top = [0, 11, 17.5, 24, 30.5, 45], gear = new Uint8Array(L);
  let g = 5;
  for (let n = 0; n < 2; n++) for (let i = 0; i < L; i++) {
    if (vs[i] > top[g] && g < 5) g++; else if (g > 2 && vs[i] < top[g - 1] - 1.6) g--;
    gear[i] = g;
  }
  // zones along the lap: [end fraction, left, right]; 0 moor, 1 spruce, 2 birch and scrub, 3 tall plantation
  const zones = [
    [.045, 3, 2], [.085, 2, 2], [.135, 0, 1], [.175, 0, 2], [.225, 3, 2], [.275, 2, 2], [.32, 2, 1], [.375, 3, 3],
    [.43, 2, 1], [.47, 0, 2], [.53, 1, 2], [.60, 3, 3], [.645, 2, 2], [.69, 0, 0], [.74, 2, 3], [.80, 3, 3],
    [.85, 2, 2], [.90, 1, 3], [.95, 2, 0], [1.01, 3, 2]];
  const zoneAt = (s, side) => { const f = wrap(floor(s)) / L; for (const q of zones) if (f < q[0]) return q[side < 0 ? 1 : 2]; return 2; };
  const openRaw = F();
  for (let i = 0; i < L; i++) openRaw[i] = [1, .42, .78, .16][zoneAt(i, -1)] * .5 + [1, .42, .78, .16][zoneAt(i, 1)] * .5;
  const open = smooth(smooth(openRaw, 12), 12);

  const at1 = (arr, s) => { s = (s % L + L) % L; const i = floor(s), f = s - i; return arr[i] * (1 - f) + arr[wrap(i + 1)] * f; };
  const atA = (arr, s) => { s = (s % L + L) % L; const i = floor(s), f = s - i; let d = arr[wrap(i + 1)] - arr[i]; d -= TAU * round(d / TAU); return arr[i] + d * f; };
  const at3 = (s, o) => o.set(at1(x, s), at1(y, s), at1(z, s));

  // ground height at lateral distance u (right positive) from the centre line
  const HALF = 2.35;
  const profile = (s, u) => {
    const a = abs(u), sd = sign(u) || 1, h = at1(y, s);
    const bank = (noise1(s * .017 + sd * 40, 3) * .9 + .55) * (zoneAt(s, sd) === 0 ? .4 : 1.15);
    return h - .022 * min(a, HALF) - .2 * sstep(HALF, HALF + 1.1, a) + bank * sstep(HALF + 1.2, HALF + 7, a)
      + .09 * noise1(s * .33 + u * 1.7, 5) * sstep(HALF, HALF + 1.5, a) + noise2(s * .03, u * .05) * 1.6 * sstep(9, 30, a);
  };

  const T = time[L];
  function state(t, o = {}) {
    const tt = (t % T + T) % T;
    let a = 0, b = L; while (b - a > 1) { const m = a + b >> 1; time[m] <= tt ? a = m : b = m; }
    const s = a + (tt - time[a]) / (time[a + 1] - time[a]);
    const V = at1(vs, s), K = at1(kS, s), ga = at1(alS, s), gl = at1(atS, s), rough = min(V / 30, 1.2);
    const b1 = noise1(t * 3.1, 1) * .6 + noise1(t * 7.3, 2) * .4, b2 = noise1(t * 11, 4) * .55 + noise1(t * 19, 6) * .45;
    o.s = s; o.v = V; o.k = K; o.gLong = ga; o.gLat = gl;
    o.lat = clamp(-K * 24, -.85, .85) * -1 + noise1(t * .3, 8) * .22;
    o.slip = clamp(gl * .011, -.12, .12) + noise1(t * 1.3, 9) * .012;
    // the driver works the wheel: bend, minus the slide, plus corrections
    o.steer = clamp(K * 34 - o.slip * 2.2 + noise1(t * 1.9, 10) * .15 * rough + noise1(t * 5, 11) * .06, -1.75, 1.75);
    o.pitch = ga * .0042 + b1 * .006 * rough + b2 * .0024 * rough;
    o.roll = -gl * .0062 + noise1(t * 4.3, 12) * .007 * rough + noise1(t * 13, 13) * .0024 * rough;
    o.heave = noise1(t * 5.1, 14) * .014 * rough + noise1(t * 15, 15) * .005 * rough;
    o.susp = [0, 1, 2, 3].map(i => noise1(t * 6.5 + i * 9, 16 + i) * .022 * rough + (i % 2 ? 1 : -1) * gl * .003 + (i < 2 ? -1 : 1) * ga * .003);
    const gi = gear[floor(s)], lo = top[gi - 1] * .72, f = clamp((V - lo) / (top[gi] - lo));
    o.gear = gi; o.rpm = lerp(3900, 7600, gi === 5 ? min(1, f * 1.5) : f); o.throttle = clamp(.45 + ga * .2, 0, 1);
    // look through the bend: aim at the road further ahead
    const ah = 11 + V * .75, cx = at1(x, s), cz = at1(z, s), hd = atA(psi, s) + o.slip;
    const dx = at1(x, s + ah) - cx, dz = at1(z, s + ah) - cz;
    let look = atan2(-dx, -dz) - hd; look -= TAU * round(look / TAU);
    const glance = pow(max(0, noise1(t * .37, 21)), 3) * .35;   // now and then a look toward the co-driver side
    o.headYaw = clamp(-.09 + look * 1.6 + noise1(t * .8, 17) * .07 - glance, -.95, .95);
    o.headPitch = -.05 + ga * .009 + b1 * .022 * rough + noise1(t * 9, 22) * .008 * rough;
    o.headRoll = gl * .013 + noise1(t * 3.7, 18) * .012 * rough;
    o.headY = noise1(t * 6.1, 19) * .007 * rough; o.headX = -gl * .0028;
    o.open = at1(open, s + 6); o.psi = hd; o.slope = at1(slope, s);
    o.water = noise1(s * .05, 23) * .5 + .5;
    return o;
  }
  return { L, T, x, y, z, psi, k, open, state, at1, atA, at3, profile, zoneAt, wrap, HALF, vs, time };
})();
