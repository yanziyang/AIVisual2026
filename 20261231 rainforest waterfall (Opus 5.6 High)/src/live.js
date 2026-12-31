// The film's renderer with a visitor's hand on the camera, for the page. Half the film's width and height.
const LIVE = { shot: 'a3', t: 2.7, yaw: 0, pitch: 0, walk: 0, n: 0, max: 32, w: W, h: H };
const spinY = (v, a) => { const c = cos(a), s = sin(a); return [v[0] * c + v[2] * s, v[1], v[2] * c - v[0] * s]; };
function liveCam(c) {
  if (!LIVE.yaw && !LIVE.pitch && !LIVE.walk) return c; const f0 = c.m[2], y = clamp(Math.asin(clamp(f0[1], -1, 1)) + LIVE.pitch, -1.35, 1.35), a = Math.atan2(f0[0], f0[2]) + LIVE.yaw, f = [sin(a) * cos(y), sin(y), cos(a) * cos(y)];
  const p = add(c.p, spinY([0, 0, 1], a), LIVE.walk); p[1] = max(p[1], max(floorY(p[0], p[2]), 0) + 1.2); return lookAt(p, add(p, f, 10), c.fov);
}
const liveShot = () => { const S = SHOTS.find(x => x.id === LIVE.shot); return { ...S, at: t => { const s = S.at(t); return { ...s, cam: liveCam(s.cam), look: { ...s.look, text: null, txt: 0, fade: 1, white: 0, drops: 0 }, aper: LIVE.walk || LIVE.yaw || LIVE.pitch ? .002 : s.aper }; } }; };
const seen2 = document.getElementById('live').getContext('2d', { alpha: false }), hand = new OffscreenCanvas(W, H), hand2 = hand.getContext('2d', { alpha: false });
const present = () => { readFrame(); hand2.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer, 0, W * H * 4), W, H), 0, 0); const c = seen2.canvas; seen2.setTransform(1, 0, 0, -1, 0, c.height); seen2.drawImage(hand, 0, 0, c.width, c.height); };
// k more pictures into the running average of a still moment
function liveMore(k) { const to = min(LIVE.max, LIVE.n + k); drawFrame(liveShot(), LIVE.t * FPS, LIVE.max, 0, [LIVE.n, to]); LIVE.n = to; present(); }
// one quick frame, for playing
function livePlay() { drawFrame(liveShot(), LIVE.t * FPS, 2); LIVE.n = 0; present(); }
