// Player: clock, captions, timeline, looking around, picture size.
(() => {
  let playing = false, started = false, rate = 1, wasPlaying = false, last = 0, moved = 0, subs = true, sound = true, drag = null, ly = 0, lp = 0, vy = 0, vp = 0, touched = -99, seeking = false, ema = 16.7, slow = 0, good = 0, wait = 8, capI = -1, ended = false, samples = null, dirty = true, fpsOn = false, fpsN = 0, fpsT = 0;
  const cap = $('cap'), track = $('track'), auto = !args.has('scale');
  const fmt = s => (s / 60 | 0) + ':' + String(s % 60 | 0).padStart(2, '0');
  function caption(t) {
    const i = subs ? CAPS.findIndex(c => t >= c[0] && t < c[1]) : -1;
    if (i !== capI) { capI = i; cap.textContent = ''; if (i >= 0) { CAPS[i][2].split('｜').forEach((col, k) => { if (k) cap.append(document.createElement('br')); for (const ch of col) { const s = document.createElement('span'); s.textContent = ch; cap.append(s); } }); cap.className = t < 27 || t > 397 ? 'ink' : ''; } }
    if (i >= 0) { const [a, b] = CAPS[i], sp = cap.querySelectorAll('span'), step = min(.16, (b - a) * .45 / sp.length); sp.forEach((s, k) => s.style.opacity = (smooth(a + k * step, a + k * step + .9, t) * (1 - smooth(b - .9, b - .1, t))).toFixed(3)); }
  }
  function bar(t) { $('fill').style.width = $('knob').style.left = t / END * 100 + '%'; $('time').textContent = fmt(t) + ' / ' + fmt(END); track.setAttribute('aria-valuenow', round(t)); let c = 0; CHAPTERS.forEach((x, i) => { if (t >= x[0] - .01) c = i; }); track.setAttribute('aria-valuetext', CHAPTERS[c][1] + ' ' + fmt(t)); [...$('names').children].forEach((b, i) => b.classList.toggle('on', i === c)); }
  const setPlay = p => { if (p && App.t >= END - .05) { App.t = 0; } playing = p; $('play').textContent = p ? '暂停' : '播放'; last = 0; Sound.state(p && sound, App.t, rate); $('end').classList.toggle('on', false); moved = performance.now(); };
  const seek = t => { if (abs(t - App.t) > 6) ly = lp = 0; App.t = t; dirty = true; Sound.state(playing && sound, App.t, rate); if (t < END - .1) $('end').classList.remove('on'); };
  function size(dt) { // hold the frame rate by trading resolution
    ema += (min(dt, 80) - ema) * .06; if (ema > 19.4) { slow += dt; good = 0; } else { slow = 0; good += dt; }
    if (slow > 700 && App.scale > .6) { App.setScale(max(.6, App.scale * (ema > 27 ? .84 : .92))); slow = 0; ema = 16.7; wait = min(20, wait * 1.25); } else if (good > wait * 1000 && App.scale < 1 && ema < 17.4) { App.setScale(min(1, App.scale * 1.1)); good = 0; }
  }
  function frame(now) {
    requestAnimationFrame(frame); if (!started && !dirty) return; const dt = last ? now - last : 16.7; last = now;
    if (playing && !seeking) { if (dt < 400) { App.t += dt / 1000 * rate; if (auto) size(dt); if (samples) samples.push([App.t, dt]); } if (App.t >= END) { setPlay(false); $('end').classList.add('on'); } dirty = true; }
    if (!drag) { ly += vy; lp += vp; vy *= .9; vp *= .9; if (abs(vy) + abs(vp) > 1e-4) dirty = true; if (playing && now - touched > 2600) { ly = atan2(sin(ly), cos(ly)); const k = 1 - exp(-min(dt, 50) / 900 * smooth(2600, 4600, now - touched) * 1.6); ly -= ly * k; lp -= lp * k; } }
    document.body.classList.toggle('idle', started && playing && now - moved > 2600 && !seeking);
    if (!dirty) return; dirty = false; App.look(ly, lp); App.renderer.info.reset(); App.draw(!playing || seeking); caption(App.t); bar(App.t); Sound.tick(App.t, App.cam, Film.pose(App.t));
    if (fpsOn) { fpsN++; if (now - fpsT > 500) { const s = Post.info(); $('fps').textContent = `${round(fpsN * 1000 / (now - fpsT))} fps  ${s[0]}×${s[1]}  ${App.renderer.info.render.calls} 次绘制  ${round(App.renderer.info.render.triangles / 1000)}k 三角形`; fpsN = 0; fpsT = now; } }
  }
  const view = $('view'); view.addEventListener('webglcontextlost', e => { e.preventDefault(); }); view.addEventListener('webglcontextrestored', () => { setTimeout(() => { dirty = true; }, 60); });
  view.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, ly, lp]; view.setPointerCapture(e.pointerId); view.classList.add('drag'); vy = vp = 0; });
  view.addEventListener('pointermove', e => { if (!drag) return; const k = App.cam.fov * PI / 180 / innerHeight * 1.15, a = drag[2] + (e.clientX - drag[0]) * k, b = clamp(drag[3] + (e.clientY - drag[1]) * k, -1.3, 1.3); vy = (a - ly) * .5; vp = (b - lp) * .5; ly = a; lp = b; touched = performance.now(); dirty = true; });
  const up = () => { if (!drag) return; drag = null; touched = performance.now(); view.classList.remove('drag'); if (abs(vy) < .002) vy = 0; if (abs(vp) < .002) vp = 0; }; view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, () => { moved = performance.now(); document.body.classList.remove('idle'); });
  const at = e => { const r = track.getBoundingClientRect(); seek(clamp((e.clientX - r.left) / r.width) * END); };
  track.addEventListener('pointerdown', e => { seeking = true; track.setPointerCapture(e.pointerId); at(e); }); track.addEventListener('pointermove', e => seeking && at(e)); const su = () => { seeking = false; last = 0; }; track.addEventListener('pointerup', su); track.addEventListener('pointercancel', su);
  CHAPTERS.forEach(([t, n], i) => { const k = document.createElement('i'), b = document.createElement('button'); k.style.left = b.style.left = t / END * 100 + '%'; if (i) track.append(k); b.textContent = n; b.onclick = () => seek(t); $('names').append(b); });
  $('play').onclick = () => setPlay(!playing); $('again').onclick = () => { seek(0); setPlay(true); };
  $('speed').onclick = () => { rate = rate === 1 ? 1.5 : rate === 1.5 ? 2 : rate === 2 ? .5 : 1; $('speed').textContent = rate + ' 倍速'; Sound.state(playing && sound, App.t, rate); };
  const tgl = (b, v) => $(b).setAttribute('aria-pressed', v); $('sub').onclick = () => { subs = !subs; tgl('sub', subs); capI = -2; dirty = true; }; $('snd').onclick = () => { sound = !sound; tgl('snd', sound); Sound.state(playing && sound, App.t, rate); };
  const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => { }); $('full').onclick = full;
  document.addEventListener('fullscreenchange', () => $('full').textContent = document.fullscreenElement ? '退出全屏' : '全屏');
  addEventListener('keydown', e => { if (!started || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (k === ' ') { if (e.target.tagName !== 'BUTTON') { e.preventDefault(); setPlay(!playing); } } else if (k === 'arrowright') seek(App.t + 5); else if (k === 'arrowleft') seek(App.t - 5); else if (k === 'm') $('snd').click(); else if (k === 'c') $('sub').click(); else if (k === 'f') full(); else if (k === 'p') { fpsOn = !fpsOn; $('fps').style.display = fpsOn ? 'block' : 'none'; } });
  addEventListener('resize', () => { App.resize(); dirty = true; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { wasPlaying = playing; if (playing) setPlay(false); } else if (wasPlaying && !args.has('test')) setPlay(true); });
  const begin = () => { if (started) return; started = true; $('start').classList.add('gone'); Sound.init(); setPlay(true); };
  $('go').onclick = begin;
  Object.assign(PBS, { begin, sound: Sound, play: setPlay, cap: caption, seek, rate: r => { rate = r; }, async bench(a, b, sc) { if (sc) App.setScale(sc); begin(); seek(a); setPlay(true); samples = []; await new Promise(r => { const f = () => App.t >= b || !playing ? r() : setTimeout(f, 50); f(); }); const s = samples.map(v => v[1]).slice(3).sort((x, y) => x - y); samples = null; const m = s.reduce((x, y) => x + y, 0) / s.length; return { from: a, to: b, fps: +(1000 / m).toFixed(1), p95ms: +s[s.length * .95 | 0].toFixed(1), max: +s[s.length - 1].toFixed(1), size: Post.info().join('x'), calls: App.renderer.info.render.calls, ktris: round(App.renderer.info.render.triangles / 1000) }; } });
  App.load(f => { $('go').textContent = '载入中 ' + round(f * 100) + '%'; }).then(() => { $('go').disabled = false; $('go').textContent = '开始'; $('go').focus(); PBS.ready = true; bar(0); requestAnimationFrame(frame); if (args.has('t')) { App.t = +args.get('t'); dirty = true; } })
    .catch(e => { console.error(e.stack || e); $('go').textContent = '无法启动'; $('start').querySelector('p:last-child').textContent = '浏览器需要支持 WebGL 2。请用新版 Chrome 或 Edge 打开。'; PBS.ready = true; });
})();
