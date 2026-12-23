// Builds the world, then renders the frames it is asked for and posts them to the local tool (render.mjs).
const LAMPS = [[9.0, .98, -118.75], [6.3, 1.5, -122.6], [11.9, 1.5, -122.6], [4.6, .9, -119.2]];
let people = null;
const BLOBS = t => { const o = new Float32Array(48); if (people) people.blobs(t, Film.pose(t).p).slice(0, 12).forEach((b, i) => o.set(b, i * 4)); for (let i = 0; i < 12; i++) if (!o[i * 4 + 3]) o.set([0, -999, 0, 1], i * 4); return o; };
const log = (...a) => console.log(...a);
async function build() {
  const T0 = performance.now(), lap = n => { log(n, Math.round(performance.now() - T0)); return new Promise(r => setTimeout(r)); };
  makeMaterials(); await lap('materials'); makeAtlas(); await lap('atlas');
  if (typeof makeVillage === 'function') { makeVillage(); await lap('village'); }
  makeMap(); await lap('map'); TERR = makeTerrain(); CAVE = makeCave(); CLIFF = [makeCliff(false), makeCliff(true)]; await lap('terrain'); makePlants(); await lap('plants');
  if (typeof makePeople === 'function') { people = makePeople(); await lap('people'); } if (typeof makeProps === 'function') { makeProps(); await lap('props'); }
  const sheet = (y, x0, x1, z0, z1, nx, nz) => { const m = new Mesh(nx * nz * 2); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) m.v([lerp(x0, x1, i / nx), 0, lerp(z0, z1, j / nz)], [0, 1, 0], 0, 0); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; m.idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } return m.upload(); };
  WATER = [{ y: 0, mesh: sheet(0, -60, 60, 6, 235, 4, 30), on: c => c[2] > -4 }, { y: PADDY_Y, mesh: sheet(0, -66, 66, -124, -60, 8, 8), on: c => c[2] < -36 }];
  initRender(); await lap('programs');
  window.INFO = { trees: Scene.map(g => [g.prog, g.n, g.mesh.tris | 0]) };
}
const post = (url, body) => fetch(url, { method: 'POST', body });
async function shot(t, name, N = 10, opt = {}) { const f = Math.round(real(t) * FPS), a = performance.now(); drawFrame(f, N, opt); readFrame(); const ms = performance.now() - a; await post(`/shot?name=${name}`, pixels.slice()); return { t, ms: Math.round(ms), mtris: +(stat.tris / 1e6).toFixed(1), calls: stat.calls, cam: Film.pose(t).p.map(v => +v.toFixed(1)) }; }
async function renderRange(a, b, N) { for (let f = a; f < b; f++) { if (window.STOP) return f; drawFrame(f, N); readFrame(); const r = await post(`/frame?i=${f}`, pixels.slice()); if (!r.ok) throw Error('frame ' + f + ' refused'); } return b; }
window.ready = build().then(() => { window.READY = true; }, e => { console.error(e.stack || e); window.FAILED = String(e.stack || e); });
