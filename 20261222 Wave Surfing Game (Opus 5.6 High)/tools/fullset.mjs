// Plays whole nine-wave sets headless: once with the pilot, once with random key mashing.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');
const { Game } = new Function(['00-util.js', '01-wave.js', '06-game.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n') + '\nreturn {Game};')();
for (const kind of ['pilot', 'random', 'idle']) for (const seed of [5, 17]) {
  const g = new Game(seed); g.reset('set'); let t = 0, r = {}, next = 0, why = {}, sunk = 0, tricks = {}, heights = [];
  while (!g.over && t < 900) {
    g.ev.length = 0; if (t >= next) { r = { turn: Math.floor(Math.random() * 3) - 1, pump: Math.random() < .4, brake: Math.random() < .25, jump: Math.random() < .3 }; next = t + Math.random() * .8; }
    g.update(1 / 60, kind === 'pilot' ? g.pilot(1 / 60) : kind === 'random' ? r : { turn: 0, pump: false, brake: false, jump: false }); t += 1 / 60;
    for (const e of g.ev) { if (e.type === 'wipe') why[e.why] = (why[e.why] || 0) + 1; if (e.type === 'trick') { const k = e.name.replace(/[\d.]+ s/, '').replace(' · clean', ''); tricks[k] = (tricks[k] || 0) + 1; } if (e.type === 'wave') heights.push(g.wave(g.k).H.toFixed(1)); }
    if (![...g.p, ...g.v].every(Number.isFinite)) { console.log('NaN at', t); break; } if (g.st === 'water' && Math.abs(g.p[1] - g.s.y) > 1) sunk++;
  }
  console.log(`${kind} ${seed}: ${g.over ? 'finished' : 'NOT finished'} after ${(t / 60).toFixed(1)} min, wave ${g.n}, score ${g.score}, best tube ${g.best.tube.toFixed(1)} s, air ${g.best.air.toFixed(1)} m, off-surface ${sunk}\n   falls ${JSON.stringify(why)} tricks ${JSON.stringify(tricks)}\n   wave heights ${heights.join(' ')}`);
}
