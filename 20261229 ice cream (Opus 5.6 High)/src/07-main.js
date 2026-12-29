const FRAMES = 385, post = async (u, a) => { const r = await fetch(u, { method: 'POST', body: a }); if (!r.ok) throw Error(await r.text()); };
async function shot(t, N, scale, name, opt) { const a = performance.now(); traceFrame(t, N, scale, opt); await post(`/shot?name=${name || 's' + t.toFixed(2)}&w=${R.w}&h=${R.h}`, pixels()); return `${t} ${((performance.now() - a) / 1000).toFixed(1)} s`; }
async function renderFrames(a, b, N) { for (let i = a; i < b; i++) { if (window.LOST) throw Error('context lost'); traceFrame((i + .5) / 24, N, 1); await post('/frame', pixels()); } }
// pictures for the page: the same view built up layer by layer, one picture at three stages of light, and the set from outside
async function figures() {
  const o = { cam: camera(12.5), focus: keyed(FOCUS, 12.5) }, laps = [...LAPS], tubes = [...TUBES], rebake = () => { for (const v of Object.values(R.cream)) gl.deleteTexture(v.tex); R.cream = bakeMound(); };
  LAPS.length = TUBES.length = 0; rebake(); await shot(-3, 48, 2 / 3, 'pg-build1', o); TUBES.push(...tubes); rebake(); await shot(-3, 48, 2 / 3, 'pg-build2', o); LAPS.push(...laps); rebake(); await shot(-3, 48, 2 / 3, 'pg-build3', o); await shot(12.5, 48, 2 / 3, 'pg-build4');
  await shot(4.4, 1, 2 / 3, 'pg-light1', { raw: true }); await shot(4.4, 48, 2 / 3, 'pg-light2', { raw: true }); await shot(4.4, 48, 2 / 3, 'pg-light3');
  const p = [330, 330, 360], d = norm(sub([-40, -45, -20], p)), r = norm(cross(d, [0, 1, 0])); return shot(4.4, 48, 2 / 3, 'pg-set', { cam: { p, r, u: cross(r, d), d, f: 1750 }, focus: [0, 0, 0], ap: 1 });
}
if (!window.PAGE) (async () => { try { setup(); window.READY = true; } catch (e) { window.FAILED = String(e.stack || e); } })();
