// Start-up, and the three commands the driver calls: still, renderFrames, list.
const list = () => ORDER_.map(id => [id, SHOTS[id].n]);
const post = async (url) => { const r = await fetch(url, { method: 'POST', body: readFrame() }); if (!r.ok) throw Error('post ' + r.status); };
async function still(id, t, N = 16) { const a = performance.now(), S = SHOTS[id]; if (!S) throw Error('no shot ' + id); drawFrame(S, round(t * FPS_), N); await post(`/shot?w=${W}&h=${H}&name=${id}-${t}`); return `${id} ${t}  ${((performance.now() - a) / 1000).toFixed(2)} s  ${(stat.tris / N / 1e6).toFixed(2)} M tris/picture  ${stat.calls / N | 0} calls`; }
async function renderFrames(id, a, b) { const S = SHOTS[id]; for (let f = a; f < b; f++) { drawFrame(S, f, S.N || 24); if (window.LOST || gl.isContextLost()) throw Error('graphics context lost'); await post('/frame'); } return 1; }
window.MAIN = (async () => {
  try { const T = [performance.now()], lap = n => { gl.finish(); T.push(performance.now()); console.log(n, ((T.at(-1) - T.at(-2)) / 1000).toFixed(1) + ' s'); };
    buildEarth(); lap('earth'); await new Promise(r => setTimeout(r)); buildDragon(); lap('dragon'); buildPort(); buildModules(); buildTruss(); buildArm(); lap('station'); initView(); lap('programs');
    let n = 0; for (const o of ST) n += o.g.tris; const dn = [DR.body, DR.trunk, DR.nose, DR.ring].reduce((a, g) => a + g.tris, 0); console.log('model ' + JSON.stringify({ station: n, dragon: dn, wing: PORT.saw.tris, parts: ST.length })); window.READY = true;
  } catch (e) { window.FAILED = String(e.stack || e); }
})();
