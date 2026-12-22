// Start-up painting of the tiling maps and the sky panorama
function bakeTextures() {
  const once = (src, w, h, fmt, wrap, mips, vals = {}) => {
    const t = GLX.tex(w, h, { fmt, wrap, mips }), f = GLX.fbo(t), p = GLX.prog('bake', src[0], src[1]);
    GLX.bind(f); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); GLX.use(p, vals); GLX.full(); if (mips) GLX.mips(t);
    gl.deleteFramebuffer(f.f); return t;
  };
  const K = new Float32Array(256); let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 64; i++) {
    const f = Math.floor(1 + Math.pow(i / 64, 1.5) * 34), a = (r() - .5) * 2.6 + (i % 5 === 0 ? Math.PI * r() : 0);
    let kx = Math.round(f * Math.cos(a)), ky = Math.round(f * Math.sin(a)); if (!kx && !ky) kx = 1;
    const k = Math.hypot(kx, ky); K.set([kx, ky, .0195 / Math.pow(k, 1.12), r() * TAU], i * 4);
  }
  return {
    water: once(S.waterBake, 512, 512, 'rgba16f', 'repeat', true, { uK: K }),
    foam: once(S.foamBake, 1024, 1024, 'rgba8', 'repeat', true),
    puff: once(S.puffBake, 512, 512, 'rgba8', 'clamp', true),
  };
}
function* bakeSky(w = 2048, h = 512) {
  const t = GLX.tex(w, h, { fmt: 'rgba16f', wrap: 'clamp', mips: true }), f = GLX.fbo(t), p = GLX.prog('sky', ...S.skyBake), N = 32;
  gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  for (let i = 0; i < N; i++) {
    GLX.bind(f); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.scissor(i * w / N, 0, w / N, h);
    GLX.use(p, {}); GLX.full(); gl.disable(gl.SCISSOR_TEST); gl.finish();
    yield (i + 1) / N;
  }
  GLX.mips(t); return t;
}
