// Start-up, controls and the frame loop.
const P = new URLSearchParams(location.search), $ = id => document.getElementById(id);
const tick = () => new Promise(r => setTimeout(r, 0));
// Soft shadow edge from eight samples in a small spiral, turned differently at each pixel.
function softShadows() {
  const c = THREE.ShaderChunk.shadowmap_pars_fragment, a = 'shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );', i = c.lastIndexOf(a); if (i < 0) throw new Error('shadow code not found');
  THREE.ShaderChunk.shadowmap_pars_fragment = c.slice(0, i) + 'float an=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853; shadow=0.; for(int k=0;k<8;k++){ float f=sqrt((float(k)+.5)/8.)*1.75, t=an+float(k)*2.399963; shadow+=texture2DCompare(shadowMap,shadowCoord.xy+vec2(cos(t),sin(t))*f/shadowMapSize,shadowCoord.z); } shadow*=.125;' + c.slice(i + a.length);
}
async function start() {
  const canvas = $('view'), r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.BasicShadowMap; softShadows(); r.toneMapping = THREE.NoToneMapping; r.setPixelRatio(1); r.info.autoReset = false;
  const say = async m => { $('msg').textContent = m; await tick(); };
  await say('Mixing sand and sky'); U.uNoise.value = noiseTexture(); const sky = buildSky(r);
  await say('Cutting parts'); const kit = new Kit(); buildGear(kit); buildFrame(kit); buildCockpit(kit); await tick(); buildBays(kit); buildEngines(kit); buildFuel(kit); await tick(); buildSkin(kit);
  await say('Drawing panel lines'); U.uTopTex.value = skinTexture(false); U.uBotTex.value = skinTexture(true);
  await say('Laying out the airfield'); const K = kitMeshes(kit, schedule), pk = new Kit(); buildProps(pk); const props = kitMeshes(pk, null).parts; props.userData.trim(1e9, false);
  const scene = new THREE.Scene(), plane = new THREE.Group(); plane.rotation.order = 'YXZ'; plane.add(K.parts, K.skin); scene.add(plane, props, sky.mesh, buildGround(), buildHills(), buildShrubs()); const lamps = buildLamps(), outline = buildOutline(); scene.add(lamps, outline);
  const nav = glows([[-HALF + .1, .05, Z(18.2), .1, 1, .35, 1.3], [HALF - .1, .05, Z(18.2), 1, .1, .06, 1.3], [0, -1.22, Z(3.7) + .3, 1, .93, .78, 2.6]]); plane.add(nav);
  scene.fog = new THREE.FogExp2(0xffffff, .00015);
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; const SM = +P.get('shadow') || 2048; sun.shadow.mapSize.set(SM, SM); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; scene.add(sun, sun.target);
  const spot = new THREE.PointLight(0xffe8c8, 0, 16, 1.6); plane.add(spot); spot.position.set(0, -1.5, Z(2.6));
  const cam = new THREE.PerspectiveCamera(38, 16 / 9, .25, 9000), post = new Post(r), hud = new Hud(K.times), fc = { pos: new V3(), tgt: new V3(), fov: 38 };

  // ----- player state
  const S = { t: +P.get('t') || 0, play: !P.has('t'), speed: 1, mode: 'film', free: null, blend: 0, scale: +P.get('scale') || .78, fixed: P.has('scale'), ins: { exp: 0, uT: 41, skin: 1, dusk: 0 }, fps: 60, spin: 0 };
  const expY = e => [0, 5.4, 11.0, 16.6, 22].map(h => h * e * .92), tmpP = new V3(), tmpT = new V3(), cur = { pos: new V3(), tgt: new V3(), fov: 38 }, dayC = new THREE.Color(.62, .555, .47), duskC = new THREE.Color(.66, .35, .27), sd = new V3();
  function apply(t) {
    const film = S.mode === 'film', s = film ? stateAt(t) : { ...stateAt(1), hud: 1, title: 1, fade: 1, uT: S.ins.uT, paint: S.ins.uT > 40.5 ? 99 : -20, exp: expY(easeIO(S.ins.exp)), dusk: S.ins.dusk, lights: S.ins.dusk, props: true, cards: 0 };
    const p = film ? planeAt(t) : { x: 0, y: 0, z: 0, pitch: 0, roll: 0, yaw: 0, dist: 0 };
    plane.position.set(p.x, p.y, p.z); plane.rotation.set(-p.pitch, p.yaw, p.roll); plane.updateMatrixWorld(true);
    U.uT.value = s.uT; U.uPaint.value = s.paint; U.uLines.value = s.lines; U.uExp.value = s.exp; U.uDusk.value = s.dusk; U.uLights.value = s.lights; U.uWheel.value = p.dist; U.uTime.value = t;
    const closed = s.uT > 39.6 && s.exp[4] < .01; K.parts.userData.trim(s.uT, closed && (film || S.ins.skin)); K.skin.userData.trim(s.uT, closed); if (!film && !S.ins.skin) K.skin.visible = false;
    props.visible = s.props; outline.visible = film && s.drawA > 0; outline.material.uniforms.d.value = s.draw; outline.material.uniforms.a.value = s.drawA; lamps.visible = true; nav.visible = s.lights > 0; spot.intensity = s.lights * 7;
    // light
    sd.copy(SUN_DAY).lerp(SUN_DUSK, s.dusk).normalize(); U.uSun.value.copy(sd); sun.color.setRGB(lerp(1, 1, s.dusk), lerp(.90, .56, s.dusk), lerp(.76, .33, s.dusk)); sun.intensity = lerp(3.9, 4.6, s.dusk);
    U.uAmb.value.setRGB(lerp(.40, .60, s.dusk), lerp(.42, .40, s.dusk), lerp(.46, .42, s.dusk)); scene.environment = sky.envs[Math.round(s.dusk * 4)]; scene.environmentIntensity = lerp(.82, .84, s.dusk) * (1 + .35 * ramp(0, 6, s.exp[2])); sky.mat.uniforms.k.value = s.dusk; scene.fog.color.copy(dayC).lerp(duskC, s.dusk); post.pOut.u.expo.value = lerp(.80, .86, s.dusk); post.pOut.u.fade.value = s.fade; post.pOut.u.time.value = t % 7;
    // camera
    filmCam(film ? t : 1, fc); cur.pos.copy(fc.pos); cur.tgt.copy(fc.tgt); cur.fov = fc.fov;
    if (S.free) { const f = S.free; tmpT.copy(f.tgt).add(plane.position); tmpP.set(Math.sin(f.az) * Math.cos(f.el), Math.sin(f.el), Math.cos(f.az) * Math.cos(f.el)).multiplyScalar(f.d).add(tmpT); tmpP.y = Math.max(tmpP.y, GROUND + .6); const k = easeIO(S.blend); cur.pos.lerp(tmpP, k); cur.tgt.lerp(tmpT, k); cur.fov = lerp(cur.fov, 38, k); }
    cam.position.copy(cur.pos); cam.fov = cur.fov * (cam.aspect < 1.5 ? Math.min(1.7, 1.5 / cam.aspect) : 1); cam.lookAt(cur.tgt); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); sky.mesh.position.copy(cam.position);
    // shadow area follows what the camera is looking at
    const d = cur.pos.distanceTo(cur.tgt), R = clamp(d * .82 + s.exp[4] * .5, 10, 36), c = R > 30 ? tmpT.set(plane.position.x, plane.position.y * .5 + s.exp[4] * .4, plane.position.z) : tmpT.copy(cur.tgt), sc = sun.shadow.camera;
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(sd, 90); sun.target.updateMatrixWorld(); sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 5; sc.far = 220; sc.updateProjectionMatrix(); sun.shadow.normalBias = R / 1400;
    U.uPlane.value.set(plane.position.x, plane.position.z, 0, ramp(33, 37, s.uT) * (1 - sstep(0, 9, plane.position.y + s.exp[1] * 2)));
    hud.update(t, s, cam, plane, film); return s;
  }
  function resize() { const w = innerWidth, h = innerHeight; S.w = w; S.h = h; r.setSize(w, h, false); cam.aspect = w / h; hud.resize(w, h); fit(); }
  function fit() { const k = Math.min(1, Math.sqrt(1920 * 1080 / (S.w * S.h))) * S.scale; post.size(Math.max(2, Math.round(S.w * k) & ~1), Math.max(2, Math.round(S.h * k) & ~1)); nav.material.uniforms.h.value = lamps.children[1].material.uniforms.h.value = S.h * k; }
  addEventListener('resize', resize); resize();
  function draw() { r.info.reset(); apply(S.t); post.render(scene, cam); }

  // ----- controls
  const seek = $('seek'), clockE = $('clock'), chap = $('chap'), bar = $('bar'); CHAPTERS.forEach(([n, t]) => { const b = el('button', 'tick', $('ticks')); b.style.left = t / END * 100 + '%'; b.title = n; b.setAttribute('aria-label', 'Go to ' + n); b.onclick = () => { S.t = t + .02; }; });
  let idle = 0; const wake = () => { idle = 0; document.body.classList.remove('idle'); };
  for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(e, wake, { passive: true });
  const setPlay = v => { S.play = v; $('play').textContent = v ? 'Pause' : 'Play'; }, setMode = m => { S.mode = m; document.body.dataset.mode = m; $('mode').textContent = m === 'film' ? 'Inspect' : 'Film'; S.free = null; S.blend = 0; if (m === 'inspect') { S.free = { tgt: new V3(0, 0, 0), az: -.6, el: .38, d: 60 }; S.blend = 1; } $('back').hidden = true; };
  const grab = () => { if (S.free) return; const o = fc.pos.clone().sub(fc.tgt), d = o.length(); S.free = { tgt: fc.tgt.clone().sub(plane.position), az: Math.atan2(o.x, o.z), el: Math.asin(clamp(o.y / d, -1, 1)), d: Math.min(d, 90) }; S.blend = 1; $('back').hidden = S.mode !== 'film'; };
  let drag = null; const pts = new Map(); let pinch = 0;
  canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = [e.clientX, e.clientY]; pinch = 0; };
  canvas.onpointermove = e => { if (!pts.has(e.pointerId)) return; const q = pts.get(e.pointerId), dx = e.clientX - q[0], dy = e.clientY - q[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size > 1) { const [a, b] = [...pts.values()], l = Math.hypot(a[0] - b[0], a[1] - b[1]); grab(); if (pinch) S.free.d = clamp(S.free.d * pinch / l, 5, 140); pinch = l; return; } if (!S.free && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 4) return; grab(); const f = S.free; if (e.buttons === 2 || e.shiftKey) { const k = f.d * .0012, c = Math.cos(f.az), s = Math.sin(f.az); f.tgt.x = clamp(f.tgt.x - dx * k * c, -27, 27); f.tgt.z = clamp(f.tgt.z + dx * k * s, -16, 16); f.tgt.y = clamp(f.tgt.y + dy * k, -3, 14); } else { f.az -= dx * .005; f.el = clamp(f.el + dy * .005, -.4, 1.5); } };
  canvas.onpointerup = canvas.onpointercancel = e => { pts.delete(e.pointerId); pinch = 0; }; canvas.oncontextmenu = e => e.preventDefault();
  canvas.addEventListener('wheel', e => { e.preventDefault(); grab(); S.free.d = clamp(S.free.d * Math.exp(e.deltaY * .001), 5, 140); }, { passive: false });
  $('play').onclick = () => setPlay(!S.play); $('mode').onclick = () => setMode(S.mode === 'film' ? 'inspect' : 'film'); $('back').onclick = () => { S.leave = true; $('back').hidden = true; }; $('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); $('snd').onclick = () => { const on = sound.toggle(); $('snd').textContent = on ? 'Sound off' : 'Sound on'; };
  seek.oninput = () => { S.t = +seek.value; }; $('xExp').oninput = e => S.ins.exp = +e.target.value; $('xT').oninput = e => S.ins.uT = +e.target.value; $('xSkin').onchange = e => S.ins.skin = e.target.checked ? 1 : 0; $('xDusk').onchange = e => S.duskTo = e.target.checked ? 1 : 0; S.duskTo = 0;
  addEventListener('pointerup', () => setTimeout(() => document.activeElement?.blur()));   // after a mouse click the keys go back to the film
  addEventListener('keydown', e => { if (e.ctrlKey || e.altKey || e.metaKey) return; const k = e.code, on = e.target, arrow = k.startsWith('Arrow');
    if (k === 'Space' && (on.tagName === 'BUTTON' || on.type === 'checkbox')) return; if (arrow && on.type === 'range' && on !== seek) return; if (arrow || k === 'Space') e.preventDefault();   // leave focused controls their own keys
    if (k === 'Space') setPlay(!S.play); else if (k === 'ArrowRight') S.t = Math.min(END - .1, S.t + 2); else if (k === 'ArrowLeft') S.t = Math.max(0, S.t - 2); else if (k === 'KeyF') $('full').click(); else if (k === 'KeyI') $('mode').click(); else if (k === 'KeyM') $('snd').click(); else if (k === 'KeyC' && S.free && S.mode === 'film') $('back').click(); else if (k === 'KeyP') $('fps').hidden = !$('fps').hidden; });
  setPlay(S.play); setMode('film');

  await say('Warming up the graphics chip'); const keep = S.t; for (const t of [1, 20, 47, 56]) { S.t = t; draw(); await tick(); } S.t = keep; draw(); $('load').classList.add('gone'); setTimeout(() => $('load').remove(), 900);

  // ----- loop, with automatic resolution to hold the frame rate
  let last = performance.now(), acc = 0, n = 0, slow = 0, good = 0, shown = '';
  function frame(now) {
    if (S.hold) return; requestAnimationFrame(frame); let dt = (now - last) / 1000; last = now; acc += dt; n++; if (dt > .25) dt = .016; dt = Math.min(dt, .1);
    if (S.play && S.mode === 'film') { S.t += dt * S.speed; if (S.t >= END) S.t = 0; } S.ins.dusk = clamp(S.ins.dusk + clamp(S.duskTo - S.ins.dusk, -dt, dt));
    if (S.leave) { S.blend -= dt / 1.1; if (S.blend <= 0) { S.free = null; S.leave = false; S.blend = 0; } }
    draw(); sound.update(S);
    if (acc > .5) { const f = n / acc; S.fps = f; acc = n = 0; if (!$('fps').hidden) $('fps').textContent = `${f.toFixed(0)} fps, ${post.w} × ${post.h}, ${(r.info.render.triangles / 1000).toFixed(0)}k triangles, ${r.info.render.calls} draws`; if (!S.fixed && document.visibilityState === 'visible') { if (f < 52) { slow++; good = 0; } else { slow = 0; good++; } if (slow >= 2 && S.scale > .56) { S.scale = Math.max(.55, S.scale * .9); fit(); slow = 0; } else if (good > 24 && S.scale < .88) { S.scale = Math.min(.88, S.scale * 1.06); fit(); good = 0; } } }
    if (S.mode === 'film') { seek.value = S.t; const c = CHAPTERS.filter(q => q[1] <= S.t).pop()[0], m = Math.floor(S.t); if (shown !== c) chap.textContent = shown = c; clockE.textContent = `${m / 60 | 0}:${String(m % 60).padStart(2, '0')}`; }
    idle += dt; if (idle > 2.6 && S.mode === 'film') document.body.classList.add('idle');
  }
  requestAnimationFrame(frame);
  window.B2 = { S, K, scene, sun, post, r,
    // Milliseconds per frame with the graphics chip forced to finish each one (lower quartile, so other programs disturb it less)
    cost: (t, n = 14) => { S.play = false; S.hold = true; S.t = t; const g = r.getContext(), px = new Uint8Array(4), one = () => { draw(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); }; for (let i = 0; i < 4; i++) one(); const f = []; for (let i = 0; i < n; i++) { const a = performance.now(); one(); f.push(performance.now() - a); } f.sort((x, y) => x - y); return +f[n >> 2].toFixed(1); }, info: () => ({ parts: K.count, counts: kit.counts, tris: [K.parts.userData.tris, K.skin.userData.tris], fps: +S.fps.toFixed(1), res: [post.w, post.h], frameTris: r.info.render.triangles, calls: r.info.render.calls, gpu: (() => { const g = r.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return x && g.getParameter(x.UNMASKED_RENDERER_WEBGL); })(), glErr: r.getContext().getError() }), at: (t, o = {}) => { S.play = false; Object.assign(S, o); S.t = t; idle = 9; document.body.classList.add('idle'); draw(); }, set: (az, el, d, x = 0, y = 0, z = 0) => { S.free = { az: az * D2R, el: el * D2R, d, tgt: new V3(x, y, z) }; S.blend = 1; draw(); }, setMode, draw,
    bench: async (a, b) => { S.play = true; S.free = null; S.t = a; const f = []; let p = 0; await new Promise(done => { const g = n => { if (p) f.push(n - p); p = n; S.t < b && S.t >= a ? requestAnimationFrame(g) : done(); }; requestAnimationFrame(g); }); f.sort((x, y) => x - y); return { fps: +(1000 * f.length / f.reduce((x, y) => x + y, 0)).toFixed(1), p95: +f[f.length * .95 | 0].toFixed(1), p99: +f[f.length * .99 | 0].toFixed(1), res: [post.w, post.h] }; } };
}
start().catch(e => { console.error(e); $('msg').textContent = 'This page needs WebGL 2. ' + e.message; });
