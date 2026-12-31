// Builds "How it was made.html": one file with a small copy of the film, all pictures and the film's own renderer inside. Nothing is loaded from elsewhere.
//   node src/page.mjs WORKDIR     needs the finished MP4, WORKDIR/levels.json (sound.py), WORKDIR/numbers.json and pg-*.jpg (render.mjs figures). Text and layout: src/page.html
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const src = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(src), work = process.argv[2]; if (!work) { console.log('usage: node src/page.mjs WORKDIR'); process.exit(1); }
const film = path.join(root, 'A Star Went Down.mp4'), FF = process.env.FFMPEG || 'ffmpeg', dir = path.join(work, 'page'), P = f => path.join(dir, f), read = f => fs.readFileSync(path.join(src, f), 'utf8'); fs.mkdirSync(dir, { recursive: true });
const run = a => { const r = spawnSync(FF, ['-y', '-v', 'error', ...a], { encoding: 'utf8' }); if (r.status !== 0) { console.log(a.join(' '), r.stderr || r.error); process.exit(1); } }, b64 = (f, m = 'image/jpeg') => `data:${m};base64,${fs.readFileSync(f).toString('base64')}`;
const small = P('film.mp4'); if (!fs.existsSync(small) || fs.statSync(small).mtimeMs < fs.statSync(film).mtimeMs) run(['-i', film, '-vf', 'scale=1280:-2', '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-maxrate', '3000k', '-bufsize', '6M', '-g', '24', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', small]);
const frame = (t, n, vf = 'scale=1280:-2', q = 4) => { run(['-ss', t.toFixed(3), '-i', film, '-frames:v', '1', '-vf', vf, '-q:v', String(q), P(n + '.jpg')]); return b64(P(n + '.jpg')); };
// id, name, second inside the shot for the small picture, text
const NOTES = [
  ['a1', 'A quiet night', 1.9, 'Snow on the mountains, a river, and a rift in the ground that nobody looks at. Then something falls into it.'],
  ['a2', 'Past the edge', .7, 'The star passes the camera in a third of a second and lights the whole rift on its way.'],
  ['a3', 'Pip', 3.6, 'A small moth, asleep. Fur is 34 thin layers, and the eyes have lids, a wet shine and pupils that open.'],
  ['a4', 'It is deep', 1.2, 'Far below, the star is still glowing.'],
  ['a5', 'The leap', 2.2, 'One look, one breath, and gone. The music jumps when Pip does.'],
  ['b1', 'The title', 4.0, 'The first big fall. The tune arrives with the whole orchestra.'],
  ['b2', 'Beside the water', 1.2, 'Close enough to touch it. Water threads, spray and drifting mist are three separate things.'],
  ['b3', 'Through it', 2.0, 'Nine hundred drops fly off as Pip breaks through.'],
  ['b4', 'Under the bridge', 3.0, 'From below you see how far it already is to the sky.'],
  ['c1', 'The garden wakes', 3.4, 'Dark at first. Then the caps light up, one group after another.'],
  ['c2', 'Everything answers', 2.0, 'The fungi feel Pip pass and brighten for a moment. So does the air around them.'],
  ['c3', 'A soft landing', 3.6, 'The cap dips, the spores jump up, and Pip is very pleased.'],
  ['c4', 'Dancing', .8, 'Then a breath in, and straight down.'],
  ['d1', 'The crystal gorge', 2.5, 'A race through a winding corridor. Sixteen pictures go into every frame here, so speed turns into streaks.'],
  ['d2', 'Too close', 1.4, 'The same flight from the front.'],
  ['d3', 'Lights out', 2.4, 'The crystals dim and stop. Only Pip still glows.'],
  ['e1', 'Solid ground', 4.4, 'At last a place to land. It is warm, and it is a little wet.'],
  ['e2', 'Something glows', 2.0, 'Behind Pip, a feathery red shape lights up. Ground does not do that.'],
  ['e3', 'The eye', 3.8, 'Ninety-five metres of cave salamander, waking up.'],
  ['e4', 'The chase', 3.4, 'Faster drums, faster strings, and a mouth as wide as a house.'],
  ['f1', 'The island', 4.0, 'Quiet again. The star lies on a rock in the lake, nearly out.'],
  ['f2', 'Keeping it warm', 3.4, 'The light beats like a heart, once a beat of the music. It gets brighter while Pip stays.'],
  ['f3', 'Behind you', 2.0, 'The big one is back. It has come to look.'],
  ['f4', 'It lights', 1.4, 'With company, the star remembers what it is.'],
  ['g1', 'Up', 2.2, 'The lake turns green, the cave turns gold, and you see that the monster was only curious.'],
  ['g2', 'Back through the glass', 1.3, 'The same corridor as before, the other way round.'],
  ['g3', 'Past the garden', 1.6, 'Other moths join in.'],
  ['g4', 'Past the falls', 2.6, 'Every set of the film once more, lit by the star itself.'],
  ['g5', 'Into the sky', 3.2, 'Out of the rift, over the mountains and home.'],
  ['h1', 'Good night', 3.6, 'One look up.'],
  ['h2', 'The End', 3.0, 'There is one more star than before.']];
const list = JSON.parse(fs.readFileSync(path.join(work, 'shots.json'), 'utf8')); let t = 0; const at = {}, shots = list.map(([id, n]) => { const N = NOTES.find(q => q[0] === id), s = { id, t, d: n / 24, name: N[1], text: N[3], at: t + N[2] }; at[id] = t; t += n / 24; return s; }), total = list.reduce((a, q) => a + q[1], 0);
const img = u => `<img src="${u}" alt="">`, pic = (n, vf = 'scale=1280:-2') => { run(['-i', path.join(work, `pg-${n}.jpg`), '-vf', vf, '-q:v', '3', P(n + '.jpg')]); return b64(P(n + '.jpg')); };
const MADE = [['b2', 1.2, 'Rock and water', 'The walls start as a tube. Noise bends it, cuts it into beds and ledges and puts moss on whatever faces up. The falls are curved sheets with threads of noise running down.'], ['c2', 2.6, 'The garden', 'Thousands of caps grow where the rock has a ledge. Each one knows how far away Pip is, and answers.'], ['d2', 1.4, 'The crystals', 'Clusters of six-sided prisms in three colours. Any crystal that reached into the flight line was taken out again.'], ['a3', 3.8, 'Pip', 'A rosy maple moth, as a plush toy might remember it. Wings, legs, feelers, lids and mouth are all moved by short formulas.'], ['e3', 3.8, 'The big one', 'A cave olm: pale, long, with feathery gills. Its skin glows from inside, and its spine bends in a wave as it swims.'], ['f2', 3.4, 'The star', 'A dark crust with light behind the cracks. It is also the lamp of the scene: every shadow here points away from it.']];
const made = MADE.map(([id, s, h, x], i) => `<div>${img(frame(at[id] + s, 'made' + i, 'scale=800:-2')).replace('alt=""', `alt="${h}"`)}<h3>${h}</h3><p>${x}</p></div>`).join('');
const js = fs.readdirSync(src).filter(f => /^\d+-.*\.js$/.test(f)).sort(), all = fs.readdirSync(src).filter(f => /\.(js|mjs|py)$/.test(f)), kb = Math.round(all.reduce((a, f) => a + read(f).length, 0) / 1024);
const boot = `(async()=>{const say=m=>parent.postMessage(m,'*');for(let i=0;i<1200;i++){if(window.FAILED){say({bad:window.FAILED});return}if(window.READY)break;await new Promise(r=>setTimeout(r,100))}onmessage=e=>{const m=e.data;if(m.shot){LIVE.shot=m.shot;LIVE.t=m.t||0;LIVE.yaw=LIVE.pitch=0;LIVE.zoom=1}if('play'in m)LIVE.play=m.play;if('speed'in m)LIVE.speed=m.speed;if('t'in m)LIVE.t=m.t;if(m.home){LIVE.yaw=LIVE.pitch=0;LIVE.zoom=1}if('off'in m)LIVE.off=m.off;LIVE.dirty=true};say({ready:1});live(say)})();`;
const code = js.map(read).join('\n'), half = code.replace('+(new URLSearchParams(location.search).get("s") || 1)', '.5'); if (half === code) throw Error('size switch not found');
const engine = `const FPS=24;${half}\n${read('live.js')}\n${boot}`.replace(/<\/script/g, '<\\/script');
const log = JSON.parse(fs.readFileSync(path.join(work, 'numbers.json'), 'utf8')), nf = x => Number(x).toLocaleString('en-US');
const numbers = [['Picture', `1920 × 1080, 24 frames a second, ${nf(total)} frames, ${(total / 24).toFixed(0)} seconds, ${shots.length} shots`], ['Pictures drawn', `${nf(log.pictures)}, averaged down to ${nf(total)}`], ['Triangles in one picture', `up to ${log.mtri} million`], ['Render time', `about ${log.minutes} minutes on a laptop chip (Intel Iris Xe)`], ['Code', `${kb} KB in ${all.length} files`], ['Music', `96 beats a minute, four beats to a bar, ${total / 60} bars`], ['Sound', `48 kHz stereo, about ${String(log.lufs).replace('-', '−')} LUFS`]].map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('');
const tune = read('sound.py').match(/^TUNE = (\[.*\])$/m)[1].replace(/\(/g, '[').replace(/\)/g, ']').replace(/([\[ ])\.(\d)/g, '$10.$2'); JSON.parse(tune);
const V = { film: b64(small, 'video/mp4'), poster: frame(at.g1 + 2.2, 'poster'), live: frame(at.c3 + 3.6, 'live'), made, levels: fs.readFileSync(path.join(work, 'levels.json'), 'utf8'), tune, numbers, engine, kb: String(kb), strip: shots.map((s, i) => `<button><img src="${frame(s.at, 'th' + i, 'scale=240:-2', 5)}" alt=""></button>`).join(''), layer: [1, 2, 3, 4].map(i => img(pic('l' + i))).join(''), shots: JSON.stringify(shots.map(({ t, d, name, text }) => ({ t, d, name, text }))) };
const html = read('page.html').replace(/\{\{(\w+)\}\}/g, (_, k) => { if (V[k] == null) throw Error('missing ' + k); return V[k]; }), out = path.join(root, 'How it was made.html'); fs.writeFileSync(out, html); console.log(out, (html.length / 1e6).toFixed(1), 'MB,', kb, 'KB of code');
