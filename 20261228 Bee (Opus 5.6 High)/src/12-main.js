// Builds everything, then renders what render.mjs asks for and posts the frames to it.
const nextTick = () => new Promise(r => setTimeout(r));
async function build() {
  const T0 = performance.now(), lap = n => { console.log(n, round(performance.now() - T0), 'ms'); return nextTick(); };
  buildBee(); await lap('bee'); buildPlants(); await lap('plants'); if (typeof buildCity === 'function') { buildCity(); await lap('city'); } buildDrops(); buildWorlds(); await lap('worlds'); initView(); await lap('programs'); makeFilm(); await lap('ready');
}
const post = (url, body) => fetch(url, { method: 'POST', body });
async function shot(id, u, N = 8, name) { const s = SHOTS.find(x => x.id === id); if (!s) throw Error('no shot ' + id); const f = round(u * FPS); drawFrame(s, f, 1); readFrame(); await nextTick(); const a = performance.now(); drawFrame(s, f, N); readFrame(); const ms = performance.now() - a, e = gl.getError(); await post(`/shot?name=${name || id + '-' + u.toFixed(2)}`, pixels.slice()); return `${id} ${u}s ${round(ms)} ms, ${(stat.tris / 1e6 / (N + 1)).toFixed(2)} Mtri per image, ${round(stat.calls / (N + 1))} draws${e ? ' GLERR ' + e : ''}${window.LOST ? ' LOST' : ''}`; }
async function renderShot(id, a, b, N) { const s = SHOTS.find(x => x.id === id); drawFrame(s, a, 1); for (let f = a; f < b; f++) { drawFrame(s, f, s.N ? round(N * s.N) : N, 0); readFrame(); if (window.LOST || gl.isContextLost()) throw Error('context lost'); const r = await post(`/frame?id=${id}&i=${f}`, pixels.slice()); if (!r.ok) throw Error('frame refused'); } return b - a; }
window.list = () => SHOTS.filter(s => !s.test).map(s => [s.id, s.n]);
window.events = () => ({ fps: FPS, marks: MARKS, shots: SHOTS.filter(s => !s.test).map(s => ({ id: s.id, start: s.f0, n: s.n })) });
if (!window.PAGE) window.ready = build().then(() => { window.READY = true; }, e => { console.log(e.stack || e); window.FAILED = String(e.stack || e); });
// Pictures for the page: one frame of the film with its layers added one at a time.
async function figures() {
  const save = async (name, id, u, N, over, strip) => { const s = SHOTS.find(x => x.id === id), at = s.at, f = round(u * FPS); if (strip) s.at = (t, D) => strip({ ...at(t, D) }); window.OVER = over; drawFrame(s, f, 1); drawFrame(s, f, N); readFrame(); s.at = at; window.OVER = null; await post('/shot?name=pg-' + name, pixels.slice()); await nextTick(); };
  const raw = { gi: 0, vol: [0, 400, 0, .01], bloom: 0, con: 0, vig: 0, ca: 0, sat: 1, lens: 0, mote: 0, tintS: [1, 1, 1], tintH: [1, 1, 1] };
  await save('face1', 'a2', 2, 1, raw, s => ({ ...s, bees: s.bees.map(b => ({ ...b, n: 0 })) })); await save('face2', 'a2', 2, 1, raw); await save('face3', 'a2', 2, 1, null); await save('face4', 'a2', 2, 36, null);
  await save('leap1', 'a8', .8, 1, raw, s => ({ ...s, liq: null, parts: [] })); await save('leap2', 'a8', .8, 1, raw); await save('leap3', 'a8', .8, 1, null); await save('leap4', 'a8', .8, 28, null); return 'figures done';
}
