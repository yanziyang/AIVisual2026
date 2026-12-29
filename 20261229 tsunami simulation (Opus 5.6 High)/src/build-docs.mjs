// Builds Implementation.html from its text, the recorded data and the pictures.   node src/build-docs.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const src = path.dirname(fileURLToPath(import.meta.url)), d = f => path.join(src, 'docs', f), out = path.join(path.dirname(src), 'Implementation.html');
const html = fs.readFileSync(d('implementation.html'), 'utf8').replace('/*DATA*/', () => fs.readFileSync(d('data.json'), 'utf8')).replace(/\/\*IMG:(\w+)\*\//g, (_, n) => 'data:image/jpeg;base64,' + fs.readFileSync(d(n + '.jpg')).toString('base64'));
fs.writeFileSync(out, html); console.log(out, (html.length / 1e3).toFixed(0), 'kB');
