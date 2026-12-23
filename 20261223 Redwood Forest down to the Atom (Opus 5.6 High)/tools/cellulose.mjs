// Builds one glucose unit of a cellulose I-beta chain and writes src/02-cellulose.js.
//   node tools/cellulose.mjs
// Published values used: unit cell a 7.784, b 8.201, c 10.380 angstrom, gamma 96.5 degrees, two-fold screw axis
// (Nishiyama, Langan, Chanzy 2002). The atoms inside the cell are not the published coordinates. They are fitted here
// to standard bond lengths, angles and ring shape, the tg side group and the hydrogen-bond distances of cellulose I.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const A = 7.784, B = 8.201, C = 10.38, G = 96.5 * Math.PI / 180, bx = B * Math.cos(G), by = B * Math.sin(G);
const N = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'O2', 'O3', 'O4', 'O5', 'O6', 'H1', 'H2', 'H3', 'H4', 'H5', 'H61', 'H62', 'HO2', 'HO3', 'HO6'];
const I = Object.fromEntries(N.map((n, i) => [n, i]));
// name+ = next unit up the chain, name- = previous one, name^ = neighbour chain along b
const at = (p, s) => {
  const m = s.match(/^(\w+)([+\-^]?)$/), i = I[m[1]] * 3, x = p[i], y = p[i + 1], z = p[i + 2];
  return m[2] === '+' ? [-x, -y, z + C / 2] : m[2] === '-' ? [-x, -y, z - C / 2] : m[2] === '^' ? [x + bx, y + by, z] : [x, y, z];
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dist = (p, a, b) => len(sub(at(p, a), at(p, b)));
const ang = (p, a, b, c) => { const u = sub(at(p, a), at(p, b)), v = sub(at(p, c), at(p, b)); return Math.acos(Math.max(-1, Math.min(1, dot(u, v) / len(u) / len(v)))) * 180 / Math.PI; };
const tor = (p, a, b, c, d) => { const b1 = sub(at(p, b), at(p, a)), b2 = sub(at(p, c), at(p, b)), b3 = sub(at(p, d), at(p, c)), n1 = cross(b1, b2), n2 = cross(b2, b3); return Math.atan2(dot(cross(n1, n2), b2) / len(b2), dot(n1, n2)) * 180 / Math.PI; };
// The chain runs so that O4 of the next unit up bonds to C1 of this one.
const bonds = [['C1', 'C2', 1.525], ['C2', 'C3', 1.52], ['C3', 'C4', 1.525], ['C4', 'C5', 1.53], ['C5', 'C6', 1.51], ['C1', 'O5', 1.42], ['C5', 'O5', 1.435], ['C2', 'O2', 1.425], ['C3', 'O3', 1.43], ['C4', 'O4', 1.44], ['C6', 'O6', 1.425], ['C1', 'O4+', 1.40],
  ['C1', 'H1', 1.1], ['C2', 'H2', 1.1], ['C3', 'H3', 1.1], ['C4', 'H4', 1.1], ['C5', 'H5', 1.1], ['C6', 'H61', 1.1], ['C6', 'H62', 1.1], ['O2', 'HO2', .97], ['O3', 'HO3', .97], ['O6', 'HO6', .97]];
const nb = {}; for (const [a, b] of bonds) if (!/[+]/.test(b)) { (nb[a] ??= []).push(b); (nb[b] ??= []).push(a); }
nb.C1.push('O4+'); nb.O4.push('C1-');
const angles = []; for (const c in nb) for (let i = 0; i < nb[c].length; i++) for (let j = 0; j < i; j++) angles.push([nb[c][i], c, nb[c][j], c === 'O4' ? 116 : c === 'O5' ? 112.5 : c[0] === 'O' ? 108 : 109.7]);
const tors = [['O5', 'C1', 'C2', 'C3', 55], ['C1', 'C2', 'C3', 'C4', -52], ['C2', 'C3', 'C4', 'C5', 52], ['C3', 'C4', 'C5', 'O5', -55], ['C4', 'C5', 'O5', 'C1', 61], ['C5', 'O5', 'C1', 'C2', -60],
  ['O5', 'C5', 'C6', 'O6', 165], ['O5', 'C1', 'C2', 'O2', 176], ['C1', 'C2', 'C3', 'O3', -173], ['C5', 'C4', 'C3', 'O3', 173], ['C2', 'C3', 'C4', 'O4', 173], ['C1', 'O5', 'C5', 'C6', -176], ['C3', 'C2', 'C1', 'O4+', 173], ['O5', 'C1', 'O4+', 'C4+', -95], ['C1', 'O4+', 'C4+', 'C5+', -142]];
const pairs = [['O3', 'O5-', 2.75], ['O2', 'O6+', 2.87], ['HO3', 'O5-', 1.85]];
const energy = p => {
  let e = 0; const q = x => x * x;
  for (const [a, b, d] of bonds) e += 900 * q(dist(p, a, b) - d);
  for (const [a, b, c, d] of angles) e += .05 * q(ang(p, a, b, c) - d);
  for (const [a, b, c, d, t] of tors) { let x = tor(p, a, b, c, d) - t; x -= 360 * Math.round(x / 360); e += .012 * q(x); }
  for (const [a, b, d] of pairs) e += 25 * q(dist(p, a, b) - d);
  e += 25 * q(Math.min(dist(p, 'O6^', 'O3'), dist(p, 'O6', 'O3^')) - 2.8);   // hydrogen bond to the next chain in the sheet
  e += 14 * q(Math.min(dist(p, 'HO6', 'O3^'), dist(p, 'HO6^', 'O3')) - 1.9);
  // flat side of the ring parallel to the sheet (the b-c plane)
  const R = ['C1', 'C2', 'C3', 'C4', 'C5', 'O5'], n = [by / B, -bx / B, 0]; let m = 0; const h = R.map(r => dot(at(p, r), n)); for (const x of h) m += x / 6; for (const x of h) e += 2 * q(x - m) * .5; e += 3 * q(m);
  for (let i = 0; i < N.length; i++) for (let j = 0; j < i; j++) { const d = len([p[i * 3] - p[j * 3], p[i * 3 + 1] - p[j * 3 + 1], p[i * 3 + 2] - p[j * 3 + 2]]), lim = N[i][0] === 'H' && N[j][0] === 'H' ? 1.7 : 1.9; if (d < lim && !bonds.some(b => b.includes(N[i]) && b.includes(N[j]))) e += 60 * q(lim - d); }
  return e;
};
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// 1. one ring from bond lengths, angles and torsions
const put = (a, b, c, d, an, to) => { an *= Math.PI / 180; to *= Math.PI / 180; const u = sub(c, b), l = len(u), bc = u.map(x => x / l), n0 = cross(sub(b, a), bc), nl = len(n0), n = n0.map(x => x / nl), m = cross(n, bc); const k = [-d * Math.cos(an), d * Math.cos(to) * Math.sin(an), d * Math.sin(to) * Math.sin(an)]; return [0, 1, 2].map(i => c[i] + k[0] * bc[i] + k[1] * m[i] + k[2] * n[i]); };
const q = {}; q.C1 = [0, 0, 0]; q.C2 = [1.525, 0, 0]; q.C3 = put([0, 1, 0], q.C1, q.C2, 1.52, 110, 90);
const add = (n, a, b, c, d, an, to) => q[n] = put(q[a], q[b], q[c], d, an, to);
add('C4', 'C1', 'C2', 'C3', 1.525, 110, -52); add('C5', 'C2', 'C3', 'C4', 1.53, 110, 52); add('O5', 'C3', 'C4', 'C5', 1.435, 110, -55);
add('O2', 'C4', 'C3', 'C2', 1.425, 110, -173); add('O3', 'C1', 'C2', 'C3', 1.43, 110, -173); add('O4', 'C2', 'C3', 'C4', 1.44, 109, 173); add('C6', 'C3', 'C4', 'C5', 1.51, 111, -175); add('O6', 'C4', 'C5', 'C6', 1.425, 110, -75);
add('H1', 'C3', 'C2', 'C1', 1.1, 109, -65); add('H2', 'C4', 'C3', 'C2', 1.1, 109, 67); add('H3', 'C1', 'C2', 'C3', 1.1, 109, 67); add('H4', 'C2', 'C3', 'C4', 1.1, 109, -67); add('H5', 'C3', 'C4', 'C5', 1.1, 109, 65);
add('H61', 'C4', 'C5', 'C6', 1.1, 109, 45); add('H62', 'C4', 'C5', 'C6', 1.1, 109, 165); add('HO2', 'C3', 'C2', 'O2', .97, 108, 180); add('HO3', 'C2', 'C3', 'O3', .97, 108, 120); add('HO6', 'C5', 'C6', 'O6', .97, 108, 180);
const mid = [0, 1, 2].map(k => N.reduce((s, n) => s + q[n][k], 0) / 21);
// 2. best rigid placement about the screw axis
const place = w => { const [a, b, c, x, y] = w, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c), p = new Float64Array(63);
  N.forEach((n, i) => { let [X, Y, Z] = sub(q[n], mid); [X, Y] = [X * ca - Y * sa, X * sa + Y * ca]; [Y, Z] = [Y * cb - Z * sb, Y * sb + Z * cb]; [X, Y] = [X * cc - Y * sc, X * sc + Y * cc]; p[i * 3] = X + x; p[i * 3 + 1] = Y + y; p[i * 3 + 2] = Z; }); return p; };
const starts = []; for (let i = 0; i < 25000; i++) { const w = [rnd() * 6.2832, Math.acos(rnd() * 2 - 1), rnd() * 6.2832, (rnd() - .5) * 2, (rnd() - .5) * 2]; starts.push([energy(place(w)), w]); }
starts.sort((a, b) => a[0] - b[0]);
let best = null, bestE = 1e9;
for (const [, w0] of starts.slice(0, 12)) { let w = w0, e = energy(place(w)), s = .3; for (let i = 0; i < 1500; i++) { const t = w.map(x => x + (rnd() - .5) * s), f = energy(place(t)); if (f < e) { e = f; w = t; } else s = Math.max(.002, s * .994); } if (e < bestE) { bestE = e; best = w; } }
console.log('rigid', bestE.toFixed(1));
// 3. relax every atom
{ const p = place(best), m = new Float64Array(63), v = new Float64Array(63), steps = 1500;
  for (let s = 1; s <= steps; s++) { const lr = .02 * (1 - s / steps) + .0002;
    for (let i = 0; i < 63; i++) { const o = p[i], h = 1e-4; p[i] = o + h; const a = energy(p); p[i] = o - h; const b = energy(p); p[i] = o; const g = (a - b) / 2 / h; m[i] = .9 * m[i] + .1 * g; v[i] = .99 * v[i] + .01 * g * g; }
    for (let i = 0; i < 63; i++) p[i] -= lr * m[i] / (Math.sqrt(v[i]) + 1e-6); }
  best = p; bestE = energy(p); }
const p = best;
const z0 = (p[I.C1 * 3 + 2] + p[I.C4 * 3 + 2]) / 2; for (let i = 0; i < 21; i++) p[i * 3 + 2] -= z0;
console.log('bonds', bonds.map(([a, b, d]) => `${a}-${b} ${dist(p, a, b).toFixed(3)}`).join('  '));
const worst = angles.map(a => [a.slice(0, 3).join('-'), ang(p, ...a.slice(0, 3))]).sort((a, b) => a[1] - b[1]); console.log('angles', worst[0], worst.at(-1));
console.log('ring', tors.slice(0, 6).map(t => tor(p, ...t.slice(0, 4)).toFixed(0)).join(' '), ' O6', tor(p, 'O5', 'C5', 'C6', 'O6').toFixed(0), ' phi', tor(p, 'O5', 'C1', 'O4+', 'C4+').toFixed(0), 'psi', tor(p, 'C1', 'O4+', 'C4+', 'C5+').toFixed(0));
const chi = dot(cross(sub(at(p, 'O5'), at(p, 'C5')), sub(at(p, 'C4'), at(p, 'C5'))), sub(at(p, 'C6'), at(p, 'C5'))); console.log('C5 handedness', chi > 0 ? 'R/S+' : 'R/S-', chi.toFixed(2));
console.log('H-bonds', pairs.map(([a, b]) => a + '..' + b + ' ' + dist(p, a, b).toFixed(2)).join('  '), 'O6^..O3', dist(p, 'O6^', 'O3').toFixed(2), 'O6..O3^', dist(p, 'O6', 'O3^').toFixed(2));
// shortest contact between chains that are not bonded
const full = []; for (const [cx, cy, cz] of [[0, 0, 0], [bx, by, 0], [-bx, -by, 0], [(A + bx) / 2, by / 2, C / 4], [(A - bx) / 2, -by / 2, C / 4], [(-A + bx) / 2, by / 2, C / 4], [(-A - bx) / 2, -by / 2, C / 4]]) { const l = []; for (let u = -2; u < 3; u++) for (let i = 0; i < 21; i++) { const s = u & 1 ? -1 : 1; l.push([cx + s * p[i * 3], cy + s * p[i * 3 + 1], cz + p[i * 3 + 2] + u * C / 2, N[i]]); } full.push(l); }
const con = {}; for (let k = 1; k < full.length; k++) for (const a of full[0].slice(42, 63)) for (const b of full[k]) { const d = len(sub(a, b)), key = [a[3][0], b[3][0]].sort().join(''); if (!(con[key] < d)) con[key] = +d.toFixed(2); } console.log('closest contacts between chains', con);
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/02-cellulose.js');
fs.writeFileSync(out, `// Written by tools/cellulose.mjs. One glucose unit of a cellulose I-beta chain, in nanometres. The chain axis is z.\nconst CELL = { a: ${A / 10}, b: ${B / 10}, c: ${C / 10}, gamma: 96.5 };\nconst UNIT = [\n${N.map((n, i) => `  ['${n}', ${[0, 1, 2].map(k => (p[i * 3 + k] / 10).toFixed(5)).join(', ')}],`).join('\n')}\n];\n`);
console.log('energy', bestE.toFixed(2), '->', path.basename(out));
