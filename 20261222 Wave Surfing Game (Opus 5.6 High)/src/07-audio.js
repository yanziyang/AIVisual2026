// ---------------------------------------------------------------------------
// All sound is synthesised: sea, wind, carving, splashes, and a small
// generative score (soft pads, plucked melody, brushed beat).
// ---------------------------------------------------------------------------
const Sound = {
  ctx: null, on: true, music: true,
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A();
    this.master = c.createGain(); this.master.gain.value = this.on ? .8 : 0; const comp = c.createDynamicsCompressor(); this.master.connect(comp); comp.connect(c.destination);
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.lp.connect(this.master);
    const n = c.sampleRate * 4, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let br = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; br = br * .985 + w * .015; d[i] = w * .35 + br * 3.2; }
    const bed = (type, f, q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = .8 + Math.random() * .4; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.lp); s.start(0, Math.random() * 3); return { f: fl.frequency, g: g.gain, s }; };
    this.roar = bed('lowpass', 260, .4); this.wash = bed('bandpass', 1500, .5); this.wind = bed('bandpass', 620, 1.4); this.carve = bed('highpass', 2600, .6);
    // music bus with a simple echo
    this.mus = c.createGain(); this.mus.gain.value = this.music ? .32 : 0; this.mus.connect(this.master); const dl = c.createDelay(1), fb = c.createGain(), dg = c.createGain(); dl.delayTime.value = .42; fb.gain.value = .42; dg.gain.value = .5; dl.connect(fb); fb.connect(dl); dl.connect(dg); dg.connect(this.mus); this.echo = dl;
    this.next = c.currentTime + .3; this.stepN = 0;
  },
  setOn(v) { this.on = v; if (this.ctx) this.master.gain.setTargetAtTime(v ? .8 : 0, this.ctx.currentTime, .08); },
  setMusic(v) { this.music = v; if (this.ctx) this.mus.gain.setTargetAtTime(v ? .32 : 0, this.ctx.currentTime, .3); },
  frame(g, paused) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime, set = (p, v, k = .12) => p.setTargetAtTime(v, t, k), s = g.s, m = paused ? .25 : 1;
    const near = clamp(1.15 - Math.abs(s.ph) * .16 - Math.max(0, Math.abs(s.u - 6) - 10) * .018, .12, 1), size = clamp(s.w.h / 13, .4, 1.1);
    set(this.roar.g, m * (.20 + .75 * near * size)); set(this.roar.f, 170 + 320 * near); set(this.wash.g, m * (.03 + .13 * near * near)); set(this.wind.g, m * clamp((g.spd - 6) / 60, 0, .3) * (g.air ? 1.5 : .8)); set(this.wind.f, 420 + g.spd * 26);
    set(this.carve.g, g.air || g.st === 'wipe' ? 0 : m * clamp(.012 + Math.abs(g.slip) * .016 + g.spd * .0012, 0, .22), .05); set(this.lp.frequency, g.tube ? 1100 : g.st === 'wipe' && g.wipeT < 1.6 ? 480 : 18000, .1);
    while (this.next < t + .25) this.beat(this.next, this.stepN++, g);
  },
  tone(f, t, len, vol, type, a, out) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(g); g.connect(out || this.mus); if (type !== 'sine') g.connect(this.echo); o.start(t); o.stop(t + len + .05); },
  hiss(t, len, vol, f, type = 'highpass', out) { const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; fl.type = type; fl.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0006, t + len); s.connect(fl); fl.connect(g); g.connect(out || this.mus); s.start(t, Math.random() * 3); s.stop(t + len + .02); },
  beat(t, n, g) {
    const s8 = 60 / 92 / 2; this.next += n % 2 ? s8 * .92 : s8 * 1.08; const bar = Math.floor(n / 8), i = n % 8, hz = m => 440 * 2 ** ((m - 69) / 12);
    const ch = [[50, 57, 61, 66], [47, 54, 57, 62], [43, 50, 54, 59], [45, 52, 57, 59]][Math.floor(bar / 2) % 4], sc = [62, 64, 66, 69, 71, 74, 76, 78]; const live = g.mode !== 'demo';
    if (n % 16 === 0) for (const k of ch) this.tone(hz(k), t, s8 * 17, .085, 'sine', .9);
    if (i === 0 || i === 5) this.tone(hz(ch[0] - 12), t, .7, .26, 'sine', .012);
    this.mel = clamp((this.mel ?? 3) + [-2, -1, 1, 1, 2][Math.floor(Math.random() * 5)], 0, 7); if ([1, 0, 1, 1, 0, 1, 1, 0][i] && Math.random() < (live ? .72 : .45)) this.tone(hz(sc[this.mel]), t, .9, .06, 'triangle', .006);
    if (live) { if (i === 0 || i === 4) { const o = this.ctx.createOscillator(), q = this.ctx.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + .11); q.gain.setValueAtTime(.42, t); q.gain.exponentialRampToValueAtTime(.001, t + .24); o.connect(q); q.connect(this.mus); o.start(t); o.stop(t + .26); } if (i === 2 || i === 6) this.hiss(t, .16, .10, 1800, 'bandpass'); this.hiss(t, .05, i % 2 ? .035 : .02, 7000); }
  },
  splash(k) { if (!this.ctx) return; const t = this.ctx.currentTime; this.hiss(t, .35 + k * .9, .25 + k * .4, 500 + 500 * (1 - k), 'bandpass', this.lp); this.hiss(t, .2 + k * .5, .12 * k, 3000, 'highpass', this.lp); this.tone(70, t, .3, .3 * k, 'sine', .01, this.lp); },
  chime(n) { if (!this.ctx) return; const t = this.ctx.currentTime; [0, 4, 7, 11].slice(0, 1 + Math.min(3, n)).forEach((k, i) => this.tone(587 * 2 ** (k / 12), t + i * .07, .7, .10, 'triangle', .005, this.master)); },
  horn() { if (!this.ctx) return; const t = this.ctx.currentTime; for (const f of [98, 147, 196.5]) this.tone(f, t, 2.6, .10, 'sawtooth', .35, this.lp); },
};
