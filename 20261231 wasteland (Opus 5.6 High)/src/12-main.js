// What the render script calls.
const FPSM = 24, list = () => ORDER.map(k => [k, round(SHOTS[k].dur * 24)]), ORDER = typeof CUT === 'undefined' ? Object.keys(SHOTS) : CUT;
const send = (u, b) => fetch(u, { method: 'POST', body: b });
async function shot(id, t, n = 8, name) { const t0 = performance.now(); stat.tris = 0; await frame(id, t, n, round(t * 24)); const p = grab(), e = gl.getError(); await send(`/shot?name=${name || id + '-' + t}`, p); return `${id} ${t} ${((performance.now() - t0) / 1000).toFixed(2)} s, ${(stat.tris / 1e6).toFixed(1)} M triangles${e ? ' GLERR ' + e : ''}${window.LOST ? ' LOST' : ''}`; }
async function renderShot(id, a, b, n) { for (let f = a; f < b; f++) { await frame(id, f / 24, n, f); const p = grab(); if (window.LOST) throw Error('context lost'); await send('/frame', p); } }
const START = () => { let f = 0; const o = {}; for (const k of ORDER) { o[k] = f / 24; f += round(SHOTS[k].dur * 24); } o.end = f / 24; return o; };
(async () => { try { initRender(); window.READY = true; } catch (e) { console.log(e.stack); window.FAILED = e.message; } })();
window.ready = () => 1;
