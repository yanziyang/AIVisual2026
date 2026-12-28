// Builds "How it was made.html": one file with every picture, the film preview and all data inside it; nothing is loaded from elsewhere.
//   node src/page.mjs WORKDIR      needs the finished MP4, WORKDIR/film.log (optional, for the render time) and WORKDIR/levels.json (from src/sound.py)
// Pictures are kept in WORKDIR/page and WORKDIR/pg-*.jpg; delete them to make them again. Text and layout live in src/page.html.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const src = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(src), work = process.argv[2]; if (!work) { console.log('usage: node src/page.mjs WORKDIR'); process.exit(1); }
const dir = path.join(work, 'page'), film = path.join(root, 'Threading the Sky.mp4'), FF = process.env.FFMPEG || 'ffmpeg'; fs.mkdirSync(dir, { recursive: true });
const run = (c, a) => { const r = spawnSync(c, a, { encoding: 'utf8', maxBuffer: 1e8 }); if (r.status) { console.log(c, a.join(' '), '\n', r.stdout, r.stderr || r.error); process.exit(1); } return r.stdout; };
const P = f => path.join(dir, f), fresh = (f, src) => fs.existsSync(P(f)) && fs.statSync(P(f)).mtimeMs > fs.statSync(src).mtimeMs, b64 = (f, m) => `data:${m};base64,${fs.readFileSync(P(f)).toString('base64')}`;
if (!fs.existsSync(path.join(work, 'figures.json'))) console.log(run(process.execPath, [path.join(src, 'render.mjs'), 'figures', work]));
const F = JSON.parse(fs.readFileSync(path.join(work, 'figures.json'), 'utf8')), still = (src, f, w, q) => { if (!fresh(f, src)) run(FF, ['-y', '-v', 'error', '-i', src, '-vf', `scale=${w}:-2:flags=lanczos`, '-q:v', String(q), P(f)]); return b64(f, 'image/jpeg'); };
// room between the walls at the pilot's height, from the slices: half a metre a point, so it is only as exact as that
const width = F.cuts.rows.map(r => { const b = Buffer.from(r, 'base64'), n = F.cuts.n, j = n / 2, at = i => b[(j * n + i) >> 3] & (128 >> ((j * n + i) & 7)); let a = n / 2, c = n / 2; while (a > 0 && !at(a - 1)) a--; while (c < n && !at(c)) c++; return (c - a) * F.cuts.step; });
const log = fs.existsSync(path.join(work, 'film.log')) ? fs.readFileSync(path.join(work, 'film.log'), 'utf8') : '', sec = [...log.matchAll(/shot \S+ (\d+) frames ([\d.]+) s\/frame/g)].reduce((s, m) => s + m[1] * m[2], 0);
const make = { // {{video}}, {{still:SECONDS:WIDTH}} from the film, {{fig:NAME:WIDTH}} from figures(), {{turn}}, {{json}}, {{levels}} and a few numbers
  video: () => { if (!fresh('film.mp4', film)) run(FF, ['-y', '-v', 'error', '-i', film, '-vf', 'scale=960:-2:flags=lanczos,fps=30', '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-maxrate', '1500k', '-bufsize', '3000k', '-g', '30', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', P('film.mp4')]); return b64('film.mp4', 'video/mp4'); },
  still: (t, w) => { const f = `s-${t}-${w}.jpg`; if (!fresh(f, film)) run(FF, ['-y', '-v', 'error', '-ss', t, '-i', film, '-frames:v', '1', '-vf', `scale=${w}:-2:flags=lanczos`, '-q:v', '4', P(f)]); return b64(f, 'image/jpeg'); },
  fig: (n, w) => still(path.join(work, `pg-${n}.jpg`), `f-${n}-${w}.jpg`, w, 4),
  turn: () => JSON.stringify(Array.from({ length: 36 }, (_, i) => String(i).padStart(2, '0')).map(i => still(path.join(work, `pg-turn-${i}.jpg`), `t-${i}.jpg`, 720, 6))),
  json: () => JSON.stringify(F), levels: () => fs.readFileSync(path.join(work, 'levels.json'), 'utf8'),
  tight: () => Math.min(...width).toFixed(1), frames: () => F.events.v.length.toLocaleString('en'), minutes: () => sec ? String(Math.round(sec / 60)) : '?' };
const html = fs.readFileSync(path.join(src, 'page.html'), 'utf8').replace(/\{\{(\w+)(?::([^}]*))?\}\}/g, (m, k, a) => { if (!make[k]) throw Error('unknown ' + m); return make[k](...(a ? a.split(':') : [])); }), dst = path.join(root, 'How it was made.html');
fs.writeFileSync(dst, html); console.log(dst, (html.length / 1e6).toFixed(1), 'MB; narrowest', make.tight(), 'm at', F.cuts.z[width.indexOf(Math.min(...width))], 'm; render', make.minutes(), 'min');
