// Pictures for the page: node src/render.mjs figures WORKDIR
GLSL.show_fs = 'in vec2 uv;out vec4 o;uniform sampler2D tC;uniform int uK;void main(){vec4 c=texture(tC,uv);o=vec4(uK==1?c.rgb*step(.5,c.a):c.rgb,1.);}';
// two views the film does not have: the whole gorge from the air, and the macaw standing still for a portrait
shot('set', 1, { sun: SUNS.left, exp: .72, haze: [.0014, 30, .8, 1], con: .22, sat: 1.12 }, t => ({ cam: lookAt([58, 92, 128], [0, 12, 14], .95), focus: 150, aper: 0, fogFar: 260 }), { test: 1 });
shot('bird', 1, { sun: SUNS.left, exp: .62, con: .22 }, t => ({ cam: lookAt([1.15, 21.1, 21.5], [0, 20.02, 20], .82), focus: 2.0, aper: .006, birds: [{ p: [0, 20, 20], f: nrm([-.35, .02, .8]), roll: .1, phase: .05, glide: 1, s: 1, v: [0, 0, 0] }], shadow: [[0, 20, 20], 3] }), { test: 1 });
async function figures() {
  const id = 'a3', t = 2.7, S = SHOTS.find(x => x.id === id), f = round(t * FPS), send = async name => { readFrame(); await post('/shot?w=1920&h=1080&name=pg-' + name, pixels.slice()); };
  const pic = async (name, id, t, n, over, see) => { window.OVER = over; window.SEE = see; await still(id, t, n, 'pg-' + name); window.OVER = window.SEE = null; };
  drawFrame(S, f, 1); pass(T_.O, 'show_fs', { tC: T_.G.c[0], uK: 0 }); await send('layer1'); pass(T_.O, 'show_fs', { tC: T_.G.c[1], uK: 1 }); await send('layer2');
  await pic('layer3', id, t, 1, { sunC: [0, 0, 0] }, 1); await pic('layer4', id, t, 1, null, 1); await pic('layer5', id, t, 1, null, 2); await pic('layer6', id, t, 1, null, 3); await pic('layer7', id, t, 16);
  await pic('pass1', 'b1', 2.6, 1); await pic('pass2', 'b1', 2.6, 4); await pic('pass3', 'b1', 2.6, 16); await pic('set', 'set', 0, 24); await pic('bird', 'bird', 0, 24); console.log('figures done');
}
