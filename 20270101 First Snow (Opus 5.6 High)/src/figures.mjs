// Renders every picture of the implementation page:  node src/figures.mjs WORKDIR
import { spawnSync } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const src = path.dirname(fileURLToPath(import.meta.url)), work = path.resolve(process.argv[2]), run = a => { const r = spawnSync(process.execPath, [path.join(src, 'shoot.mjs'), work, ...a], { stdio: 'inherit' }); if (r.status) process.exit(r.status); };
const B = '{yaw:.34,zoom:1.05}', f = (w, h, n, s = '{}', o = '{}') => `fig(${w},${h},${n},${s},${o})`;
run(['--clay', 'f-clay', 'clay([[0,0,0,-2,20],[38,0,0,-2,20],[88,0,-3,-2,20]],560,620)']);
run(['f-hero', f(1600, 900, 64, '{yaw:.36,zoom:1,ty:-2.6}'), 'f-b1', f(900, 900, 24, B, "{hide:'ehklfs'}"), 'f-b2', f(900, 900, 24, B, "{hide:'hklfs'}"), 'f-b3', f(900, 900, 24, B, "{hide:'hkfs'}"), 'f-b4', f(900, 900, 24, B, "{hide:'kfs'}"), 'f-b5', f(900, 900, 24, B, "{hide:'fs'}"), 'f-b6', f(900, 900, 32, B),
  'f-sss0', f(800, 700, 24, '{zoom:3,ty:-2.6,yaw:.3}', "{flat:1,hide:'s'}"), 'f-sss1', f(800, 700, 24, '{zoom:3,ty:-2.6,yaw:.3}', "{hide:'s'}"), 'f-eye', f(1400, 700, 40, '{zoom:5,ty:-.1,yaw:.2}', "{hide:'s'}"), 'f-knit', f(1400, 700, 40, '{zoom:3.6,ty:5.2,yaw:.5}'), 'f-blink', f(800, 700, 24, '{zoom:2,ty:-2.1,yaw:.2,face:[1,.5,0,0]}', "{hide:'s'}"), 'f-smile', f(800, 700, 24, '{zoom:2,ty:-2.1,yaw:.2,face:[.1,1,.3,0]}', "{hide:'s'}"),
  'numbers', 'JSON.stringify({points:Q.mesh.n,triangles:Q.mesh.idx.length/3,hairs:Q.hair.n,lashes:Q.lash.n,stitches:Q.cap.n+Q.col.n,fuzz:Q.fuzzCap.n+Q.fuzzCol.n})']);
