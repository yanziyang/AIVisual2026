// Builds the world, then renders what render.mjs asks for.
const tick = () => new Promise(r => setTimeout(r));
async function build() {
  const T0 = performance.now(), lap = n => { finish(T_.O || { fb: null }); console.log(n, round(performance.now() - T0), 'ms'); return tick(); };
  bakeTextures(); await lap('textures'); gridMesh(); bakeSheet(0, 1793, 641); bakeSheet(1, 737, 1345); await lap('ground'); buildPlants(); await lap('plants'); const n = plantForest(); await lap(n + ' plants and stones');
  initRender(); placeFalls(); await lap('programs'); bakeSky(); await lap('sky grid'); if (window.initActors) initActors(); makeFilm(); await lap('ready');
}
const post = (url, body) => fetch(url, { method: 'POST', body });
async function still(id, t, N = 8, name) { const s = SHOTS.find(x => x.id === id); if (!s) throw Error('no shot ' + id); const f = round(t * FPS), a = performance.now(); drawFrame(s, f, N); readFrame(); const ms = performance.now() - a, e = gl.getError(); await post('/shot?w=1920&h=1080&name=' + (name || id + '-' + t), pixels.slice()); return `${id} ${t}s ${round(ms)} ms, ${(stat.tris / 1e6 / N).toFixed(2)} Mtri${e ? ' GLERR ' + e : ''}${window.LOST ? ' LOST' : ''}`; }
async function renderFrames(a, b, N) { for (let f = a; f < b; f++) { const s = SHOTS.find(x => !x.test && f >= x.f0 && f < x.f0 + x.n); drawFrame(s, f - s.f0, round(N * (s.N || 1))); readFrame(); if (window.LOST || gl.isContextLost()) throw Error('context lost'); const r = await post('/frame?i=' + f, pixels.slice()); if (!r.ok) throw Error('frame refused'); } }
window.film = () => ({ total: SHOTS.total, shots: SHOTS.filter(s => !s.test).map(s => ({ id: s.id, start: s.f0, n: s.n })) });
if (!window.PAGE) window.MAIN = build().then(() => { window.READY = true; }, e => { console.log(e.stack || e); window.FAILED = String(e.stack || e); });
