// The film's renderer with a visitor's hand on the camera, for the page.
const LIVE = { t: 29.4, yaw: 0, pitch: 0, zoom: 1, n: 0, max: 48, view: 0, w: 960, h: 540 }, camFilm = camAt;
const spin3 = (v, k, a) => { const c = cos(a), s = sin(a), d = dot(v, k), x = cross(k, v); return v.map((q, i) => q * c + x[i] * s + k[i] * d * (1 - c)); };
// the film's own camera, turned as a whole around the drone
camAt = (t, w) => {
  const C = camFilm(t, w); if (!LIVE.yaw && !LIVE.pitch && LIVE.zoom === 1) return C;
  const p = POS(w); let e = mul(sub(C.eye, p), LIVE.zoom), { f, r, u } = C; const turn = (k, a) => { [e, f, r, u] = [e, f, r, u].map(v => spin3(v, k, a)); }; turn(u, LIVE.yaw); turn(r, LIVE.pitch);
  let eye = add(p, e); if (t > 17 && t < 27.6) { const g = track(p[2]) - 1.55, x = clamp(eye[0], -g, g), rest = sqrt(max(0, dot(e, e) - (x - p[0]) ** 2 - e[1] ** 2)); eye[0] = x; eye[2] = p[2] + (e[2] < 0 ? -1 : 1) * max(rest, .8); }   // between the trains: slide along them instead
  eye[1] = max(eye[1], p[1] > TOP - 1 ? TOP + .25 : p[1] > .2 && p[1] < 12 ? .3 : WATER + .3);
  const fr = nrm(sub(add(eye, f), eye)); return { ...C, eye, f: fr, r, u, focus: C.focus * LIVE.zoom };
};
// The picture is read back and put on a plain 2D canvas: under Direct3D the WebGL canvas itself can stop updating once the picture size has changed.
const seen2 = document.getElementById('live').getContext('2d', { alpha: false }), hand = document.createElement('canvas'), hand2 = hand.getContext('2d', { alpha: false });
const present = (w, h) => {
  const b = readOut(); if (hand.width !== w || hand.height !== h) { hand.width = w; hand.height = h; }
  hand2.putImageData(new ImageData(new Uint8ClampedArray(b.buffer, 0, w * h * 4), w, h), 0, 0);
  const c = seen2.canvas; seen2.setTransform(1, 0, 0, -1, 0, c.height); seen2.imageSmoothingQuality = 'high'; seen2.drawImage(hand, 0, 0, c.width, c.height);
};
// k more sub-frames into the running average of a still moment
function liveMore(k) { const { w, h } = LIVE, to = min(LIVE.max, LIVE.n + k); size(w, h, 2); renderFrame(LIVE.t, LIVE.max, { from: LIVE.n, to, dbg: LIVE.view }); LIVE.n = to; present(w, h); }
// one whole small frame, for playing
function livePlay(k) { size(640, 360, 2); renderFrame(LIVE.t, k, { dbg: LIVE.view }); LIVE.n = 0; present(640, 360); }
