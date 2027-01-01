// The film's own renderer with a visitor in the meadow. For the page: half the film's width and height, half the blades.
const LIVE = { n: 0, max: 24, G: GARDEN }, liveShot = () => SHOTS.find(s => s.id === 'garden');
const seen2 = document.getElementById('live').getContext('2d', { alpha: false }), hand = new OffscreenCanvas(W, H), hand2 = hand.getContext('2d', { alpha: false });
const present = () => { readFrame(); hand2.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer, 0, W * H * 4), W, H), 0, 0); const c = seen2.canvas; seen2.setTransform(1, 0, 0, -1, 0, c.height); seen2.drawImage(hand, 0, 0, c.width, c.height); };
// k more pictures into the running average of a still moment
function liveMore(k) { const to = min(LIVE.max, LIVE.n + k); drawFrame(liveShot(), 0, LIVE.max, [LIVE.n, to]); LIVE.n = to; present(); }
// one quick frame, for anything that moves
function livePlay() { drawFrame(liveShot(), 0, 2); LIVE.n = 0; present(); }
