// Packs src/details.html, the film's own source and the pictures into one offline page, "How it was made.html".
//   node prepare.mjs && node build-details.mjs
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), FF = process.env.FFMPEG || 'ffmpeg';
const jpeg = (f, vf, q) => { const r = spawnSync(FF, ['-v', 'error', '-i', path.join(root, f), '-vf', vf, '-frames:v', '1', '-q:v', String(q), '-f', 'mjpeg', '-'], { maxBuffer: 1 << 27 }); if (r.status) throw Error(r.stderr.toString()); return 'data:image/jpeg;base64,' + r.stdout.toString('base64'); };
const png = f => 'data:image/png;base64,' + fs.readFileSync(path.join(root, f)).toString('base64');
const near = 'crop=400:250:', big = ',scale=800:500:flags=lanczos';
const data = {
  'palace.png': jpeg('layers/palace.png', 'null', 2), 'sky.png': jpeg('layers/sky.png', 'scale=1280:720', 3), 'mask.png': png('layers/mask.png'), 'body.png': png('layers/body.png'), 'panel.png': png('layers/panel.png'),
  photo: jpeg('images/guide-photo.jpg', 'null', 4), rejected: jpeg('images/rejected-ground.jpg', 'null', 5),
  near1: jpeg('images/palace.png', near + '596:330' + big, 4), near2: jpeg('images/palace-detail-2.png', near + '20:34' + big, 4), near3: jpeg('layers/palace.png', near + '596:330' + big, 4),
};
// each module becomes a function that returns its exports
const pack = (name, isAsync) => {
  let s = fs.readFileSync(path.join(root, 'src', name + '.mjs'), 'utf8'); const out = [...s.matchAll(/export (?:function|const) (\w+)/g)].map(m => m[1]);
  s = s.replace(/import fs from 'node:fs';/g, '').replace(/import \* as (\w+) from '\.\/(\w+)\.mjs';/g, 'const $1 = $2;').replace(/import (\{[^}]*\}) from '\.\/(\w+)\.mjs';/g, 'const $1 = $2;').replace(/export (function|const)/g, '$1').replace("'/layers/' + n", 'DATA[n]');
  return isAsync ? `async function ${name}() {\n${s}\n}` : `const ${name} = (() => {\n${s}\nreturn { ${out.join(', ')} };\n})();`;
};
const engine = [...['wind', 'scene', 'shaders', 'crows', 'figure', 'sound'].map(n => pack(n).replace('const scene = (() => {', 'const sceneModule = (() => {')), pack('film', true).replace('= scene;', '= sceneModule;')].join('\n');
if (/<\/script/i.test(engine) || /^\s*import /m.test(engine)) throw Error('a module was not packed cleanly');
const html = fs.readFileSync(path.join(root, 'src/details.html'), 'utf8').replace('/*DATA*/', () => 'const DATA = ' + JSON.stringify(data) + ';').replace('/*ENGINE*/', () => engine);
const file = path.join(root, 'How it was made.html'); fs.writeFileSync(file, html); console.log((html.length / 1e6).toFixed(2), 'MB');
