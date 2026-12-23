// Synthesised sound: engine orders following the revs, rain on the roof, tyre spray and the wiper. Off until asked for.
const Sound = (() => {
  let ctx, on = false, master, eng = [], eg, rain, road, wip;
  function noise(sec, f) { const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); let s = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; s = s * f + w * (1 - f); d[i] = s; } return b; }
  function start() {
    ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = 0; const comp = ctx.createDynamicsCompressor(); master.connect(comp).connect(ctx.destination);
    eg = ctx.createGain(); const sh = ctx.createWaveShaper(), c = new Float32Array(512); for (let i = 0; i < 512; i++) c[i] = Math.tanh((i / 256 - 1) * 2.6); sh.curve = c; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 950; eg.connect(sh).connect(lp).connect(master); eg.lp = lp;
    for (const [mul, g, type] of [[.5, .30, 'sawtooth'], [1, .42, 'sawtooth'], [1.5, .16, 'square'], [2, .24, 'sawtooth'], [3.02, .10, 'sawtooth'], [4.5, .05, 'square']]) { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; a.gain.value = g; o.connect(a).connect(eg); o.start(); eng.push([o, mul]); }
    const loop = (buf, type, f, q) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(master); s.start(); return { g, b }; };
    const w = noise(3, 0); rain = loop(w, 'highpass', 2600, .3); road = loop(noise(3, .9), 'bandpass', 420, .5); wip = loop(w, 'bandpass', 900, 1.4);
  }
  return {
    get on() { return on; },
    toggle() { if (!ctx) start(); on = !on; ctx.resume(); master.gain.setTargetAtTime(on ? .34 : 0, ctx.currentTime, .15); return on; },
    update(o, t, studio, paused) {
      if (!on) return; const n = ctx.currentTime, f = o.rpm / 60 * 2, set = (p, v, k = .05) => p.setTargetAtTime(v, n, k); master.gain.setTargetAtTime(paused ? 0 : .34, n, .08);
      for (const [os, mul] of eng) set(os.frequency, f * mul * (1 + noise1(t * 21, mul) * .006), .03); set(eg.gain, (.16 + .30 * o.throttle) * (studio ? .5 : 1)); set(eg.lp.frequency, 420 + 1500 * o.throttle * o.rpm / 7600);
      set(rain.g.gain, studio ? .008 : .030 + .012 * noise1(t * 2, 5)); set(road.g.gain, (studio ? .15 : 1) * o.v / 30 * .55); set(road.b.frequency, 260 + o.v * 14); set(wip.g.gain, studio ? 0 : .035 * pow(abs(cos(t * TAU / Car.WM)), 2));
    }
  };
})();
