// Headless physics check: lets the demo pilot surf and prints what happened.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');
const code = ['00-util.js', '01-wave.js', '06-game.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const { Game } = new Function(code + '\nreturn {Game};')();
const secs = +process.argv[2] || 120, verbose = process.argv.includes('-v');
for (const seed of [11, 22, 33]) {
  const g = new Game(seed); let bad = 0, maxs = 0, air = 0, tube = 0, falls = {}, tricks = [], waves = 0, face = 0, top = 0;
  for (let i = 0; i < secs * 60; i++) {
    g.ev.length = 0; g.update(1 / 60);
    for (const e of g.ev) { if (e.type === 'wipe') falls[e.why] = (falls[e.why] || 0) + 1; if (e.type === 'trick') tricks.push(e.name); if (e.type === 'wave') waves++; }
    if (![...g.p, ...g.v, g.yaw].every(Number.isFinite)) { bad++; break; }
    maxs = Math.max(maxs, g.spd); if (g.st === 'air') { air++; top = Math.max(top, g.p[1] - g.s.y); } if (g.tube) tube++; if (g.s.u > 0 && g.s.u < g.s.F) face++;
    if (verbose && i % 15 === 0) console.log((i / 60).toFixed(2), g.st, g.aiS, 'u', g.s.u.toFixed(1), 'y', g.p[1].toFixed(1), 'hr', g.s.hr.toFixed(2), 'ph', g.s.ph.toFixed(2), 'spd', g.spd.toFixed(1), 'yaw', (wrap(g.yaw) * 57.3).toFixed(0), 'k', g.k, 'dir', g.s.w.dir);
  }
  const pc = x => (100 * x / (secs * 60)).toFixed(0) + '%';
  console.log(`seed ${seed}: NaN ${bad} | max speed ${maxs.toFixed(1)} | on face ${pc(face)} | air ${pc(air)} top ${top.toFixed(1)} m | tube ${pc(tube)} | waves ${waves} | falls ${JSON.stringify(falls)} | score ${g.score}`);
  console.log('   ', tricks.slice(0, 14).join(', '));
}
function wrap(a) { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; }
