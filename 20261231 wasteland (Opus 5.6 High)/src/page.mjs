// Builds "How it was made.html": one file with a small copy of the film, all pictures, one of the sets and the film's own renderer inside. Nothing is loaded from elsewhere.
//   node src/page.mjs WORKDIR     needs the finished MP4, WORKDIR/levels.json (sound.py), WORKDIR/numbers.json, WORKDIR/sets/corridor.* and pg-*.jpg (render.mjs figures). Text and layout: src/page.html
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const src = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(src), work = process.argv[2]; if (!work) { console.log('usage: node src/page.mjs WORKDIR'); process.exit(1); }
const film = path.join(root, 'Room Service.mp4'), FF = process.env.FFMPEG || 'ffmpeg', dir = path.join(work, 'page'), P = f => path.join(dir, f), read = f => fs.readFileSync(path.join(src, f), 'utf8').replace(/\r\n/g, '\n'); fs.mkdirSync(dir, { recursive: true });
const run = a => { const r = spawnSync(FF, ['-y', '-v', 'error', ...a], { encoding: 'utf8' }); if (r.status !== 0) { console.log(a.join(' '), r.stderr || r.error); process.exit(1); } }, b64 = (f, m = 'image/jpeg') => `data:${m};base64,${fs.readFileSync(f).toString('base64')}`;
const small = P('film.mp4'); if (!fs.existsSync(small) || fs.statSync(small).mtimeMs < fs.statSync(film).mtimeMs) run(['-i', film, '-vf', 'scale=1280:-2', '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-maxrate', '2600k', '-bufsize', '5M', '-g', '24', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', small]);
const frame = (t, n, vf = 'scale=1280:-2', q = 4) => { run(['-ss', t.toFixed(3), '-i', film, '-frames:v', '1', '-vf', vf, '-q:v', String(q), P(n + '.jpg')]); return b64(P(n + '.jpg')); };
// id, name, second inside the shot for the small picture, text
const NOTES = [
  ['a1', 'A drop', 2.6, 'Sixty years of quiet. Then one drop lets go of a leaf above the front desk.'],
  ['a2', 'Ding', .7, 'It hits the desk bell. The picture was drawn 36 times for every frame here, so that the spray stays fine.'],
  ['a3', 'Someone rang', 1.5, 'On the board in the garage a lamp comes on: room 512.'],
  ['a4', 'The garage', 4.8, 'The basement has been under water for a long time. Two eyes open in the dark.'],
  ['a5', 'Otto', 3.0, 'Shutters for eyelids, moss on the shoulders. He needs a moment.'],
  ['a6', 'Up', 2.6, 'He shakes off the leaves and lifts the suitcase out of the water.'],
  ['a7', 'The title', 3.2, 'The bright net on the ceiling is sunlight, thrown up by the ripples.'],
  ['b1', 'Stairs', 1.6, 'Three wheels on a star. That is how a robot on wheels climbs stairs.'],
  ['b2', 'The lobby', 4.4, 'Part of the roof is gone and a tree has moved in. The sun does the rest.'],
  ['b3', 'The record', 3.0, 'He puts the needle down. The band has been waiting since the last evening.'],
  ['b4', 'Company', 1.8, 'The swallows were not expecting music.'],
  ['b5', 'No power', 2.0, 'He presses the button twice, as everybody does.'],
  ['b6', 'An idea', .8, 'He plugs the hotel into himself.'],
  ['b7', 'Lights', 3.6, 'Lamp after lamp wakes up across the hall, and the record turns into an orchestra.'],
  ['b8', 'Going up', 1.8, 'He straightens up. It is his job, after all.'],
  ['c1', 'Five', 1.2, 'The hand creeps round the dial.'],
  ['c2', 'The corridor', 3.4, 'Fifteen lamps, one after the other.'],
  ['c3', 'Late', 2.2, 'Now he is in a hurry.'],
  ['c4', 'Crack', 1.0, 'The music stops, and he does too.'],
  ['c5', 'The gap', 1.8, 'Sixty boards fall, each with its own spin. Time runs at a quarter of its speed while he is in the air.'],
  ['c6', 'Made it', 1.2, 'More or less.'],
  ['c7', 'Knock, knock', 1.8, 'Hat straight first.'],
  ['d1', 'Room 512', 3.0, 'The door has not been opened for a while, and it says so.'],
  ['d2', 'The balcony', 4.0, 'Half the wall is missing. The chair is still there.'],
  ['d3', 'Nobody', 3.6, 'He puts the suitcase down very gently.'],
  ['d4', 'The latches', 2.6, 'Then the suitcase opens by itself.'],
  ['d5', 'What was inside', 2.4, 'It wanted to get out all this time.'],
  ['d6', 'Holding on', 2.0, 'He does not seem to mind that nobody signed for it.'],
  ['e1', 'Hotel Miramar', 8.6, 'The sun goes down while the camera flies back, and every window in the house lights up.'],
  ['f1', 'The next guest', 2.4, 'Somebody rings.'],
  ['z1', 'The end', 2.4, 'The record is still running.']];
const list = JSON.parse(fs.readFileSync(path.join(work, 'shots.json'), 'utf8')); let t = 0; const at = {}, shots = list.map(([id, n]) => { const N = NOTES.find(q => q[0] === id), s = { id, t, d: n / 24, name: N[1], text: N[3], at: t + N[2] }; at[id] = t; t += n / 24; return s; }), total = list.reduce((a, q) => a + q[1], 0);
const img = u => `<img src="${u}" alt="">`, pic = (n, vf = 'scale=1440:-2') => { run(['-i', path.join(work, `pg-${n}.jpg`), '-vf', vf, '-q:v', '3', P(n + '.jpg')]); return b64(P(n + '.jpg')); };
const MADE = [['a5', 3.0, 'Otto', 'Thirty-odd moving parts on one skeleton. His arms solve the elbow by themselves, so the hands can simply be told where to be.'], ['b2', 4.4, 'The rot', 'Paint peels where the noise says so. Under it lies plaster, under that brick, and the edges curl up. The same rule covers every wall in the house.'], ['a7', 3.4, 'The water', 'It mirrors the room, bends what lies below and carries the rings from each of Otto’s steps. The deeper it gets, the greener it is.'], ['c5', 1.6, 'The collapse', 'Boards, bricks, dust and splinters follow from one start number, so any moment can be drawn without the ones before it.'], ['b7', 2.6, 'The big switch-on', 'A front of light sweeps through the stored lamplight. Every lamp flickers first, because old lamps do.'], ['e1', 9.4, 'The whole hotel', 'Six storeys, a cliff and the sea. The sun, the sky and the windows change together while the camera moves.']];
const made = MADE.map(([id, s, h, x], i) => `<div>${img(frame(at[id] + s, 'made' + i, 'scale=800:-2')).replace('alt=""', `alt="${h}"`)}<h3>${h}</h3><p>${x}</p></div>`).join('');
const js = fs.readdirSync(src).filter(f => /^\d+-.*\.js$/.test(f)).sort(), all = [...fs.readdirSync(src).filter(f => /\.(js|mjs|py)$/.test(f)), 'bake/Program.cs'], kb = Math.round(all.reduce((a, f) => a + read(f).length, 0) / 1024);
const boot = `(async()=>{const say=m=>parent.postMessage(m,'*');for(let i=0;i<1200;i++){if(window.FAILED){say({bad:window.FAILED});return}if(window.READY)break;await new Promise(r=>setTimeout(r,100))}let got;const files=new Promise(r=>got=r);window.fetch=async u=>{const f=await files;return{ok:true,arrayBuffer:async()=>u.endsWith('.geo')?f.geo:f.lit}};onmessage=e=>{const m=e.data;if(m.geo){got(m);live(say);return}if(m.wave)LV.wave=LV.t;for(const k of['day','lamp','haze','bounce','dance','freeze','off'])if(k in m)LV[k]=m[k];if(m.env)LV.env=true};say({want:1})})();`;
const code = js.map(read).join('\n'), half = code.replace('+(new URLSearchParams(location.search).get("s") || 1)', '.5'); if (half === code) throw Error('size switch not found');
const engine = `const FPS=24;\n${half}\n${read('live.js')}\n${boot}`.replace(/<\/script/g, '<\\/script');
const log = JSON.parse(fs.readFileSync(path.join(work, 'numbers.json'), 'utf8')), nf = x => Number(x).toLocaleString('en-US');
const numbers = [['Picture', `1920 × 1080, 24 frames a second, ${nf(total)} frames, ${(total / 24).toFixed(0)} seconds, ${shots.length} shots`], ['Pictures drawn', `${nf(log.pictures)}, averaged down to ${nf(total)}`], ['Triangles', `up to ${log.mtri} million in one set`], ['Light rays', `${nf(log.rays)} million first rays, up to three bounces each, ${log.bake} minutes`], ['Render time', `about ${log.minutes} minutes on a laptop chip (Intel Iris Xe)`], ['Code', `${kb} KB in ${all.length} files, without libraries apart from numpy for the sound`], ['Music', '120 beats a minute, four beats to a bar'], ['Sound', `48 kHz stereo, about ${String(log.lufs).replace('-', '−')} LUFS`]].map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('');
const py = read('sound.py'), tune = py.match(/^TUNE = (\[.*\])$/m)[1].replace(/None/g, 'null').replace(/\(/g, '[').replace(/\)/g, ']').replace(/([\[ ])\.(\d)/g, '$10.$2'); JSON.parse(tune);
const C = Object.fromEntries([...py.match(/^C = dict\((.*)\)$/m)[1].matchAll(/(\w+)=\(([^)]*)\)/g)].map(m => [m[1], m[2].split(',').map(Number)])), chords = JSON.stringify(JSON.parse(py.match(/^CH = (\[.*\])$/m)[1].replace(/'/g, '"')).map(k => C[k]));
const again = read('../README.md').match(/## Make the film again[\s\S]*?```\n([\s\S]*?)```/)[1].trim().replace(/&/g, '&amp;').replace(/</g, '&lt;');
const gz = f => zlib.gzipSync(fs.readFileSync(path.join(work, 'sets', f)), { level: 9 }).toString('base64');
const V = { film: b64(small, 'video/mp4'), poster: frame(at.d1 + 3.4, 'poster'), live: frame(at.c2 + 3.6, 'live'), made, levels: fs.readFileSync(path.join(work, 'levels.json'), 'utf8'), tune, chords, numbers, engine, again, geo: gz('corridor.geo'), lit: gz('corridor.light'), kb: String(kb), n: String(log.n), rays: nf(log.rays), mvert: log.mvert, strip: shots.map((s, i) => `<button><img src="${frame(s.at, 'th' + i, 'scale=240:-2', 5)}" alt=""></button>`).join(''), layer: [1, 2, 3, 4].map(i => img(pic('l' + i))).join(''), sheet: [1, 2, 3].map(i => img(pic('s' + i))).join(''), avg: [1, 4, 18].map(i => img(pic('n' + i))).join(''), shots: JSON.stringify(shots.map(({ t, d, name, text }) => ({ t, d, name, text }))) };
const html = read('page.html').replace(/\{\{(\w+)\}\}/g, (_, k) => { if (V[k] == null) throw Error('missing ' + k); return V[k]; }), out = path.join(root, 'How it was made.html'); fs.writeFileSync(out, html); console.log(out, (html.length / 1e6).toFixed(1), 'MB,', kb, 'KB of code');
