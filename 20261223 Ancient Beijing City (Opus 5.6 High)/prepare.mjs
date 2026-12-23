// Cuts the still pictures in images/ into the flat layers the film uses (layers/). Run once after changing a picture:
//   node prepare.mjs
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { cut } from './src/cut.mjs';
const root = path.dirname(fileURLToPath(import.meta.url)), out = path.join(root, 'layers'); fs.mkdirSync(out, { recursive: true });
const base = path.join(process.env.LOCALAPPDATA || '', 'Microsoft/WinGet/Packages'); let FF = process.env.FFMPEG || 'ffmpeg';
if (!process.env.FFMPEG) try { for (const d of fs.readdirSync(base)) if (d.startsWith('Gyan.FFmpeg')) for (const e of fs.readdirSync(path.join(base, d))) { const f = path.join(base, d, e, 'bin/ffmpeg.exe'); if (fs.existsSync(f)) FF = f; } } catch { }
const load = (f, w, h, vf = '') => { const r = spawnSync(FF, ['-v', 'error', '-i', path.join(root, 'images', f), '-vf', `${vf}scale=${w}:${h}:flags=lanczos`, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 28 }); if (r.status) throw Error(r.stderr.toString()); return { w, h, d: new Uint8ClampedArray(r.stdout) }; };
const save = (f, { w, h, d }) => { const r = spawnSync(FF, ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-', '-frames:v', '1', '-update', '1', path.join(out, f)], { input: Buffer.from(d.buffer, d.byteOffset, d.byteLength) }); if (r.status) throw Error(r.stderr.toString()); console.log('layers/' + f, w, h); };
cut(load, save);
