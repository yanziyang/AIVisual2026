// Runs the colony without graphics, much faster than real time, and reports growth and any misbehaving ants.
//   node tools/soak.mjs HOURS [step seconds, default .05] [seed] [workers at the start]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');
const code = fs.readdirSync(src).filter(f => /^0[1-4]-/.test(f)).sort().map(f => fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
const hours = +(process.argv[2] || 1), dt = +(process.argv[3] || .05), seed = +(process.argv[4] || 1), workers = +(process.argv[5] || 90);
const run = new Function('hours', 'dt', 'seed', 'workers', 'log', code + `
  const t0 = performance.now(); setSeed(seed); startColony(workers); log('start', ((performance.now() - t0) / 1000).toFixed(1) + ' s', 'area', soil.area);
  const name = Object.keys(T); let bad = { float: 0, deep: 0, n: 0, fall: 0, idle: 0 }, still = new Map(), worst = [], falls = 0;
  const steps = hours * 3600 / dt, rep = Math.round(steps / 12); let tw = performance.now();
  for (let s = 1; s <= steps; s++) {
    tick(dt); dropFoods(dt);
    if (s % Math.round(1 / dt) === 0) for (const a of ants) {
      if (a.st === T.DEAD) continue; if (a.st === T.FALL) { bad.fall++; continue; } bad.n++;
      const f = sample(a.x, a.y, a.z); if (f < .25) bad.float++; if (f > .8) bad.deep++;
      // moving states that stay within 1.5 mm for over 40 s
      const k = still.get(a.id); if (!k || Math.hypot(a.x - k.x, a.y - k.y) > 1.5 || a.v < 2 || a.pairT) still.set(a.id, { x: a.x, y: a.y, t: colony.t }); else if (colony.t - k.t > 40) { bad.idle++; if (worst.length < 40 && !k.w) { k.w = 1; worst.push(name[a.st] + a.sub + ' ' + [a.x, a.y, a.z, a.nx, a.ny, a.nz].map(v => v.toFixed(1)).join(' ') + ' t' + colony.t.toFixed(0)); } }
    }
    if (s % rep === 0) {
      const c = {}; for (const a of ants) c[name[a.st]] = (c[name[a.st]] || 0) + 1; const k = [0, 0, 0, 0]; for (const b of brood) k[b.kind]++;
      log((colony.t / 60).toFixed(0) + ' min', 'workers', colony.workers, 'brood', k.join('/'), 'area', soil.area, 'faces', faces.map(f => f.kind[0] + f.n).join(' '), 'rooms', chambers.length, 'loads', colony.loads, 'meals', colony.meals, 'greets', colony.greets, 'food', colony.food.toFixed(0), 'water', colony.water.toFixed(0), 'gaveUp', colony.gaveUp, 'letGo', colony.letGo, 'inSoil', colony.dugOut, 'dead', colony.died, 'carriedOut', colony.buried, JSON.stringify(c), 'need', colony.need.dig.toFixed(2), ((performance.now() - tw) / rep).toFixed(2) + ' ms/step'); tw = performance.now();
    }
  }
  log('checks', bad.n, 'floating', bad.float, 'inside soil', bad.deep, 'falling', bad.fall, 'stuck-seconds', bad.idle); log(worst.join('\\n'));
  // picture of the coarse map
  const rows = []; for (let y = CY - 1; y >= 0; y -= 3) { let r = ''; for (let x = 0; x < CX; x += 2) r += open[y * CX + x] ? (y > SOIL ? '.' : '#') : ' '; rows.push(r); } log(rows.join('\\n'));
`);
run(hours, dt, seed, workers, (...a) => console.log(...a));
