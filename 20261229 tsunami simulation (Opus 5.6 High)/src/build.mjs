// Joins the source files into one HTML file.   node src/build.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const src = path.dirname(fileURLToPath(import.meta.url)), out = path.join(path.dirname(src), 'Tsunami Wave Tank.html'), rd = f => fs.readFileSync(path.join(src, f), 'utf8');
// Three.js ships as two modules that import each other by name. Both become plain functions, so that the page also works from disk, where browsers refuse module files.
const names = s => s.split(',').map(p => p.trim()).filter(Boolean).map(p => { const [a, b] = p.split(/\s+as\s+/); return [a, b || a]; });
let core = rd('vendor/three.core.min.js'), mod = rd('vendor/three.module.min.js');
core = core.replace(/export\s*\{([^}]*)\};?\s*$/, (_, l) => 'return{' + names(l).map(([a, b]) => `${b}:${a}`) + '};');
let re = ''; mod = mod.replace(/import\s*\{([^}]*)\}\s*from\s*"\.\/three\.core\.min\.js";?/, (_, l) => 'const{' + names(l).map(([a, b]) => `${a}:${b}`) + '}=CORE;').replace(/export\s*\{([^}]*)\}\s*from\s*"\.\/three\.core\.min\.js";?/, (_, l) => { re = names(l).map(([a, b]) => `${b}:CORE.${a}`).join(); return ''; }).replace(/export\s*\{([^}]*)\};?\s*$/, (_, l) => 'return{' + names(l).map(([a, b]) => `${b}:${a}`) + (re ? ',' + re : '') + '};');
if (/\bexport\s*\{|\bimport\s*\{/.test(core + mod)) throw Error('Three.js module syntax was not fully converted');
const three = `const THREE=(()=>{const CORE=(()=>{${core}})();${mod}})();`;
const app = ['01-config', '02-town', '03-solver', '04-bodies', '05-tank', '06-materials', '07-models', '08-lab', '09-water', '10-post', '11-ui', '12-main'].map(f => rd(f + '.js')).join('\n'), safe = s => s.replace(/<\/script/gi, '<\\/script');
let html = rd('page.html').replace('/*STYLE*/', () => rd('style.css')).replace('/*THREE*/', () => safe(three)).replace('/*APP*/', () => '"use strict";\n' + safe(app)); fs.writeFileSync(out, html); console.log(out, (html.length / 1e3).toFixed(0), 'kB');
