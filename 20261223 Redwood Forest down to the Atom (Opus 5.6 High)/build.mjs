// Joins src/*.js into one self-contained HTML file. Needs only Node.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), src = path.join(root, 'src'), read = f => fs.readFileSync(path.join(src, f), 'utf8');
const files = fs.readdirSync(src).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
const script = `(()=>{'use strict';\n${files.map(f => `// ---- ${f}\n${read(f)}`).join('\n')}\n})();`;
if (/<\/script/i.test(script)) throw new Error('script text contains a closing tag');
const html = read('page.html').replace('/*APP*/', () => script), out = path.join(root, 'redwood-to-atom.html');
fs.writeFileSync(out, html); console.log(`${path.basename(out)}  ${(html.length / 1024).toFixed(0)} KB  from ${files.length} source files`);
