// Builds the aircraft and the sky, then renders what render.mjs asks for and posts the frames to it.
const nextTick = () => new Promise(r => setTimeout(r));
async function build() {
  const T0 = performance.now(), lap = n => { console.log(n, Math.round(performance.now() - T0), 'ms'); return nextTick(); };
  await bakeWorld(); makeRange(); gl.finish(); await lap('noise, sky, waves'); await buildEagle(); await lap('eagle ' + HULLS.eagle.tris); await buildPit(); await lap('pit ' + HULLS.pit.tris); await buildBandit(); await buildMissile('heater', 2.9, .068, .55, MAT.seeker); await buildShard(); await lap('bandit, missile'); paintJets(); await lap('paint'); initView(); makeFilm(); await lap('ready');
}
const post = (url, body) => fetch(url, { method: 'POST', body });
async function shot(id, u, N = 8, name) { const s = SHOTS.find(x => x.id === id); if (!s) throw Error('no shot ' + id); const f = round(u * FPS); const a = performance.now(); drawFrame(s, f, N); readFrame(); const ms = performance.now() - a, e = gl.getError(); await post(`/shot?name=${name || id + '-' + u.toFixed(2)}`, pixels.slice()); return `${id} ${u}s ${round(ms)} ms, ${(stat.tris / 1e6 / N).toFixed(2)} Mtri per image, ${round(stat.calls / N)} draws${e ? ' GLERR ' + e : ''}${window.LOST ? ' LOST' : ''}`; }
async function renderShot(id, a, b, N, step = 1) { const s = SHOTS.find(x => x.id === id); for (let f = a; f < b; f += step) { drawFrame(s, f, s.N ? round(s.N * N / 16) : N); readFrame(); if (window.LOST || gl.isContextLost()) throw Error('context lost'); const r = await post(`/frame?id=${id}&i=${f}`, pixels.slice()); if (!r.ok) throw Error('frame refused'); } return b - a; }
window.list = () => SHOTS.filter(s => !s.test).map(s => [s.id, s.n]);
window.ready = build().then(() => { window.READY = true; }, e => { console.log(e.stack || e); window.FAILED = String(e.stack || e); });
window.events = () => ({ fps: FPS, shots: SHOTS.filter(s => !s.test).map(s => ({ id: s.id, start: s.t0, n: s.n, samples:(s.N||16)*4, shutter: s.shutter, light:s.env.light })) });
