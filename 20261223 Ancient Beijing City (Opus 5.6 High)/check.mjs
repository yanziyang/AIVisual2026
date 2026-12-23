// Checks that nothing moves that should not. Two tests:
//   node check.mjs WORKDIR           compares bare frames (no snow, no grain) made by:
//     TAG=bare OPT="{nosnow:1,nograin:1,nodrift:1,nocrows:1}" node render.mjs stills WORKDIR 0,1.5,3,4.7,6.5,8.1,9.983
//   node check.mjs WORKDIR film.mp4  measures any shift of the buildings and of the emperor's upper body in the finished film
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { scene } from './src/scene.mjs';
const [work, film] = process.argv.slice(2), FF = process.env.FFMPEG || 'ffmpeg', W = 1920, H = 1080;
const raw = a => { const r = spawnSync(FF, ['-v', 'error', ...a, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 30 }); if (r.status) throw Error(r.stderr.toString()); return r.stdout; };
const F = scene.figure, k = F.height / F.body.tall, waist = Math.floor(F.at[1] + (F.body.waist - F.body.feet[1]) * k), top = Math.round(F.at[1] - F.height - 6), half = Math.ceil(170 * k);
const body = { x: Math.round(F.at[0] - half), y: top, w: half * 2, h: waist - top }, hall = { x: 560, y: 330, w: 760, h: 330 };
if (!film) {
  const files = fs.readdirSync(work).filter(f => /^bare-.*\.png$/.test(f)).sort(), mask = raw(['-i', path.join(path.dirname(process.argv[1]), 'layers/mask.png')]), A = raw(['-i', path.join(work, files[0])]);
  for (const f of files.slice(1)) { const B = raw(['-i', path.join(work, f)]); let build = 0, bn = 0, up = 0, un = 0, low = 0, ground = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, d = Math.abs(A[i] - B[i]); if (x >= body.x && x < body.x + body.w && y >= body.y && y < waist) { un++; up = Math.max(up, d); } else if (y >= waist && Math.abs(x - F.at[0]) < 220 && y < F.at[1] + 30) low = Math.max(low, d); else if (!mask[i]) { bn++; build = Math.max(build, d); } } console.log(f.padEnd(16), `largest change (0-255): buildings and ground ${build} over ${bn} px, emperor above the belt ${up} over ${un} px, robe below the belt ${low}`); }
} else {
  // the median over many frames removes the falling snow; then the best-fitting shift between moments is found to 1/10 px
  const med = (t, R) => { const n = 25, b = raw(['-ss', String(t), '-i', film, '-frames:v', String(n), '-vf', `crop=${R.w}:${R.h}:${R.x}:${R.y}`]), m = R.w * R.h, o = new Float32Array(m), v = new Uint8Array(n); for (let i = 0; i < m; i++) { for (let j = 0; j < n; j++) v[j] = b[j * m + i]; o[i] = v.sort()[n >> 1]; } return o; };
  const shift = (A, B, R) => { let gxx = 0, gxy = 0, gyy = 0, bx = 0, by = 0; const mean = Q => Q.reduce((a, b) => a + b, 0) / Q.length, ma = mean(A), mb = mean(B); for (let y = 2; y < R.h - 2; y++) for (let x = 2; x < R.w - 2; x++) { const i = y * R.w + x, gx = (A[i + 1] - A[i - 1]) / 2, gy = (A[i + R.w] - A[i - R.w]) / 2, d = B[i] - mb - A[i] + ma; if (Math.abs(d) > 25) continue; gxx += gx * gx; gxy += gx * gy; gyy += gy * gy; bx -= gx * d; by -= gy * d; } const D = gxx * gyy - gxy * gxy; return [(gyy * bx - gxy * by) / D, (gxx * by - gxy * bx) / D]; };
  for (const [name, R] of Object.entries({ hall, 'emperor above the belt': body })) { const A = med(0, R); for (const t of [2.4, 4.8, 7.2, 9.5]) { const [x, y] = shift(A, med(t, R), R); console.log(name.padEnd(24), `0 s to ${t} s: shift ${x.toFixed(3)}, ${y.toFixed(3)} px`); } }
}
