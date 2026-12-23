// The camera path. Every level of the world has its origin at the same point, the atom at the end of the zoom.
// The only thing that changes the scale is the camera's distance d to that point, in metres. L = log10(d).
const FOV = 32 * Math.PI / 180, TAN = Math.tan(FOV / 2);
const L_START = Math.log10(300), L_END = Math.log10(6.2e-10);
// L, azimuth, elevation (direction from the target to the camera, degrees), look-up angle, roll
const KEYS = [
  [2.48, 8, 5.5, 8.5, 0], [2.0, 4, 6.5, 5.5, 0], [1.5, -3, 7, 3, 0], [1.0, -8, 7, 1, 0], [.5, -11, 6, .2, 0], [0, -9, 7, 0, 0], [-1, 0, 13, 0, 0], [-2, 14, 20, 0, 3], [-3, 26, 24, 0, 8],
  [-4, 32, 27, 0, 15], [-5, 34, 30, 0, 22], [-6, 36, 32, 0, 28], [-7, 40, 34, 0, 32], [-8, 46, 34, 0, 30], [-8.7, 50, 30, 0, 24], [-9.3, 54, 24, 0, 18],
];
// smooth curve through the keys (monotone in L, Catmull-Rom style slopes)
const slopes = KEYS.map((k, i) => { const a = KEYS[Math.max(0, i - 1)], b = KEYS[Math.min(KEYS.length - 1, i + 1)]; return k.map((_, j) => j && (b[j] - a[j]) / (b[0] - a[0])); });
function pathAt(L) {
  L = clamp(L, KEYS.at(-1)[0], KEYS[0][0]); let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] > L) i++;
  const a = KEYS[i], b = KEYS[i + 1], h = b[0] - a[0], t = (L - a[0]) / h, t2 = t * t, t3 = t2 * t;
  return a.map((_, j) => (2 * t3 - 3 * t2 + 1) * a[j] + (t3 - 2 * t2 + t) * h * slopes[i][j] + (3 * t2 - 2 * t3) * b[j] + (t3 - t2) * h * slopes[i + 1][j]);
}
const RAD = Math.PI / 180;
// orbit = small extra angles from dragging with the mouse
function cameraAt(L, orbit = [0, 0]) {
  const k = pathAt(L), az = (k[1] + orbit[0]) * RAD, el = (k[2] + orbit[1]) * RAD, d = 10 ** L;
  const dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];   // unit vector, target to camera
  let r = V.norm(V.cross([0, 1, 0], dir)), u = V.cross(dir, r), f = V.norm(V.add(V.mul(dir, -1), V.mul(u, Math.tan(k[3] * RAD)))); u = V.norm(V.sub(u, V.mul(f, V.dot(u, f))));
  const c = Math.cos(k[4] * RAD), s = Math.sin(k[4] * RAD); [r, u] = [V.add(V.mul(r, c), V.mul(u, s)), V.sub(V.mul(u, c), V.mul(r, s))];
  return { L, d, dir, r, u, b: V.mul(f, -1), f };   // positions divided by d: the camera is always at dir, the target at 0
}
// metres per screen pixel for things at the target's depth. Used by the scale bar, from the same camera that draws the frame.
const metresPerPixel = (cam, heightPx) => 2 * TAN * cam.d * -V.dot(cam.dir, cam.f) / heightPx;

// The sun, as seen from the wood. Below 1 cm it swings and rises a little for a better view into the cells.
function sunAt(L) { const t = smooth(-1.6, -4, L), u = smooth(-6, -8, L); return V.norm([mix(mix(-.66, -.62, t), -.35, u), mix(mix(.62, .45, t), .62, u), mix(mix(.46, .62, t), .72, u)]); }
