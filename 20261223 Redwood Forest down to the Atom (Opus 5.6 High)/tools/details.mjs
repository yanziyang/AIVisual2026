// Builds implementation-details.html from src/details.html and a folder of stills taken with tools/shot.mjs.
//   node tools/details.mjs STILLS_FOLDER TREES FERNS
// The stills are named L<level>.jpg, for example "L-3.2=ZOOM.at(-3.2,24)". TREES and FERNS come from ZOOM.stats().
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), [dir, trees, ferns] = process.argv.slice(2);
const pics = Object.fromEntries(fs.readdirSync(dir).filter(f => /^L.*\.jpg$/.test(f)).map(f => [f.slice(1, -4), 'data:image/jpeg;base64,' + fs.readFileSync(path.join(dir, f)).toString('base64')]));
let s = fs.readFileSync(path.join(root, 'src/details.html'), 'utf8');
// each picture is stored once, in the script; the figures pick theirs up from there
s = s.replace(/src="\{\{L([^}]+)\}\}"/g, (_, k) => { if (!pics[k]) throw Error('no still for ' + k); return `data-l="${Number(k)}"`; }).replace('{{TREES}}', trees).replace('{{FERNS}}', Number(ferns).toLocaleString('en'))
  .replace('{{PICS}}', () => '{' + Object.entries(pics).map(([k, v]) => `"${Number(k)}":"${v}"`).join(',\n') + '}').replace("const $ = id", "for (const i of document.querySelectorAll('img[data-l]')) i.src = PICS[i.dataset.l];\nconst $ = id");
fs.writeFileSync(path.join(root, 'implementation-details.html'), s); console.log('implementation-details.html', (s.length / 1024).toFixed(0), 'KB', Object.keys(pics).length, 'stills');
