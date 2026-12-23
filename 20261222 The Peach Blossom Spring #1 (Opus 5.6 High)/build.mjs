// Joins three.js and src/*.js into one self-contained HTML file. Needs only Node.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(root, 'src');
const read = f => fs.readFileSync(path.join(src, f), 'utf8');

// three's "export{a as B,...}" becomes a plain object, so no module loading is needed on file://
const three = read('vendor/three.module.min.js').replace(/export\s*\{([^}]*)\};?\s*$/, (_, list) =>
  'return {' + list.split(',').map(s => {
    const [a, b] = s.trim().split(/\s+as\s+/);
    return `${b || a}:${a}`;
  }).join(',') + '};');
if (!three.includes('return {')) throw new Error('three.js export list not found');

const files = fs.readdirSync(src).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
const app = files.map(f => `// ---- ${f}\n${read(f)}`).join('\n');
const script = `const THREE=(()=>{${three}\n})();\n(()=>{'use strict';\n${app}\n})();`;
if (/<\/script/i.test(script)) throw new Error('script text contains a closing tag');
const html = read('page.html').replace('/*APP*/', () => script);
const out = path.join(root, 'peach-blossom-spring.html');
fs.writeFileSync(out, html);
console.log(`${path.basename(out)}  ${(html.length / 1024).toFixed(0)} KB  from ${files.length} source files`);
