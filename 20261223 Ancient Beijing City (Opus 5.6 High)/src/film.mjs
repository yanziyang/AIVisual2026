// Puts one frame together: picture + cloud + smoke + crows, then the emperor, then snow, then the grade.
// The details page runs this same file at a smaller size (FILM_SIZE) and leaves out passes with the options of render().
import { gust, travel } from './wind.mjs'; import * as S from './shaders.mjs'; import { flock, draw, rng } from './crows.mjs';
import { bodyGrid, panelGrid, gridIndex, sizes } from './figure.mjs'; import { scene } from './scene.mjs';
const W = 1920, H = 1080, FPS = 60, SECONDS = 10, [RW, RH] = globalThis.FILM_SIZE || [W, H], canvas = document.getElementById('c'); canvas.width = RW; canvas.height = RH;
const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true }); if (!gl) throw Error('no WebGL2'); if (!gl.getExtension('EXT_color_buffer_float')) throw Error('no float targets'); gl.getExtension('OES_texture_float_linear');
function program(v, f) { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), name = a.name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, a.name); } return { p, u, a: n => gl.getAttribLocation(p, n) }; }
function texture(src, mip = false) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; }
const picture = n => new Promise((ok, no) => { const i = new Image; i.onload = () => ok(i); i.onerror = () => no(Error('missing ' + n)); i.src = '/layers/' + n; });
const [palace, sky, mask, body, panel] = await Promise.all(['palace.png', 'sky.png', 'mask.png', 'body.png', 'panel.png'].map(picture));
const T = { palace: texture(palace), sky: texture(sky), mask: texture(mask), body: texture(body, true), panel: texture(panel, true) };
const probe = new OffscreenCanvas(W, H).getContext('2d'); probe.drawImage(mask, 0, 0); const md = probe.getImageData(0, 0, W, H).data, roofAt = x => { let y = 0; x = Math.round(x); while (y < H - 1 && md[(y * W + x) * 4] > 127) y++; return y; };
for (const g of scene.crows) if (g.roof) { const p = g.perch; g.perch = r => { const [x] = p(r); return [x, roofAt(x)]; }; }
const crowCanvas = new OffscreenCanvas(W, H), cc = crowCanvas.getContext('2d', { willReadFrequently: true }), birds = flock(scene.crows, SECONDS); T.crows = texture(crowCanvas);

const P = { plate: program(S.quad, S.plate), fig: program(S.figureV, S.figureF), shadow: program(S.quad, S.shadowF), snow: program(S.snowV, S.snowF), grade: program(S.quad, S.grade) };
const fbo = gl.createFramebuffer(), hdr = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, hdr); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, RW, RH); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, hdr, 0);
// the figure is drawn in its own multisampled layer first, for clean edges
const ms = gl.createFramebuffer(), msr = gl.createRenderbuffer(), figT = gl.createTexture(), figF = gl.createFramebuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msr); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA16F, RW, RH); gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msr);
gl.bindTexture(gl.TEXTURE_2D, figT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, RW, RH); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, figF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, figT, 0);
P.copy = program(S.quad, `#version 300 es
precision highp float;uniform sampler2D img;out vec4 o;void main(){o=texelFetch(img,ivec2(gl_FragCoord.xy),0);}`);

const buffer = (data, kind = gl.ARRAY_BUFFER, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, use); return b; };
const vao = f => { const v = gl.createVertexArray(); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; }, attr = (l, n, s, o, div = 0) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, s * 4, o * 4); if (div) gl.vertexAttribDivisor(l, div); };
const unit = buffer(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])), full = Object.fromEntries(['plate', 'shadow', 'grade', 'copy'].map(k => [k, vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, unit); attr(P[k].a('p'), 2, 2, 0); })]));
const grids = Object.fromEntries(Object.entries(sizes).map(([k, [a, b]]) => { const data = new Float32Array((a + 1) * (b + 1) * 5), idx = gridIndex(a, b); let vb; const v = vao(() => { vb = buffer(data, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); attr(P.fig.a('pos'), 2, 5, 0); attr(P.fig.a('tex'), 2, 5, 2); attr(P.fig.a('shade'), 1, 5, 4); buffer(idx, gl.ELEMENT_ARRAY_BUFFER); }); return [k, { data, vb, v, n: idx.length }]; }));

// Snow: more flakes the farther away, as in a real volume of air. Sorted so the ones behind the emperor come first.
const r = rng(41), N = scene.snow.count, far = [], near = []; for (let i = 0; i < N; i++) { const [a, b] = scene.snow.depth, d = (a ** 1.9 + (b ** 1.9 - a ** 1.9) * r() ** 1.0) ** (1 / 1.9); (d > scene.figure.depth ? far : near).push([r(), r(), d, r(), r(), r(), r(), r()]); }
for (let i = 0; i < scene.snow.close; i++) near.push([r(), r(), 1.6 + 9 * r() ** .8, r(), r(), r(), r(), r()]);
const flakes = a => { const n = a.length, b = new Float32Array(a.flat()); return { n, v: vao(() => { buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); attr(P.snow.a('p'), 2, 2, 0); buffer(b); attr(P.snow.a('seed'), 4, 8, 0, 1); attr(P.snow.a('kind'), 4, 8, 4, 1); }) }; }, snowFar = flakes(far), snowNear = flakes(near);

const bind = (i, t, l) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, i); };
const tri = v => { gl.bindVertexArray(v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
function render(frame, opt = {}) {
  const t = frame / FPS, tr = travel(t), g = gust(t), C = scene.camera, F = scene.figure; gl.viewport(0, 0, RW, RH); gl.disable(gl.BLEND);
  draw(cc, opt.nocrows ? [] : birds, frame); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.crows); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, crowCanvas);
  let p = P.plate, u = p.u; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.useProgram(p.p); bind(0, T.palace, u.palace); bind(1, T.sky, u.sky); bind(2, T.mask, u.mask); bind(3, T.crows, u.crows);
  gl.uniform1f(u.t, t); gl.uniform1f(u.trav, tr); gl.uniform1f(u.gustNow, opt.nodrift ? -9 : g); gl.uniform1f(u.horizon, C.horizon); gl.uniform4fv(u.smoke, scene.smoke.flatMap(s => s.at)); gl.uniform4fv(u.smokeB, scene.smoke.flatMap(s => opt.nosmoke ? [s.how[0], s.how[1], 0, s.how[3]] : s.how)); gl.uniform1f(u.still, opt.nocloud ? 1 : 0); tri(full.plate);
  // figure
  if (!opt.nofigure) {
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(P.shadow.p); for (const s of F.shadows) { gl.uniform4fv(P.shadow.u.s, s); tri(full.shadow); }
    bodyGrid(F.body, t, grids.body.data); panelGrid(F.panel, t, grids.panel.data);
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(P.fig.p); gl.uniform3fv(P.fig.u.tint, F.tint);
    const k = F.height / F.body.tall; for (const n of ['body', 'panel']) { const G = grids[n], d = G.data, o = new Float32Array(d); for (let i = 0; i < o.length; i += 5) { o[i] = F.at[0] + (d[i] - F.body.feet[0]) * k; o[i + 1] = F.at[1] + (d[i + 1] - F.body.feet[1]) * k; } gl.bindBuffer(gl.ARRAY_BUFFER, G.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, o); bind(0, T[n], P.fig.u.img); gl.bindVertexArray(G.v); gl.drawElements(gl.TRIANGLES, G.n, gl.UNSIGNED_SHORT, 0); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, figF); gl.blitFramebuffer(0, 0, RW, RH, 0, 0, RW, RH, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }
  const snow = L => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const q = P.snow; gl.useProgram(q.p); gl.uniform1f(q.u.t, t); gl.uniform1f(q.u.trav, tr); gl.uniform1f(q.u.travB, travel(t - 1 / 100)); gl.uniform1f(q.u.horizon, C.horizon); gl.uniform1f(q.u.focal, C.focal); gl.uniform1f(q.u.camH, C.height); gl.uniform2f(q.u.range, 0, 999); gl.bindVertexArray(L.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, L.n); };
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); if (!opt.nosnow) snow(snowFar);
  if (!opt.nofigure) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(P.copy.p); bind(0, figT, P.copy.u.img); tri(full.copy); }
  if (!opt.nosnow) snow(snowNear);
  gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(P.grade.p); bind(0, hdr, P.grade.u.img); gl.uniform1f(P.grade.u.frame, opt.nograin ? 0 : frame % 211); gl.uniform1f(P.grade.u.expo, scene.exposure); gl.uniform1f(P.grade.u.plain, opt.nograde ? 1 : 0); tri(full.grade); gl.bindVertexArray(null);
  const e = gl.getError(); if (e) throw Error('GL error ' + e);
}
const pixels = new Uint8Array(RW * RH * 4), read = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, RW, RH, gl.RGBA, gl.UNSIGNED_BYTE, pixels); return pixels; };
window.render = render;
window.still = async (t, name, opt) => { render(Math.round(t * FPS), opt); await fetch('/still?name=' + name, { method: 'POST', body: read() }); };
window.frames = async (from, n) => { let last = null; for (let i = 0; i < n; i++) { render(from + i); const b = read().slice(); await last; last = fetch('/frame', { method: 'POST', body: b }); } await last; };
window.READY = true;
