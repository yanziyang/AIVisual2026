// Builds "How it was made.html": one file, with every picture and sound inside it, nothing loaded from elsewhere.
//   node page.mjs WORKDIR         needs the finished MP4, WORKDIR/world, and WORKDIR/stem-*.wav (STEMS=1 python src/sound.py WORKDIR)
// Pictures are kept in WORKDIR/page; delete them to make them again. Text and layout live in src/page.html.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), work = process.argv[2]; if (!work) { console.log('usage: node page.mjs WORKDIR'); process.exit(1); }
const dir = path.join(work, 'page'), film = process.env.FILM || path.join(root, 'The World Through the Eyes of an Eagle.mp4'), FF = process.env.FFMPEG || 'ffmpeg', PY = process.env.PYTHON || 'python'; fs.mkdirSync(dir, { recursive: true });
const run = (c, a) => { const r = spawnSync(c, a, { encoding: 'utf8', maxBuffer: 1e8 }); if (r.status) { console.log(c, a.join(' '), '\n', r.stderr || r.error); process.exit(1); } return r.stdout; }, has = f => fs.existsSync(path.join(dir, f)), P = f => path.join(dir, f);
if (!has('figures.json')) { const o = run(process.execPath, [path.join(root, 'render.mjs'), 'eval', work, 'return figures()']); fs.writeFileSync(P('figures.json'), JSON.stringify(JSON.parse(o.slice(o.search(/^\{/m))))); }
if (!has('t3b.jpg')) run(PY, [path.join(root, 'src/land.py'), work]);
const html = fs.readFileSync(path.join(root, 'src/page.html'), 'utf8'), b64 = (f, m) => `data:${m};base64,${fs.readFileSync(f).toString('base64')}`;
const make = { // {{still:SECONDS:WIDTH[:crop]}} from the film, {{fig:NAME:WIDTH[:crop]}} from figures(), {{map:NAME}}, {{layer:NAME:FROM:LENGTH}}, {{json}}
  still: (t, w, crop) => { const f = `s-${t}-${w}${crop ? '-' + crop.replace(/,/g, '_') : ''}.jpg`; if (!has(f)) run(FF, ['-y', '-v', 'error', '-ss', t, '-i', film, '-frames:v', '1', '-vf', `${crop ? 'crop=' + crop.replace(/,/g, ':') + ',' : ''}scale=${w}:-2:flags=lanczos`, '-q:v', '4', P(f)]); return b64(P(f), 'image/jpeg'); },
  fig: (n, w, crop) => { const f = `f-${n}-${w}${crop ? '-c' : ''}.jpg`; if (!has(f)) run(FF, ['-y', '-v', 'error', '-i', path.join(work, `pg-${n}.jpg`), '-vf', `${crop ? 'crop=' + crop.replace(/,/g, ':') + ',' : ''}scale=${w}:-2:flags=${crop ? 'neighbor' : 'lanczos'}`, '-q:v', '4', P(f)]); return b64(P(f), 'image/jpeg'); },
  map: n => b64(P(n + '.jpg'), 'image/jpeg'),
  layer: (n, a, l) => { const f = `l-${n}-${a}.m4a`; if (!has(f)) run(FF, ['-y', '-v', 'error', '-ss', a, '-t', l, '-i', path.join(work, n === 'mix' ? 'sound.wav' : `stem-${n}.wav`), '-af', `loudnorm=I=-18:TP=-2,afade=t=in:d=0.15,afade=t=out:st=${l - .4}:d=0.4`, '-ar', '48000', '-c:a', 'aac', '-b:a', '96k', P(f)]); return b64(P(f), 'audio/mp4'); },
  json: () => fs.readFileSync(P('figures.json'), 'utf8') };
const out = html.replace(/\{\{(\w+)(?::([^}]*))?\}\}/g, (m, k, a) => (make[k] || (() => m))(...(a ? a.split(':') : []))), dst = path.join(root, 'How it was made.html'); fs.writeFileSync(dst, out); console.log(dst, (out.length / 1e6).toFixed(1), 'MB');
