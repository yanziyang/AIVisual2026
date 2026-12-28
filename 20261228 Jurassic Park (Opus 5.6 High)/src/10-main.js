// Loads the island, then renders what render.mjs asks for and posts the frames to it.
const nextTick = () => new Promise(r => setTimeout(r));
async function build() {
  const T0 = performance.now(), lap = n => { console.log(n, Math.round(performance.now() - T0), 'ms'); return nextTick(); }; TX.noise = volume(96, F_NOISE3, gl.RGBA16F); TX.cell = volume(128, F_CELL, gl.RGBA8); TX.leaf = leafAtlas(); await loadWorld(); await lap('island');
  await Promise.all([...['maw', 'horn', 'long', 'glide', 'horn_lo', 'glide_lo', 'maw_lo'].map(n => loadModel(n, true)), ...['gyro', 'rock1', 'rock2', 'rock3'].map(n => loadModel(n, false))]); buildPlants(); buildForest(); await lap('animals and forest'); initView(); await lap('programs'); makeFilm(); await lap('ready');
}
const post = (url, body) => fetch(url, { method: 'POST', body });
async function shot(id, u, N = 8, name) { const s = SHOTS.find(x => x.id === id); if (!s) throw Error('no shot ' + id); const f = round(u * FPS); drawFrame(s, f, 1); readFrame(); await nextTick(); const a = performance.now(); drawFrame(s, f, N); readFrame(); const ms = performance.now() - a, e = gl.getError(); await post(`/shot?name=${name || id + '-' + u.toFixed(2)}`, pixels.slice()); return `${id} ${u}s ${round(ms)} ms, ${(stat.tris / 1e6 / N).toFixed(2)} Mtri per image, ${round(stat.calls / N)} draws${e ? ' GLERR ' + e : ''}${window.LOST ? ' LOST' : ''}`; }
async function renderShot(id, a, b, N, step = 1) { const s = SHOTS.find(x => x.id === id); for (let f = a; f < b; f += step) { drawFrame(s, f, s.N ? min(N, s.N) : N); readFrame(); if (window.LOST || gl.isContextLost()) throw Error('context lost'); const r = await post(`/frame?id=${id}&i=${f}`, pixels.slice()); if (!r.ok) throw Error('frame refused'); } return b - a; }
window.list = () => SHOTS.filter(s => !s.test).map(s => [s.id, s.n]);
window.events = () => ({ fps: FPS, marks: MARKS, shots: SHOTS.filter(s => !s.test).map(s => ({ id: s.id, start: s.f0, n: s.n })) });
window.ready = build().then(() => { window.READY = true; }, e => { console.log(e.stack || e); window.FAILED = String(e.stack || e); });
// pictures for the page: one frame taken apart, animals at rest, and where every camera stood
async function figures() {
  const save = async (id, u, N, name, over, bare) => { const s = SHOTS.find(x => x.id === id), p = s.parts; window.OVER = over; if (bare) s.parts = null; const f = round(u * FPS); drawFrame(s, f, 1); drawFrame(s, f, N); readFrame(); s.parts = p; window.OVER = null; await post('/shot?name=pg-' + name, pixels.slice()); await nextTick(); };
  const raw = { fogK: 0, mist: 0, vol: 0, ashN: 0, ash: 0, aper: 0, bloom: 0, con: 0, vig: 0, ca: 0, sat: 1, lens: 0, flash: 0, tintS: [1, 1, 1], tintH: [1, 1, 1], ts: 0 };
  await save('c1', 2, 1, 'step1', { ...raw, lava: 0 }, true); await save('c1', 2, 1, 'step2', { ...raw, ash: .8, fogK: 3.4e-4, vol: .0011 }, true); await save('c1', 2, 1, 'step3', { ...raw, ash: .8, fogK: 3.4e-4, vol: .0011, ashN: .5 }); await save('c1', 2, 24, 'step4', null);
  for (const [id, u, n] of [['c4', 3.1, 'maw'], ['f1', 3.4, 'horn'], ['a3', 1.6, 'long'], ['d2', 1.5, 'bull'], ['f2', 5, 'title']]) await save(id, u, 24, n, null);
  return 'figures done';
}
window.places = () => SHOTS.map(s => { const c = s.at(s.n / FPS / 2).cam; return { id: s.id, p: c.p.map(v => round(v)), f: [c.m[2][0], c.m[2][2]].map(v => +v.toFixed(2)) }; });
