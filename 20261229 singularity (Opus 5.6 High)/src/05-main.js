// Builds everything, then renders what render.mjs asks for and posts the frames to it.
const nextTick = () => new Promise(r => setTimeout(r));
async function build() { const T0 = performance.now(); TX.n = noise3D(128); wait(); TX.sky = bake(target(4096, 2048, gl.RGBA16F, { levels: 10, wrapS: gl.REPEAT }), 'common sky', { tN: TX.n }, 8); initView(); makeFilm(); console.log('ready', round(performance.now() - T0), 'ms'); await nextTick(); }
const post = (url, body) => fetch(url, { method: 'POST', body }), find = id => { const s = SHOTS.find(x => x.id === id); if (!s) throw Error('no shot ' + id); return s; };
async function shot(id, u, N = 8, name) { const s = find(id), f = round(u * FPS); prog(s.prog); if (s.env) bakeEnv(typeof s.env === 'function' ? s.env(f / FPS) : s.env); wait(); const a = performance.now(); drawFrame(s, f, N); readFrame(); const ms = performance.now() - a, e = gl.getError(); await post(`/shot?name=${name || id + '-' + u.toFixed(2)}`, pixels.slice()); return `${id} ${u}s ${round(ms)} ms, ${round(ms / N / (s.n || 1))} per picture${e ? ' GLERR ' + e : ''}${window.LOST ? ' LOST' : ''}`; }
async function renderShot(id, a, b, N) { const s = find(id); for (let f = a; f < b; f++) { drawFrame(s, f, N); readFrame(); if (window.LOST || gl.isContextLost()) throw Error('context lost'); const r = await post(`/frame?id=${id}&i=${f}`, pixels.slice()); if (!r.ok) throw Error('frame refused'); } return b - a; }
// Pictures for the page: the same frame with its ingredients added one at a time
async function figures() {
  const save = async (name, id, u, N, dbg, over) => { const s = find(id), f = round(u * FPS), par = s.at; window.DBG = dbg; window.OVER = over; drawFrame(s, f, N); readFrame(); window.DBG = window.OVER = null; await post('/shot?name=pg-' + name, pixels.slice()); await nextTick(); };
  const plain = { bloom: 0, streak: 0, grain: 0, vig: 0, ca: 0, con: 0, sat: 1, tintS: [1, 1, 1], tintH: [1, 1, 1] };
  await save('hole1', 'a3', 5.5, 8, { uBend: 0, uBeam: 0, uShift: 0 }, plain); await save('hole2', 'a3', 5.5, 8, { uBeam: 0, uShift: 0 }, plain); await save('hole3', 'a3', 5.5, 8, {}, plain); await save('hole4', 'a3', 5.5, 24, {}, null);
  await save('fall1', 'c2', 7, 1, { uBend: 0, uBeam: 0, uShift: 0, uBlue: 0 }, plain); await save('fall2', 'c2', 7, 1, { uBeam: 0, uShift: 0, uBlue: 0 }, plain); await save('fall3', 'c2', 7, 1, {}, plain); await save('fall4', 'c2', 7, 24, {}, null); return 'figures done';
}
window.list = () => SHOTS.filter(s => !s.test).map(s => [s.id, s.n0]);
window.events = () => ({ fps: FPS, marks: MARKS, shots: SHOTS.filter(s => !s.test).map(s => ({ id: s.id, start: s.f0, n: s.n0, name: s.name })) });
if (!window.PAGE) window.ready = build().then(() => { window.READY = true; }, e => { console.log(e.stack || e); window.FAILED = String(e.stack || e); });
