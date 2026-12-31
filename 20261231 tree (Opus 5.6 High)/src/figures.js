// Pictures for the page: node src/render.mjs figures WORKDIR
GLSL.show_fs = 'in vec2 uv;out vec4 o;uniform sampler2D tC,tD;void main(){vec2 q=vec2(uv.y*.96+.02,1.-uv.x);vec4 a=texture(tC,q),b=texture(tD,q);vec3 c=mix(vec3(.93,.87,.84),vec3(.30,.06,.10),a.r);c=mix(c,vec3(.75,.38,.32),a.g*.7*(1.-a.r));c*=.55+.9*b.a;o=vec4(a.a<.5?vec3(.115,.055,.075):c,1.);}';
async function figures() {
  const pic = async (name, id, t, n, over) => { window.OVER = over; await still(id, t, n, 'pg-' + name); window.OVER = null; }, tree = async (name, q, n = 32) => { Object.assign(GARDEN, { age: 1, year: .32, yaw: 0, tilt: .03, near: 1, wind: 0, clock: 3 }, q); await pic(name, 'garden', 0, n); };
  let k = 1; for (const [age, year] of [[.0062, .3], [.0145, .3], [.07, .3], [.30, .3], [1, .3]]) await tree('age' + k++, { age, year, near: .9 });
  k = 1; for (const year of [.02, .34, .62, .85]) await tree('year' + k++, { year });
  await pic('pass1', 'c3', 2.4, 1); await pic('pass2', 'c3', 2.4, 4); await pic('pass3', 'c3', 2.4, 36);
  await pic('light1', 'g1', 1, 32, { sunC: [0, 0, 0], glow: [0, 0, 0] }); await pic('light2', 'g1', 1, 32, { amb: 0, fill: 0 }); await pic('light3', 'g1', 1, 32);
  pass(T_.O, 'show_fs', { tC: TX.leafA, tD: TX.leafB }); readFrame(); await post('/shot?w=1920&h=1080&name=pg-leaf1', pixels.slice()); await pic('leaf2', 'c1', 7.4, 32); await pic('leaf3', 'c2', 3.2, 32); console.log('figures done');
}
// where every leaf sits and when it was born, for the birthday map: x, y and birth as one byte each, base64
function birthdays() {
  const b = new Uint8Array(TREE.nl * 3), V = TREE.LV; for (let i = 0; i < TREE.nl; i++) { const o = i * 16; b[i * 3] = clamp((V[o] + 5) / 10) * 255; b[i * 3 + 1] = clamp(V[o + 1] / 8.2) * 255; b[i * 3 + 2] = clamp(V[o + 7]) * 255; }
  let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return { leaves: btoa(s), wood: TREE.segs.map(q => q.filter((_, i) => q.length < 60 || i % 6 === 0).map(p => [round(p.p[0] * 100), round(p.p[1] * 100), round(p.r * 1000), round(p.b * 1000)])) };
}
