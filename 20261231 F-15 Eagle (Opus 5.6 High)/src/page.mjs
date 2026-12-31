// Builds "How it was made.html": one file with a small copy of the film, all pictures and the film's own renderer inside. Nothing is loaded from elsewhere.
//   node src/page.mjs WORKDIR     needs the finished MP4, WORKDIR/levels.json (sound.py) and pg-*.jpg (render.mjs figures). Text and layout: src/page.html
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const src = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(src), work = process.argv[2]; if (!work) { console.log('usage: node src/page.mjs WORKDIR'); process.exit(1); }
const film = path.join(root, 'Angels Thirty.mp4'), FF = process.env.FFMPEG || 'ffmpeg', dir = path.join(work, 'page'), P = f => path.join(dir, f), read = f => fs.readFileSync(path.join(src, f), 'utf8'); fs.mkdirSync(dir, { recursive: true });
const run = a => { const r = spawnSync(FF, ['-y', '-v', 'error', ...a], { encoding: 'utf8' }); if (r.status !== 0) { console.log(a.join(' '), r.stderr || r.error); process.exit(1); } }, b64 = (f, m = 'image/jpeg') => `data:${m};base64,${fs.readFileSync(f).toString('base64')}`;
const small = P('film.mp4'); if (!fs.existsSync(small) || fs.statSync(small).mtimeMs < fs.statSync(film).mtimeMs) run(['-i', film, '-vf', 'scale=1280:-2', '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-maxrate', '3200k', '-bufsize', '6M', '-g', '24', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', small]);
const frame = (t, n, vf = 'scale=1280:-2', q = 4) => { run(['-ss', t.toFixed(3), '-i', film, '-frames:v', '1', '-vf', vf, '-q:v', String(q), P(n + '.jpg')]); return b64(P(n + '.jpg')); };
// id, name, second inside the shot for the small picture, text
const NOTES = [
  ['a1', 'The mask', 2.6, 'Rain runs back along the canopy. The visor reflects the instrument panel, the sky and the frame of the windscreen.'],
  ['a2', 'Low over the sea', 1.5, 'Two Eagles twelve metres above the water. The spray they throw up is thousands of small soft discs, each with its own path.'],
  ['a3', 'Through the glass', 1.4, 'The numbers in the head-up display come from the flight path: when the aircraft rolls, so does the ladder.'],
  ['a4', 'Flyover', 1.05, 'Time slows to about a seventh as they go over the camera, then jumps back.'],
  ['a5', 'Burners', 1.8, 'The nozzle petals open first, then the flame lights. Its glow is a real lamp in the scene.'],
  ['a6', 'Straight up', 1.6, 'White vapour forms over the wings when the pull is hard.'],
  ['a7', 'Inside the cloud', .9, 'One and a half seconds of nothing but wind, so that the next cut feels like opening a window.'],
  ['b1', 'Angels thirty', 1.1, 'Out of the cloud into the sun. Pilots call a height of thirty thousand feet “angels thirty”.'],
  ['b2', 'Two ships', 1.4, 'The calm before it starts. Every panel line and stain on the grey paint is drawn by code.'],
  ['b3', 'Break left', 1.4, 'The warning receiver wakes up. The hose follows the head because it is bent between head and chest.'],
  ['b4', 'Flares', 1.0, 'The missile goes for a flare instead and explodes behind the tail.'],
  ['b5', 'The canyon', 2.4, 'A corridor cut through the cloud field. The chase snakes through it at 250 metres a second.'],
  ['b6', 'On the fin', 1.0, 'A camera bolted between the tails. The vapour on the wings grows with the g-load.'],
  ['b7', 'Good tone', 2.6, 'The growl of the seeker becomes one steady note when it has locked on.'],
  ['b8', 'Fox two', .95, 'The missile leaves its rail and lights up the underside of the wing.'],
  ['b9', 'Riding the missile', 1.3, 'The bandit drops decoys. This one does not care.'],
  ['b10', 'Splash one', .9, 'Fire, burning pieces with trails, and 620 sparks, all slowed down.'],
  ['b11', 'Through the fire', 1.7, 'The fireball is a cloud of heat with a density at every point, so the Eagle can tear a hole in it.'],
  ['c1', 'Down again', 1.4, 'The second bandit runs for the sea. Both dive back through the hole in the clouds.'],
  ['c2', 'Pull-out', 1.9, 'You see the aircraft before you hear it: the sound arrives late, as it would.'],
  ['c3', 'Guns', 1.3, 'The Eagle’s gun sits in the root of the right wing. The hits set the bandit on fire.'],
  ['c4', 'Impact', 1.6, 'The splash is made of 1,500 streaks and 900 drops, thrown up in 46 separate jets.'],
  ['c5', 'Splash two', 1.4, 'The water parts around the aircraft and is dragged along behind it.'],
  ['d1', 'Going home', 1.8, 'The first look to the side since the start: the wingman is still there.'],
  ['d2', 'Last light', 2.2, 'One slow roll each, then into the sun.']];
const list = JSON.parse(fs.readFileSync(path.join(work, 'shots.json'), 'utf8')); let t = 0; const at = {}, shots = list.map(([id, n]) => { const N = NOTES.find(q => q[0] === id), s = { id, t, d: n / 24, name: N[1], text: N[3], at: t + N[2] }; at[id] = t; t += n / 24; return s; }), total = list.reduce((a, q) => a + q[1], 0);
const img = u => `<img src="${u}" alt="">`, pic = (n, vf = 'scale=1280:-2') => { run(['-i', path.join(work, `pg-${n}.jpg`), '-vf', vf, '-q:v', '4', P(n + '.jpg')]); return b64(P(n + '.jpg')); };
const MADE = [['b2', 1.6, 'The aircraft', 'Curves for the hull, the intakes, the wings and the tails, joined into one skin. Paint, panel lines, rivets and grime are drawn on a sheet by code and wrapped around it.'], ['d1', .6, 'The pilot', 'Shaped like clay: simple solids melted into each other, then turned into a skin of triangles. Folds, straps, buckles, mask and hose are part of it.'], ['b10', 1.4, 'Fire and cloud', 'Neither has a surface. The renderer walks through them step by step and adds up light and shadow on the way.'], ['a4', .75, 'The sea', 'Moving wave shapes, traced close to the camera so that the crests hide what is behind them. Foam grows on the steep parts.'], ['c5', 1.5, 'Water', 'Streaks that are pushed aside when the aircraft comes through, plus several hundred bright drops.'], ['a5', 1.6, 'Hot metal', 'The petals have the blue and straw colours that titanium gets from heat. The inside glows when the burner is lit.']];
const made = MADE.map(([id, s, h, x], i) => `<div>${img(frame(at[id] + s, 'made' + i, 'scale=800:-2')).replace('alt=""', `alt="${h}"`)}<h3>${h}</h3><p>${x}</p></div>`).join('');
const js = fs.readdirSync(src).filter(f => /^\d+-.*\.js$/.test(f)).sort(), all = fs.readdirSync(src).filter(f => /\.(js|mjs|py|ps1)$/.test(f)), kb = Math.round(all.reduce((a, f) => a + read(f).length, 0) / 1024);
const boot = `(async()=>{const say=m=>parent.postMessage(m,'*');for(let i=0;i<1200;i++){if(window.FAILED){say({bad:window.FAILED});return}if(window.READY)break;await new Promise(r=>setTimeout(r,100))}onmessage=e=>{const m=e.data;if(m.shot){LIVE.shot=m.shot;LIVE.t=m.t||0;LIVE.yaw=LIVE.pitch=0;LIVE.zoom=1}if('play'in m)LIVE.play=m.play;if('speed'in m)LIVE.speed=m.speed;if('t'in m)LIVE.t=m.t;if(m.home){LIVE.yaw=LIVE.pitch=0;LIVE.zoom=1}if('off'in m)LIVE.off=m.off;LIVE.dirty=true};say({ready:1});live(say)})();`;
const code = js.map(read).join('\n'), half = code.replace('+(new URLSearchParams(location.search).get("s") || 1)', '.5'); if (half === code) throw Error('size switch not found');
const engine = `const FPS=24;window.NOCACHE=true;\n${half}\n${read('live.js')}\n${boot}`.replace(/<\/script/g, '<\\/script');
const log = JSON.parse(fs.readFileSync(path.join(work, 'numbers.json'), 'utf8')), nf = x => Number(x).toLocaleString('en-US'), N = log.samples;
const numbers = [['Picture', `1920 × 1080, 24 frames a second, ${nf(total)} frames, ${(total / 24).toFixed(0)} seconds, ${shots.length} shots`], ['Pictures drawn', `${nf(total * N)}, averaged down to ${nf(total)}`], ['F-15', `${nf(log.eagle)} triangles`], ['Cockpit and pilot', `${nf(log.pit)} triangles`], ['Render time', `about ${log.minutes} minutes on a laptop chip (Intel Iris Xe)`], ['Code', `${kb} KB in ${all.length} files`], ['Music', '120 beats a minute, so a beat is exactly 12 frames'], ['Sound', `48 kHz stereo, about ${String(log.lufs).replace('-', '−')} LUFS`]].map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('');
const LV = JSON.parse(fs.readFileSync(path.join(work, 'levels.json'), 'utf8')), mixDb = ks => { const n = LV.parts.mix.length, o = []; for (let i = 0; i < n; i += 2) { let p = 0; for (const k of ks) for (const j of [i, i + 1]) if (LV.parts[k] && j < n) p += 10 ** (LV.parts[k][j] / 10); o.push(Math.max(-60, Math.round(10 * Math.log10(p / 2 + 1e-9)))); } return o; };
const levels = JSON.stringify({ step: LV.step * 2, music: mixDb(['strings', 'choir', 'bass', 'brass', 'keys', 'rise', 'guitar', 'drums']), jets: mixDb(['engine', 'wind', 'sea', 'pass']), bangs: mixDb(['blast', 'guns']), radio: mixDb(['radio', 'cockpit']) });
const V = { film: b64(small, 'video/mp4'), poster: frame(at.b11 + 1.7, 'poster'), live: frame(at.b2 + .5, "live"), made, levels, numbers, engine, kb: String(kb), N: String(N), strip: shots.map((s, i) => `<button><img src="${frame(s.at, 'th' + i, 'scale=240:-2', 5)}" alt=""></button>`).join(''), layer: [1, 2, 3, 4].map(i => img(pic('l' + i))).join(''), pass: [1, 5, 20].map(i => img(pic('n' + i))).join(''), shots: JSON.stringify(shots.map(({ t, d, name, text }) => ({ t, d, name, text }))) };
const html = read('page.html').replace(/\{\{(\w+)\}\}/g, (_, k) => { if (V[k] == null) throw Error('missing ' + k); return V[k]; }), out = path.join(root, 'How it was made.html'); fs.writeFileSync(out, html); console.log(out, (html.length / 1e6).toFixed(1), 'MB,', kb, 'KB of code');
