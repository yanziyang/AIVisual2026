// Checks the wood data and the camera path without graphics:  node tools/check-data.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src'), read = f => fs.readFileSync(path.join(src, f), 'utf8');
const code = read('01-core.js').split('const canvas')[0] + read('03-path.js') + read('04-wood.js');
const t0 = performance.now();
new Function(code + `
  console.log('cells', CELLS.rows, ' most edges', CELLS.most, ' target wall length', CELLS.target.l.toFixed(1), 'um  tile', CELLS.tx.toFixed(1), CELLS.ty.toFixed(1));
  console.log('rings', RINGS.wood, ' target ring', RINGS.targetRing, ' mean ring width', (WOOD.R / RINGS.wood).toFixed(2), 'mm  widest', Math.max(...RINGS.w).toFixed(2), 'narrowest', Math.min(...RINGS.w).toFixed(2));
  const size = (lo, hi) => { const c = CELLS.tile[0].cells.filter(c => !c.type && c.y / 1240 > lo && c.y / 1240 < hi); return (c.reduce((s, c) => { let a = 0; c.poly.forEach((p, i) => { const q = c.poly[(i + 1) % c.poly.length]; a += p.x * q.y - p.y * q.x; }); return s + Math.sqrt(Math.abs(a) / 2); }, 0) / c.length).toFixed(1); };
  console.log('mean cell size, square root of area: earlywood', size(0, .5), 'um, latewood', size(.92, 1), 'um');
  for (const L of [2.477, 2, 1, 0, -3, -6, -9]) { const k = cameraAt(L); console.log('L', L, 'direction', k.dir.map(x => x.toFixed(3)).join(' '), ' tilt from face-on', (Math.acos(k.dir[2]) / RAD).toFixed(0), ' view width', (metresPerPixel(k, 1080) * 1920).toPrecision(4), 'm'); }
`)();
console.log((performance.now() - t0).toFixed(0), 'ms');
