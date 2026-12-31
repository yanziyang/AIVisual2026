// Builds "How it was made.html": one file with a small copy of the film, all pictures and the film's own renderer inside. Nothing is loaded from elsewhere.
//   node src/page.mjs WORKDIR     needs the finished MP4, WORKDIR/levels.json (sound.py), WORKDIR/numbers.json and pg-*.jpg (render.mjs figures). Text and layout: src/page.html
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const src = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(src), work = process.argv[2]; if (!work) { console.log('usage: node src/page.mjs WORKDIR'); process.exit(1); }
const film = path.join(root, 'A Letter for the Whale.mp4'), FF = process.env.FFMPEG || 'ffmpeg', dir = path.join(work, 'page'), P = f => path.join(dir, f), read = f => fs.readFileSync(path.join(src, f), 'utf8'); fs.mkdirSync(dir, { recursive: true });
const run = a => { const r = spawnSync(FF, ['-y', '-v', 'error', ...a], { encoding: 'utf8' }); if (r.status !== 0) { console.log(a.join(' '), r.stderr || r.error); process.exit(1); } }, b64 = (f, m = 'image/jpeg') => `data:${m};base64,${fs.readFileSync(f).toString('base64')}`;
const small = P('film.mp4'); if (!fs.existsSync(small) || fs.statSync(small).mtimeMs < fs.statSync(film).mtimeMs) run(['-i', film, '-vf', 'scale=1280:-2', '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-maxrate', '3000k', '-bufsize', '6M', '-g', '24', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', small]);
const frame = (t, n, vf = 'scale=1280:-2', q = 4) => { run(['-ss', t.toFixed(3), '-i', film, '-frames:v', '1', '-vf', vf, '-q:v', String(q), P(n + '.jpg')]); return b64(P(n + '.jpg')); };
// id, name, second inside the shot for the small picture, text
const NOTES = [
  ['a1', 'Morning', 3.2, 'A cottage on a headland, and the post is already on its way. The meadow holds hundreds of thousands of blades of grass and flowers.'],
  ['a2', 'The letter', .5, 'A crayon drawing of a whale, sent by a child in the town. Mochi the fox keeps an eye on it.'],
  ['a3', 'Mio', 2.2, 'Her face is drawn on the fly, so she can blink, look around and smile at any moment.'],
  ['a4', 'To the cliff', 2.4, 'The path runs straight to the sea. It does not seem to worry her.'],
  ['a5', 'Faster', 1.5, 'Eighteen pictures are averaged into each frame here, so that the grass turns into streaks.'],
  ['a6', 'Wings out', 1.7, 'The wings unfold with a snap, two beats before the ramp.'],
  ['a7', 'The leap', 1.6, 'Time slows down a little at the edge, and the music holds its breath.'],
  ['b1', 'The dive', 3.4, 'Forty-five metres straight down, then level, one metre above the waves.'],
  ['b2', 'The title', 3.0, 'The tune arrives with the whole orchestra. The clouds were modelled like clay, from heaps of balls.'],
  ['b3', 'The viaduct', 1.0, 'Through the arch while the morning train crosses above.'],
  ['b4', 'Over the roofs', 2.0, 'Every house has its own size, colour and shutters. Look for the shadow of the bicycle.'],
  ['b5', 'Something up there', 1.9, 'The first look at where the letter has to go.'],
  ['b6', 'The tower', 1.0, 'A cloud a few hundred metres high, with a tiny red bicycle in front of it.'],
  ['c1', 'Inside', 1.8, 'White all around, and a very low hum. Mochi hears it first.'],
  ['c2', 'Above the clouds', 3.0, 'The light changes to evening, and a choir joins in.'],
  ['c3', 'The whale', 3.6, 'Ninety metres long, with a garden, a cottage and a post box on its back.'],
  ['c4', 'The eye', 2.0, 'Almost no music here, only a cello and the whale.'],
  ['c5', 'The garden', 2.0, 'The trees and the grass bend with the whale’s back as it swims.'],
  ['c6', 'Delivered', 1.0, 'A click, a small chime, a happy fox.'],
  ['c7', 'Laughing', 1.6, 'One warm look before the way home.'],
  ['c8', 'Down', 2.0, 'The whale dives first. It seems to have read the letter.'],
  ['n1', 'Lantern night', 2.4, 'The town by the harbour, the same one as in the morning, now with its windows lit.'],
  ['n2', 'The sender', 1.0, 'The child who drew the whale lets a lantern go.'],
  ['n3', 'Look!', 2.4, 'You see the face before you see what it is looking at.'],
  ['n4', 'It came', 6.0, 'The whale crosses the town, and the tune is played from start to end for the only time.'],
  ['n5', 'Side by side', 1.8, 'The spots on the whale glow in the dark.'],
  ['n6', 'The End', 3.4, 'Past the moon and home.']];
const list = JSON.parse(fs.readFileSync(path.join(work, 'shots.json'), 'utf8')); let t = 0; const at = {}, shots = list.map(([id, n]) => { const N = NOTES.find(q => q[0] === id), s = { id, t, d: n / 24, name: N[1], text: N[3], at: t + N[2] }; at[id] = t; t += n / 24; return s; }), total = list.reduce((a, q) => a + q[1], 0);
const img = u => `<img src="${u}" alt="">`, pic = (n, vf = 'scale=1280:-2') => { run(['-i', path.join(work, `pg-${n}.jpg`), '-vf', vf, '-q:v', '3', P(n + '.jpg')]); return b64(P(n + '.jpg')); };
const MADE = [['c2', 3.2, 'The cloud sea', 'A height map says where the tops are, and 3D noise eats into them. Light walks through it towards the sun, so valleys turn violet and rims turn gold.'], ['a4', 3.0, 'The meadow', 'Blades and flowers are planted by rules: poppies in patches, lupins in drifts, nothing on the path. The wind runs over all of them as one wave.'], ['c4', 1.3, 'The whale', 'One soft shape, melted together from simple solids. Its spine bends in a slow wave, and everything on its back bends with it.'], ['b4', 2.6, 'The town', 'A few hundred houses, stacked up the hill along the slope. At night a random third of the windows is lit.'], ['a5', .9, 'Mio, Mochi and the bicycle', 'Flat colours in two tones and a thin dark outline, like ink on film. The scarf and the plait trail behind in the wind.'], ['n4', 7.2, 'The festival', 'Hundreds of paper lanterns drift upwards, each with its own light. The harbour is drawn a second time, upside down, for the reflections.']];
const made = MADE.map(([id, s, h, x], i) => `<div>${img(frame(at[id] + s, 'made' + i, 'scale=800:-2')).replace('alt=""', `alt="${h}"`)}<h3>${h}</h3><p>${x}</p></div>`).join('');
const js = fs.readdirSync(src).filter(f => /^\d+-.*\.js$/.test(f)).sort(), all = fs.readdirSync(src).filter(f => /\.(js|mjs|py)$/.test(f)), kb = Math.round(all.reduce((a, f) => a + read(f).length, 0) / 1024);
const boot = `(async()=>{const say=m=>parent.postMessage(m,'*');for(let i=0;i<1200;i++){if(window.FAILED){say({bad:window.FAILED});return}if(window.READY)break;await new Promise(r=>setTimeout(r,100))}onmessage=e=>{const m=e.data;if(m.shot){LIVE.shot=m.shot;LIVE.t=m.t||0;LIVE.yaw=LIVE.pitch=0;LIVE.zoom=1}if('play'in m)LIVE.play=m.play;if('speed'in m)LIVE.speed=m.speed;if('t'in m)LIVE.t=m.t;if(m.home){LIVE.yaw=LIVE.pitch=0;LIVE.zoom=1}if('off'in m)LIVE.off=m.off;LIVE.dirty=true};say({ready:1});live(say)})();`;
const code = js.map(read).join('\n'), half = code.replace('+(new URLSearchParams(location.search).get("s") || 1)', '.5'); if (half === code) throw Error('size switch not found');
const engine = `const FPS=24;window.PANO=4096;\n${half}\n${read('live.js')}\n${boot}`.replace(/<\/script/g, '<\\/script');
const log = JSON.parse(fs.readFileSync(path.join(work, 'numbers.json'), 'utf8')), nf = x => Number(x).toLocaleString('en-US');
const numbers = [['Picture', `1920 × 1080, 24 frames a second, ${nf(total)} frames, ${(total / 24).toFixed(0)} seconds, ${shots.length} shots`], ['Pictures drawn', `${nf(log.pictures)}, averaged down to ${nf(total)}`], ['Triangles in one picture', `up to ${log.mtri} million`], ['Render time', `about ${log.minutes} minutes on a laptop chip (Intel Iris Xe)`], ['Code', `${kb} KB in ${all.length} files`], ['Music', `120 beats a minute, three beats to a bar, ${total / 36} bars`], ['Sound', `48 kHz stereo, about ${String(log.lufs).replace('-', '−')} LUFS`]].map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('');
const tune = read('sound.py').match(/^TUNE = (\[.*\])$/m)[1].replace(/\(/g, '[').replace(/\)/g, ']').replace(/([\[ ])\.(\d)/g, '$10.$2'); JSON.parse(tune);
const V = { film: b64(small, 'video/mp4'), poster: frame(at.n4 + 6, 'poster'), live: frame(at.a4 + 2, 'live'), made, levels: fs.readFileSync(path.join(work, 'levels.json'), 'utf8'), tune, numbers, engine, kb: String(kb), strip: shots.map((s, i) => `<button><img src="${frame(s.at, 'th' + i, 'scale=240:-2', 5)}" alt=""></button>`).join(''), layer: [1, 2, 3, 4].map(i => img(pic('l' + i))).join(''), paint: [3, 4].map(i => img(pic('p' + i, 'crop=480:270:240:420,scale=1440:-2'))).join(''), shots: JSON.stringify(shots.map(({ t, d, name, text }) => ({ t, d, name, text }))) };
const html = read('page.html').replace(/\{\{(\w+)\}\}/g, (_, k) => { if (V[k] == null) throw Error('missing ' + k); return V[k]; }), out = path.join(root, 'How it was made.html'); fs.writeFileSync(out, html); console.log(out, (html.length / 1e6).toFixed(1), 'MB,', kb, 'KB of code');
