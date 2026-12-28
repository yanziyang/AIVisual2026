// Pictures and numbers for "How it was made.html": the real renderer with parts of it switched off. Used only by page.mjs, never by the film.
const F_CLAY = `in vec3 vP,vN;out vec4 o;uniform vec3 uCam;void main(){vec3 N=normalize(vN);float a=.5+.5*dot(N,normalize(vec3(-.35,.75,-.55))),D=length(vP-uCam);o=vec4(vec3(.62,.66,.68)*(.03+.60*a*a*a)*mix(1.,.8,min(D/900.,1.)),D);}`;
// the rock formula itself, without any triangles: a ray per pixel walks until the formula says "inside"
const F_WALK = body => `in vec2 uv;out vec4 o;uniform vec3 uCam;uniform mat3 uRay;${G_NOISE}${body}
void main(){vec3 d=normalize(uRay*vec3(uv*2.-1.,1.));float t=1.,v=-1.;vec3 p;for(int i=0;i<230;i++){p=uCam+d*t;v=FIELD(p);if(v>-.02)break;t+=clamp(-v*.62,.12,26.);if(t>2300.||p.y<380.)break;}
 vec3 sky=mix(vec3(.80,.86,.87),vec3(.62,.74,.78),sat(uv.y));if(v<=-.02){o=vec4(sky,1.);return;}
 float e=max(.10,t*.0009);vec2 k=vec2(1,-1);vec3 n=-normalize(k.xyy*FIELD(p+k.xyy*e)+k.yyx*FIELD(p+k.yyx*e)+k.yxy*FIELD(p+k.yxy*e)+k.xxx*FIELD(p+k.xxx*e)+1e-9);
 float a=.5+.5*dot(n,normalize(vec3(.75,.55,-.35)));vec3 c=mix(vec3(.10,.14,.16),vec3(.93,.91,.86),a*a);o=vec4(mix(c,sky,1.-exp(-t/2600.)),1.);}`;
window.figures = async only => {
  const out = {}, byId = i => SHOTS.find(s => s.id === i), want = n => !only || only.split(',').includes(n);
  const pic = async (name, S, fr, N) => { drawFrame(S, fr, N); readFrame(); await post('/shot?name=pg-' + name, pixels.slice()); await nextTick(); };
  const with_ = (S, o, f) => ({ ...S, ...o, at: t => { const s = S.at(t); return { ...s, ...f(s) }; } });
  // 1. one frame in the crack, light by light
  if (want('light')) {
    const S = byId('b1'), fr = 54, G0 = TX.gi, rock = R.rock, man = R.man, t0 = fr / FPS, still = f => { const s0 = S.at(t0); return with_(S, { shutter: 1e-4, at: () => s0 }, f); };
    const bare = s => ({ haze: 0, cloud: 0, puffs: null, dust: null });
    R.rock = program(V_ROCK, F_CLAY); R.man = program(V_MAN, F_CLAY); await pic('light-0', still(s => ({ ...bare(s), look: { ...s.look, desat: 1, flare: 0, bloom: .03 } })), fr, 12); R.rock = rock; R.man = man;
    const none = () => { const t = tex3(4, 4, 4, gl.RGBA16F, gl.CLAMP_TO_EDGE); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_3D, t); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, 4, 4, 4, gl.RGBA, gl.FLOAT, new Float32Array(256)); return t; };
    TX.gi = [none(), none(), none()]; await pic('light-1', still(bare), fr, 12); TX.gi = G0;
    await pic('light-2', still(bare), fr, 12); await pic('light-3', still(s => ({ puffs: null, dust: null })), fr, 12); await pic('light-4', S, fr, 16);
  }
  // 2. the same moment made of more and more images
  if (want('samples')) for (const [n, N, raw] of [['raw1', 1, 1], ['raw4', 4, 1], ['raw10', 10, 1], ['film', 10], ['forty', 40]]) await pic('n-' + n, { ...byId('b3'), raw }, 150, N);
  // 3. the cloud, coarse to fine
  if (want('cloud')) {
    const S = byId('d1'), fr = 62, vol = R.vol, swap = (a, b) => { const s = F_VOL.split(a).join(b); if (s === F_VOL) throw Error('cloud text not found'); return program(FSQ, s); };
    await pic('cloud-0', with_(S, {}, () => ({ cloud: 0, haze: 0 })), fr, 12);
    R.vol = swap('float d=s*1.15+(m.y-.60)*1.9+(m.z-.55)*.9;', 'float d=s*1.15;return d;'); await pic('cloud-1', S, fr, 12);
    R.vol = swap('if(fine&&d<1.3)', 'if(false)'); await pic('cloud-2', S, fr, 12); R.vol = vol; await pic('cloud-3', S, fr, 12);
  }
  // 4. the rock formula, coarse to fine, drawn straight from the formula
  if (want('rock')) {
    const w = W, h = H, C = camAt([-150, 905, 330], [30, 838, 820], 74), m = camMat(C), T = target(w, h, gl.RGBA8);
    const cut = 'float d=bulk(p,P);if(d<-40.||d>40.)return d;', stages = [G_ROCK.replace(cut, 'float d=bulk(p,P);return d;'), G_ROCK.replace('r+=6.4*gn', 'if(p.z>-1e5){d+=r*A;return d;}r+=6.4*gn'), G_ROCK];
    for (let i = 0; i < 3; i++) { const P = program(FSQ, F_WALK(stages[i]), 'FIELD=rock'); bindT(T); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); use(P, { uCam: C.p, uRay: m.ray, tPath: TX.path, tN: TX.noise }); gl.enable(gl.SCISSOR_TEST); for (let y = 0; y < h; y += 60) for (let x = 0; x < w; x += 160) { gl.scissor(x, y, 160, 60); fsq(); gl.finish(); } gl.disable(gl.SCISSOR_TEST); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels); await post('/shot?name=pg-rock-' + i, pixels.slice()); await nextTick(); }
  }
  // 5. once around the pilot, in the light at the end of the film
  if (want('turn')) for (let i = 0; i < 36; i++) { const s = PATH.sOf(2300), a = i / 36 * 2 * PI, m = flyer(s, .4), S = { id: 'turn', n: 1, shutter: .3, at: t => { const q = flyer(s, .4 + t); q.M = m.M; q.H = m.H; q.p = m.p; const c = add(m.p, m.f, -.12); return { cam: camAt(add(c, [sin(a) * 2.9, .75, -cos(a) * 2.9]), c, 50), man: q, look: { exp: .50, flare: .4 } }; } }; await pic('turn-' + String(i).padStart(2, '0'), S, 0, 8); }
  // 6. numbers: flight line, skyline beside it, slices through the crack
  if (want('data')) {
    out.path = []; for (let z = 0; z <= 2560; z += 10) out.path.push([z, +PATH.y(z).toFixed(1), +PATH.x(z).toFixed(1)]);
    const Zs = [], P = []; for (let z = -60; z <= 1700; z += 10) Zs.push(z); const X = [-48, -40, -32, -24, 24, 32, 40, 48], Y = []; for (let y = 1256; y >= 400; y -= 8) Y.push(y); for (const z of Zs) for (const x of X) for (const y of Y) P.push([PATH.x(z) + x, y, z]);
    const v = probe(P); out.sky = Zs.map((z, i) => { let top = 0; for (let a = 0; a < X.length; a++) for (let b = 0; b < Y.length; b++) if (v[(i * X.length + a) * Y.length + b] > 0) { top = max(top, Y[b]); break; } return [z, top]; });
    // 1 bit a point: rock or air, 72 x 72 m around the pilot, half a metre apart
    const n = 144; out.cuts = { n, step: .5, z: [], rows: [], roll: [], half: [] }; for (let z = 620; z <= 1090; z += 10) { const Q = [], c = PATH.p(z); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) Q.push([c[0] + (i - n / 2 + .5) * .5, c[1] + (n / 2 - j - .5) * .5, z]); const q = probe(Q), b = new Uint8Array(n * n / 8); q.forEach((d, i) => { if (d > 0) b[i >> 3] |= 128 >> (i & 7); }); out.cuts.z.push(z); out.cuts.rows.push(btoa(String.fromCharCode(...b))); const h = heading(PATH.sOf(z), 56), m = flyer(PATH.sOf(z), 0); out.cuts.roll.push(+atan2(m.X[1], -m.X[0]).toFixed(3)); }
    delete out.cuts.half; out.check = Object.fromEntries(window.check().split('\n').map(l => { const i = l.indexOf(' '); return [l.slice(0, i), JSON.parse(l.slice(i + 1))]; })); out.events = window.events(); out.tris = ROCK.mesh ? 10.61 : 0;
  }
  return out;
};
