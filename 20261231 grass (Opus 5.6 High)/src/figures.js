// Pictures and counts for the page: node src/render.mjs figures WORKDIR
const RINGS = 'vec3[4](vec3(.95,.30,.10),vec3(1.,.76,.06),vec3(.16,.62,.30),vec3(.28,.36,.86))';
async function figures(k = 1) {
  const pic = async (name, id, t, n, over) => { window.OVER = over; console.log(name, await still(id, t, max(1, round(n * k)), 'pg-' + name)); window.OVER = null; }, meadow = async (name, q, n = 32) => { Object.assign(GARDEN, { yaw: .12, tilt: -.06, high: .8, wind: .35, hour: .06, clock: 3, blow: 0 }, q); await pic(name, 'garden', 0, n); };
  await pic('pass1', 'a3', 2.6, 1); await pic('pass2', 'a3', 2.6, 4 / k); await pic('pass3', 'a3', 2.6, 40);
  await pic('light1', 'b3', 2.4, 28, { sunC: [0, 0, 0], glow: [0, 0, 0] }); await pic('light2', 'b3', 2.4, 28, { amb: 0, fill: 0 }); await pic('light3', 'b3', 2.4, 28);
  await pic('plants', 'plants', 0, 32); await meadow('live', { blow: 4.2, wind: .45 }); const low = { hour: .25, high: 1.15, tilt: -.25, wind: .3 }; await meadow('ring1', low);
  // the same picture with every blade painted by the ring it belongs to
  const keep = GLSL.grass_fs; GLSL.grass_fs = 'uniform highp vec4 uGLod;' + keep.replace(/o=vec4\(c,1\.\);\}\s*#endif/, `int r=uGLod.y<.7?0:uGLod.y<1.5?1:uGLod.y<4.?2:3;o=vec4(${RINGS}[r]*(.10+1.9*dot(c,vec3(.3,.6,.1))),1.);}\n#endif`); for (const q in PROGS) if (q.includes('grass')) delete PROGS[q];
  await meadow('ring2', low); GLSL.grass_fs = keep; for (const q in PROGS) if (q.includes('grass')) delete PROGS[q]; console.log('figures done');
}
// how much grass the camera has in reach, shot by shot
function facts() {
  const o = { shots: {}, trees: LAND.trees.length, stag: ACT.stag.n / 3, flora: Object.fromEntries(Object.keys(SPEC).map(q => [q, FLORA[q][0].n / 3])) }; for (const s of SHOTS) if (!s.test) { let m = 0; for (let t = 0; t < s.n / FPS; t += .5) { const q = state(s, t); if (!q.meadow) continue; gatherGrass(viewPlanes(q.cam, 1.08), q.cam.p, q.grassFar ?? 170); m = max(m, GRASS.tiles.reduce((a, T, i) => a + T.inst.count * [1000, 1700, 2100, 5200][i], 0)); } o.shots[s.id] = m; } return o;
}
