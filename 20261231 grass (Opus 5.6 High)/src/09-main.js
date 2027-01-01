// Builds the world, then renders what render.mjs asks for.
const tick = () => new Promise(r => setTimeout(r));
async function build() {
  const T0 = performance.now(), lap = n => { console.log(n, round(performance.now() - T0), 'ms'); return tick(); };
  bakeTextures(); await lap('textures'); buildLand(); buildGrass(); await lap('grass: ' + GRASS.tiles.map(t => t.m.n / 3).join(' ') + ' triangles a tile'); buildFlora(); await lap('flora: ' + Object.keys(SPEC).map(k => k + ' ' + FLORA[k].map(m => m.n / 3).join('/')).join(', ')); bakeConifers(); await lap('conifers ' + LAND.trees.length); buildActors(); await lap('actors: stag ' + ACT.stag.n / 3); initRender(); makeFilm(); await lap('ready');
}
const post = (url, body) => fetch(url, { method: 'POST', body });
async function still(id, t, N = 8, name) { const s = SHOTS.find(x => x.id === id); if (!s) throw Error('no shot ' + id); const f = round(t * FPS), a = performance.now(); drawFrame(s, f, N); readFrame(); const ms = performance.now() - a, e = gl.getError(); await post(`/shot?w=${W}&h=${H}&name=` + (name || id + '-' + t), pixels.slice()); return `${id} ${t}s ${round(ms)} ms, ${(stat.tris / 1e6 / N).toFixed(2)} Mtri${e ? ' GLERR ' + e : ''}${window.LOST ? ' LOST' : ''}`; }
async function renderFrames(a, b, N) { for (let f = a; f < b; f++) { const s = SHOTS.find(x => !x.test && f >= x.f0 && f < x.f0 + x.n); drawFrame(s, f - s.f0, round(N * (s.N || 1))); readFrame(); if (window.LOST || gl.isContextLost()) throw Error('context lost'); const r = await post('/frame?i=' + f, pixels.slice()); if (!r.ok) throw Error('frame refused'); } }
window.film = () => ({ total: SHOTS.total, shots: SHOTS.filter(s => !s.test).map(s => ({ id: s.id, start: s.f0, n: s.n })) });
if (!window.PAGE) window.MAIN = build().then(() => { window.READY = true; }, e => { console.log(e.stack || e); window.FAILED = String(e.stack || e); });
