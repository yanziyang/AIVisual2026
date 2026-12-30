// Smooth outlines. Where something moves, the engine starts a pixel afresh from one camera ray, and its outline comes out in
// steps. This pass finds such steps in the finished picture and blends along them (after T. Lottes, "FXAA", quality version).
const VS = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.), 0., 1.); }`;
const FS = `#version 300 es
precision highp float; uniform sampler2D T; uniform vec2 px; out vec4 c;
float L(vec2 p) { return dot(textureLod(T, p, 0.).rgb, vec3(.299, .587, .114)); }
void main() {
  vec2 p = gl_FragCoord.xy * px; vec3 me = textureLod(T, p, 0.).rgb; float m = dot(me, vec3(.299, .587, .114));
  float n = L(p + vec2(0, -1) * px), s = L(p + vec2(0, 1) * px), w = L(p + vec2(-1, 0) * px), e = L(p + vec2(1, 0) * px), hi = max(m, max(max(n, s), max(w, e))), lo = min(m, min(min(n, s), min(w, e))), range = hi - lo; c = vec4(me, 1.);
  if (range < max(.045, hi * .11)) return;
  float nw = L(p + vec2(-1, -1) * px), ne = L(p + vec2(1, -1) * px), sw = L(p + vec2(-1, 1) * px), se = L(p + vec2(1, 1) * px);
  float eh = abs(nw + ne - 2. * n) + 2. * abs(w + e - 2. * m) + abs(sw + se - 2. * s), ev = abs(nw + sw - 2. * w) + 2. * abs(n + s - 2. * m) + abs(ne + se - 2. * e); bool flat_ = ev >= eh;
  float a = flat_ ? n : w, b = flat_ ? s : e, ga = abs(a - m), gb = abs(b - m); float st = flat_ ? px.y : px.x, mean, g = max(ga, gb) * .25; if (ga >= gb) { st = -st; mean = .5 * (a + m); } else mean = .5 * (b + m);
  vec2 q = p, step_ = flat_ ? vec2(px.x, 0.) : vec2(0., px.y); if (flat_) q.y += st * .5; else q.x += st * .5;
  vec2 q1 = q, q2 = q; float d1, d2, jump = 1.; bool r1 = false, r2 = false;
  for (int i = 0; i < 12; i++) { if (!r1) { q1 -= step_ * jump; d1 = L(q1) - mean; r1 = abs(d1) >= g; } if (!r2) { q2 += step_ * jump; d2 = L(q2) - mean; r2 = abs(d2) >= g; } if (r1 && r2) break; if (i > 4) jump = min(jump + .5, 4.); }
  float t1 = flat_ ? p.x - q1.x : p.y - q1.y, t2 = flat_ ? q2.x - p.x : q2.y - p.y; bool one = t1 < t2; float off = ((one ? d1 : d2) < 0.) != (m - mean < 0.) ? .5 - min(t1, t2) / (t1 + t2) : 0.;
  float sub = clamp(abs((2. * (n + s + w + e) + nw + ne + sw + se) / 12. - m) / range, 0., 1.); sub = sub * sub * (3. - 2. * sub); off = max(off, sub * sub * .55);
  c = vec4(textureLod(T, p + (flat_ ? vec2(0., off * st) : vec2(off * st, 0.)), 0.).rgb, 1.);
}`;
/** Returns a function that takes a canvas and gives its smoothed pixels, first row on top. */
export function smoother(W, H) {
  const canvas = new OffscreenCanvas(W, H), gl = canvas.getContext('webgl2', { antialias: false, alpha: false }), prog = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s); }
  gl.linkProgram(prog); gl.useProgram(prog); gl.uniform2f(gl.getUniformLocation(prog, 'px'), 1 / W, 1 / H); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.viewport(0, 0, W, H);
  const out = new Uint8Array(W * H * 4); return source => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, out); return out; };
}
