// Joins the source into one page that works offline:  node src/build.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const src = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(src), read = f => fs.readFileSync(path.join(src, f), 'utf8');
export const engine = () => { const g = Object.fromEntries(fs.readdirSync(path.join(src, 'glsl')).map(f => [f.replace('.glsl', ''), read('glsl/' + f)])); return ('const GLSL=' + JSON.stringify(g) + ';\n' + fs.readdirSync(src).filter(f => /^\d+-.*\.js$/.test(f)).sort().map(read).join('\n')).replace(/<\/script/g, '<\\/script'); };
export const html = () => read('page.html').replace('/*ENGINE*/', () => engine());
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const out = path.join(root, 'First Snow.html'); fs.writeFileSync(out, html()); console.log(out, (fs.statSync(out).size / 1024).toFixed(0), 'KB'); }
