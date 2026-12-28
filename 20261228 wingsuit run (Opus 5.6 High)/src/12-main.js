// Builds the world, then renders what render.mjs asks for and posts the frames to it.
const nextTick = () => new Promise(r => setTimeout(r));
async function build() {
  const T0 = performance.now(), lap = n => { console.log(n, Math.round(performance.now() - T0), 'ms'); return nextTick(); };
  await bakeWorld(); gl.finish(); await lap('sky, noise, mountains, bounced light'); await buildRock(); await lap('rock'); await buildMan(); initView(); makeFilm(); await lap('ready');
}
const post = (url, body) => fetch(url, { method: 'POST', body });
async function shot(id, u, N = 8, name) { const s = SHOTS.find(x => x.id === id); if (!s) throw Error('no shot ' + id); const f = round(u * FPS); drawFrame(s, f, 1); readFrame(); await nextTick(); const a = performance.now(); drawFrame(s, f, N); readFrame(); const ms = performance.now() - a, e = gl.getError(); await post(`/shot?name=${name || id + '-' + u.toFixed(2)}`, pixels.slice()); return `${id} ${u}s ${round(ms)} ms, ${(stat.tris / 1e6 / N).toFixed(2)} Mtri per image, ${round(stat.calls / N)} draws${e ? ' GLERR ' + e : ''}${window.LOST ? ' LOST' : ''}`; }
async function renderShot(id, a, b, N, step = 1) { const s = SHOTS.find(x => x.id === id); for (let f = a; f < b; f += step) { drawFrame(s, f, s.N || N); readFrame(); if (window.LOST || gl.isContextLost()) throw Error('context lost'); const r = await post(`/frame?id=${id}&i=${f}`, pixels.slice()); if (!r.ok) throw Error('frame refused'); } return b - a; }
window.list = () => SHOTS.filter(s => !s.test).map(s => [s.id, s.n]);
// ?compile only times how long the graphics driver needs for each program
async function compileOnly() {
  const x = gl.getExtension('WEBGL_debug_renderer_info'); console.log(gl.getParameter(x.UNMASKED_RENDERER_WEBGL));
  for (const [n, v, s, d] of [['noise3', FSQ, F_NOISE3], ['sky', FSQ, F_SKY], ['landlight', FSQ, F_LLIGHT], ['centre', VQ, F_CENTRE(G_ROCK), 'FIELD=rock'], ['field', VQ, F_FIELD(G_ROCK), 'FIELD=rock'], ['normal', VQ, F_NORMAL(G_ROCK), 'FIELD=rock AO0=.7'], ['suit', VQ, F_FIELD(G_MAN), 'FIELD=suit'], ['suitN', VQ, F_NORMAL(G_MAN), 'FIELD=suit AO0=.02'], ['rock', V_ROCK, F_ROCK], ['land', V_LAND, F_LAND], ['man', V_MAN, F_MAN], ['puff', V_PUFF, F_PUFF], ['dust', V_DUST, F_DUST], ['vol', FSQ, F_VOL], ['comp', FSQ, F_COMP], ['smear', FSQ, F_SMEAR], ['final', FSQ, F_FINAL], ['gi', VQ, F_GI]]) { const a = performance.now(); let e = ''; try { program(v, s, d || ''); } catch (q) { e = ' FAILED'; } console.log(n, Math.round(performance.now() - a), 'ms' + e); await nextTick(); }
}
window.ready = (location.search === '?compile' ? compileOnly() : build()).then(() => { window.READY = true; }, e => { console.log(e.stack || e); window.FAILED = String(e.stack || e); });
// what the sound needs to know: speed, room beside the pilot and depth in the cloud for every frame, and where the shots start
window.events = () => { const E = { fps: FPS, shots: [], v: [], room: [], z: [], shut: [] }; for (const s of SHOTS) { if (s.test) continue; E.shots.push({ id: s.id, start: s.t0, n: s.n }); for (let i = 0; i < s.n; i++) { const a = s.at(i / FPS).man.p, b = s.at((i + 1) / FPS).man.p, z = a[2]; E.v.push(+(dist(a, b) * FPS).toFixed(2)); E.z.push(+z.toFixed(1)); E.room.push(+(z > 625 && z < 1085 ? PATH.T[round((z - Z0) / ZS) * 4 + 2] : z > 1375 && z < 1430 ? 9 : 99).toFixed(2)); } } return E; };

// goes through every frame: does the camera or the pilot touch rock, does the camera jump inside a shot?
window.check = () => {
  const P = [], who = [], out = {};
  for (const s of SHOTS) {
    if (s.test) continue;
    let a = null, b = null, jump = 0, spin = 0, jt = 0, st = 0;
    for (let i = 0; i < s.n; i++) {
      const q = s.at(i / FPS), m = q.man.M, c = q.cam;
      [c.p, M4.pt(m, [.78, .05, .08]), M4.pt(m, [-.78, .05, .08]), M4.pt(m, [0, .15, .9]), M4.pt(m, [0, 0, -1.05])].forEach((p, k) => { P.push(p); who.push([s.id, i, k]); });
      if (b) {
        const e = len3(add(sub(c.p, b.p), sub(a.p, b.p))), g = k => Math.acos(clamp(dot(c.m[k], b.m[k]), -1, 1)) * 180 / PI, w = Math.max(g(1), g(2));
        if (e > jump && i > 1) { jump = e; jt = i / FPS; } if (w > spin) { spin = w; st = i / FPS; }
      }
      a = b || c; b = c;
    }
    out[s.id] = { jump_m: +jump.toFixed(3), at: +jt.toFixed(2), turn: +spin.toFixed(2), turn_at: +st.toFixed(2), cam_gap: 99, body_gap: 99 };
  }
  probe(P).forEach((d, i) => { const [id, f, k] = who[i], o = out[id], g = k ? 'body_gap' : 'cam_gap', v = Math.abs(d) < 1e6 ? -d : 99; if (v < o[g]) { o[g] = +v.toFixed(2); o[g + '_at'] = +(f / FPS).toFixed(2); } });
  return Object.entries(out).map(([k, o]) => k + ' ' + JSON.stringify(o)).join('\n');
};
