// Optional sound, made from filtered noise: wind, small clicks as parts seat, engines on the take-off roll. Off until asked for.
const sound = {
  ac: null, on: false,
  toggle() {
    if (!this.ac) {
      const a = this.ac = new AudioContext(), L = a.sampleRate * 3, b = a.createBuffer(1, L, a.sampleRate), d = b.getChannelData(0); let q = 0; for (let i = 0; i < L; i++) { q = q * .97 + (Math.random() * 2 - 1) * .03; d[i] = (Math.random() * 2 - 1) * .35 + q * 3; } this.buf = b;
      this.out = a.createGain(); this.out.gain.value = 0; this.out.connect(a.destination);
      const ch = (type, f, Q) => { const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = Q; g.gain.value = 0; s.connect(fl).connect(g).connect(this.out); s.start(0, Math.random() * 2); return { fl, g }; };
      this.wind = ch('bandpass', 320, .6); this.rumble = ch('lowpass', 130, .4); this.whine = ch('bandpass', 1500, 5);
    }
    this.on = !this.on; this.ac.resume(); this.out.gain.setTargetAtTime(this.on ? .8 : 0, this.ac.currentTime, .15); return this.on;
  },
  update(S) {
    if (!this.on) return; const t = S.t, n = this.ac.currentTime, film = S.mode === 'film', set = (g, v) => g.gain.setTargetAtTime(v, n, .12);
    let e = 0, w = 900; if (film && t > 51) { if (t < CUT) { e = sstep(51, 54, t) * .35 + sstep(54, CUT, t) * .2; } else { const p = planeAt(t), d = Math.hypot(p.x + 15, p.y + 2, p.z - 34); e = Math.min(1.5, 34 / (d + 14)); w = p.z < 34 ? 1500 : 620; } }
    const k = S.play || !film ? 1 : .0; set(this.wind.g, .10 * k); set(this.rumble.g, e * .9 * k); set(this.whine.g, e * .22 * k); this.whine.fl.frequency.setTargetAtTime(w, n, .35);
    if (film && S.play && t > 7 && t < 39.2 && Math.floor(t * 9) !== this.last) { this.last = Math.floor(t * 9); if (Math.random() < .75) { const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain(); s.buffer = this.buf; f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 3200; f.Q.value = 9; g.gain.setValueAtTime(.5 * (.3 + Math.random() * .7), n); g.gain.exponentialRampToValueAtTime(.001, n + .07 + Math.random() * .1); s.connect(f).connect(g).connect(this.out); s.start(n, Math.random() * 2, .25); } }
  },
};
