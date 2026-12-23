// Checks the fibril model without graphics:  node tools/check-atoms.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src'), read = f => fs.readFileSync(path.join(src, f), 'utf8');
const code = read('01-core.js').split('const canvas')[0] + read('02-cellulose.js') + read('03-path.js') + read('07-fibrils.js').split('const NANODRAW')[0];
const t0 = performance.now();
new Function(code + `
  const A = FIBRIL.atoms, mid = A.filter(p => p[2] < -4 && p[2] > -6), n = (a, b) => V.len(V.sub(a, b));
  // every heavy atom bonds to 1..4 others at real distances, and nothing else comes too close
  const bond = { CC: [], CO: [], CH: [], HO: [] }; let clash = 9; const E = ['C', 'O', 'H'];
  for (const a of mid) for (const b of A) if (a !== b) { const d = n(a, b); if (d < .17) { const k = [E[a[3]], E[b[3]]].sort().join(''); if (d < (k.includes('H') ? .12 : .165)) bond[k]?.push(d); else clash = Math.min(clash, d); } }
  for (const k in bond) console.log(k, bond[k].length, 'bonds', (Math.min(...bond[k]) * 1000).toFixed(0), 'to', (Math.max(...bond[k]) * 1000).toFixed(0), 'pm');
  const w = [0, 1].map(i => Math.max(...mid.map(p => p[i] + VDW[p[3]])) - Math.min(...mid.map(p => p[i] - VDW[p[3]]))); console.log('microfibril cross-section', w.map(x => x.toFixed(2)).join(' x '), 'nm,', FIBRIL.chains.length, 'chains');
  console.log('atoms per microfibril', A.length, ' visible', NANO.skin.length, ' filler tile', NANO.fill.length);
  console.log('microfibrils in tile', NANO.rods.length, ' per bundle', microfibrilsPerBundle.toFixed(0), ' bundle spacing', (TILE / 18).toFixed(1), 'nm');
  const T = NANO.target, f = NANO.frame(T.rot), p = T.atom, at = [0, 1, 2].map(i => T[['x', 'y', 'z'][i]] + f[0][i] * p[0] + f[1][i] * p[1] + f[2][i] * p[2]); console.log('target atom', p[6], 'at', at.map(x => x.toFixed(4)).join(' '), ' clearance', T.clear.toFixed(3), ' depth below end', p[2].toFixed(2));
  const r = NANO.rods.filter(r => Math.hypot(r.x - T.x, r.y - T.y) < .001); console.log('target rod present', r.length, r[0] && r[0].z.toFixed(2)); return 0;
`)();
console.log((performance.now() - t0).toFixed(0), 'ms');
