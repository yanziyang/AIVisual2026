// Joins src/ into one self-contained page. No dependencies: node build.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), src = path.join(root, 'src');
const js = fs.readdirSync(src).filter(f => f.endsWith('.js')).sort().map(f => fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
const html = fs.readFileSync(path.join(src, 'index.html'), 'utf8').replace('/*__SCRIPT__*/', () => js);
fs.writeFileSync(path.join(root, 'ninth-swell.html'), html); console.log(`ninth-swell.html ${(html.length / 1024).toFixed(0)} KB`);
