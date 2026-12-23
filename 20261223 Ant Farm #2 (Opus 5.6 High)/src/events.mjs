// Finds when every foot touches the ground, without a GPU: runs the film's own scene code in Node and writes WORKDIR/steps.json
// for the soundtrack, as {shot: [[time, loudness 0..1, pan -1..1, size], ...]}.   node src/events.mjs WORKDIR
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = process.argv[2], src = fs.readdirSync(HERE).filter(f => /^\d\d-.*\.js$/.test(f) && !/^10/.test(f)).sort().map(f => fs.readFileSync(path.join(HERE, f), 'utf8')).join('\n');
const any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 1 : k === 'length' ? 0 : any(), apply: () => any(), construct: () => any(), set: () => true });
const tail = `
makeGrains(); makeAnts();
globalThis.steps = id => { const sh = SHOTS.find(s => s.id === id); S = { sh, ...sh.setup() }; const out = [], dt = 1 / 96; (S.actors || []).forEach(a => { const st = a.G.stride * a.size, last = {}; if (a.lod === 2) return; for (let t = 0; t < sh.dur; t += dt) { if (a.show && !a.show(t)) continue; const s = a.s(t); for (let l = 0; l < 3; l++) for (let q = 0; q < 2; q++) { const k = Math.floor(s / st + PHASE[l][q]), id = l * 2 + q, p = last[id]; last[id] = k; if (p === undefined || k === p) continue; const c = sh.frame(t).cam, f = a.foothold(l, q, k).p, d = sub(f, c.eye), fw = nrm(sub(c.at, c.eye)), r = nrm(cross(fw, [0, 1, 0])), z = dot(d, fw); if (z < 1) continue; const x = dot(d, r) / (z * Math.tan(c.fov / 2 * PI / 180) * 16 / 9), w = Math.exp(-Math.pow(max(0, abs(x) - 1), 2) * 6), fz = typeof c.focus === 'number' ? c.focus : dot(sub(c.focus, c.eye), fw); out.push([+t.toFixed(3), +(w * min(1, Math.pow(13 / z, 1.2)) / (1 + Math.pow(abs(z - fz) / (z * .3), 2))).toFixed(3), +clamp(x, -1, 1).toFixed(2), +(a.kind === 'queen' ? 2 : a.size).toFixed(2)]); } } }); return out.filter(e => e[1] > .03).sort((a, b) => a[0] - b[0]); };
globalThis.ids = SHOTS.filter(s => !s.test).map(s => [s.id, s.dur]);`;
const ctx = vm.createContext({ console, performance, gl: any(), document: any(), navigator: {}, Image: any(), OffscreenCanvas: any() }); ctx.window = ctx; ctx.globalThis = ctx;
vm.runInContext(src + tail, ctx); const only = process.argv[3]?.split(','), R = {};
for (const [id, dur] of ctx.ids) { if (id === '10' || only && !only.includes(id)) continue; const t0 = Date.now(); R[id] = ctx.steps(id); console.log(id, R[id].length, 'steps', Date.now() - t0, 'ms'); }
fs.writeFileSync(path.join(OUT, 'steps.json'), JSON.stringify(R));
