// Pictures for the page: node src/render.mjs figures WORKDIR
async function figures() {
  const T = 13.7, S = .6667, pic = (name, t, n, o = {}) => still(t, n, S, { name: 'pg-' + name, clean: 1, ...o });
  await pic('layer1', T, 16, { dbg: 3 }); await pic('layer2', T, 16, { dbg: 4 }); await pic('layer3', T, 1, { dbg: 1, raw: 1 }); await pic('layer4', T, 1, { dbg: 1 }); await pic('layer5', T, 40, { dbg: 2 }); await pic('layer6', T, 40);
  await pic('pass1', 19.0, 1); await pic('pass2', 19.0, 4); await pic('pass3', 19.0, 40);
  // the set from places the film never goes
  const keep = camAt, from = (eye, to, fov) => { camAt = (t, w) => { const f = nrm(sub(to, eye)), r = nrm(cross(f, [0, 1, 0])); return { ...keep(t, w), eye, f, r, u: cross(r, f), fov, focus: len3(sub(to, eye)), ap: 0 }; }; };
  from([34, 30, 690], [0, 0, 630], 50); await pic('set', 22.6, 40); camAt = keep; console.log('figures done');
}
