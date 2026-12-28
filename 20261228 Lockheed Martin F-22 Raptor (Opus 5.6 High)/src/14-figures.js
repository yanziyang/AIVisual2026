// Pictures and data for "How it was made.html" (src/page.mjs asks for them through render.mjs figures).
if (location.search.includes('keep')) window.KEEP = 1; // the page also wants the aircraft itself
const b64_ = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
async function figures(what = 'layers,samples,paint,data') {
  const want = what.split(','), snap = async name => { readFrame(); await post(`/shot?name=pg-${name}`, pixels.slice()); };
  if (want.includes('layers')) { const s = SHOTS.find(x => x.id === 'e3'), f = round(2.2 * FPS); for (const [i, n] of [[1, 1], [2, 1], [3, 1], [4, 14], [9, 14]]) { window.STEP = i; drawFrame(s, f, n); await snap('step-' + i); } window.STEP = 0; }
  if (want.includes('samples')) { const s = SHOTS.find(x => x.id === 'd2'), f = round(1 * FPS); for (const n of [1, 2, 4, 14]) { drawFrame(s, f, n); await snap('n-' + n); } }
  if (want.includes('paint')) { const p = program(FSQ, 'in vec2 uv;out vec4 o;uniform sampler2D tC;void main(){o=vec4(texture(tC,uv).rgb,1.);}'); for (const k of ['rt', 'rb', 'rs']) { bindT(R.O); gl.disable(gl.BLEND); use(p, { tC: PAINT[k] }); fsq(); await snap('paint-' + k); } }
  if (!want.includes('data')) return {};
  const o = { shots: SHOTS.map(s => ({ id: s.id, n: s.n, ev: s.ev || {}, slow: s.warp ? Array.from({ length: Math.ceil(s.n / 2) }, (_, i) => +(s.warp.v((i + .5) * 2 / FPS) * (s.id === 'e1' ? 1.55 : 1)).toFixed(3)) : 0 })), tris: { raptor: HULLS.raptor.tris, bandit: HULLS.bandit.tris } };
  if (window.MESH) { // 18 bytes a corner: place, direction, sky light, material, part, place on the paint sheet
    const m = window.MESH, b = new ArrayBuffer(m.n * 18), v = new DataView(b), Q = 3000; for (let q = 0; q < m.n; q++) { for (let k = 0; k < 3; k++) { v.setInt16(q * 18 + k * 2, round(m.f[q * 8 + k] * Q), true); v.setInt8(q * 18 + 6 + k, round(m.s[q * 16 + 6 + k] / 32767 * 127)); } v.setUint8(q * 18 + 9, round(clamp(m.s[q * 16 + 9] / 32767) * 255)); v.setUint8(q * 18 + 10, m.u8[q * 32 + 20]); v.setUint8(q * 18 + 11, m.u8[q * 32 + 21]); v.setUint8(q * 18 + 12, m.u8[q * 32 + 22]); v.setUint8(q * 18 + 13, 0); v.setInt16(q * 18 + 14, clamp(round(m.f[q * 8 + 6] * 1500), -32768, 32767), true); v.setInt16(q * 18 + 16, clamp(round(m.f[q * 8 + 7] * 1500), -32768, 32767), true); }
    const K = 12, tab = (i, fn) => Array.from({ length: 2 * K + 1 }, (_, k) => [...HULLS.raptor.parts(fn((k - K) / K))[i]].map(x => +x.toFixed(4))), A = .7, P = {}; // every moving part as 25 positions between -0.7 and +0.7 radians; the doors between shut and open
    for (const i of [1, 2]) P[i] = tab(i, x => ({ elev: x * A })); for (const i of [3, 4]) P[i] = tab(i, x => ({ rud: x * A })); for (const i of [5, 6]) P[i] = tab(i, x => ({ flap: -x * A })); P[7] = tab(7, x => ({ ail: -x * A / 1.2 })); P[8] = tab(8, x => ({ ail: x * A / 1.2 })); for (const i of [9, 10]) P[i] = tab(i, x => ({ noz: x * A })); for (const i of [11, 12]) P[i] = tab(i, x => ({ bay: max(.0001, (x + 1) / 2) }));
    o.mesh = { n: m.n, ns: m.ns, ni: m.I.length, v: b64_(new Uint8Array(b)), i: b64_(m.n < 65536 ? new Uint16Array(m.I) : m.I), parts: P }; }
  o.path = 1; return o;
}
