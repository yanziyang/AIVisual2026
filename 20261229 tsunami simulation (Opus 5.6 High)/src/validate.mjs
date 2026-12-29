// Numerical validation of the fluid solver against known solutions.   node src/validate.mjs [out.json]
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { open } from './drive.mjs';
const src = path.dirname(fileURLToPath(import.meta.url)), rd = f => fs.readFileSync(path.join(src, f), 'utf8'), page = path.join(os.tmpdir(), 'tank-validate.html');
fs.writeFileSync(page, `<!doctype html><canvas id=c></canvas><script>${rd('01-config.js')}\n${rd('03-solver.js')}\n${rd('validate-cases.js')}</script>`);
const b = await open(pathToFileURL(page).href, { w: 400, h: 300 });
try { await b.until('window.READY'); const names = await b.ev('Object.keys(CASES)'), only = process.argv[3]?.split(','), out = { gpu: await b.ev('GPU') }; console.log(out.gpu);
  for (const n of names) { if (only && !only.includes(n)) continue; const r = await b.ev(`CASES.${n}()`); out[n] = r; console.log(n.padEnd(12), JSON.stringify(r, (k, v) => Array.isArray(v) ? `[${v.length}]` : v)); }
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out)); } finally { await b.close(); }
