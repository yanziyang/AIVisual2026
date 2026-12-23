// Draws the film frame by frame in a headless browser and pipes the frames to ffmpeg.
//   node render.mjs stills WORKDIR 0,2.5,7      single frames as PNG (seconds)
//   node render.mjs film   WORKDIR              all 600 frames as lossless pieces; run again to resume
//   node render.mjs final  WORKDIR [megabits]   joins the pieces with the sound into the MP4 in this folder
// WORKDIR holds temporary files and should be outside the repository. FFMPEG and BROWSER can override the paths found here.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { makeSound } from './src/sound.mjs';

const root = path.dirname(fileURLToPath(import.meta.url)), [mode, work, arg] = process.argv.slice(2);
if (!mode || !work) { console.log('usage: node render.mjs stills|film|final WORKDIR ...'); process.exit(1); }
const W = 1920, H = 1080, FPS = 60, FRAMES = 600, PIECE = 60;
fs.mkdirSync(work, { recursive: true });

function findFfmpeg() {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  const base = path.join(process.env.LOCALAPPDATA || '', 'Microsoft/WinGet/Packages');
  try {
    for (const d of fs.readdirSync(base)) if (d.startsWith('Gyan.FFmpeg'))
      for (const e of fs.readdirSync(path.join(base, d))) { const f = path.join(base, d, e, 'bin/ffmpeg.exe'); if (fs.existsSync(f)) return f; }
  } catch { }
  return 'ffmpeg';
}
const FF = findFfmpeg(), piece = i => path.join(work, `piece-${String(i).padStart(2, '0')}.mkv`);
const bt709 = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv'];

if (mode === 'final') {
  const n = FRAMES / PIECE, list = path.join(work, 'list.txt'), wav = path.join(work, 'sound.wav');
  for (let i = 0; i < n; i++) if (!fs.existsSync(piece(i))) { console.log('missing piece', i, '- run film again'); process.exit(1); }
  fs.writeFileSync(list, Array.from({ length: n }, (_, i) => `file '${piece(i).replace(/\\/g, '/')}'`).join('\n'));
  makeSound(wav, FRAMES / FPS);
  const rate = +(arg || 46), log = path.join(work, 'x264');
  const video = ['-map', '0:v', '-c:v', 'libx264', '-preset', 'slow', '-b:v', rate + 'M', '-maxrate', '62M', '-bufsize', '62M', '-profile:v', 'high', '-level', '4.2',
    '-pix_fmt', 'yuv420p', '-g', '60', '-x264-params', 'aq-mode=3:deblock=-1,-1', ...bt709, '-passlogfile', log];
  const go = a => { const r = spawnSync(FF, ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, ...a], { stdio: 'inherit' }); if (r.status) process.exit(r.status); };
  const out = path.join(root, 'The Last Snow.mp4');
  go([...video, '-pass', '1', '-an', '-f', 'null', '-']);
  go(['-i', wav, ...video, '-pass', '2', '-map', '1:a', '-c:a', 'aac', '-b:a', '256k', '-aac_pns', '0', '-aac_is', '0', '-aac_tns', '0', '-movflags', '+faststart', '-t', String(FRAMES / FPS), out]);
  console.log('done', (fs.statSync(out).size / 1e6).toFixed(1), 'MB'); process.exit(0);
}

const raw = ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`];
const encode = (args) => { const p = spawn(FF, ['-y', '-v', 'error', ...raw, ...args], { stdio: ['pipe', 'inherit', 'inherit'] }); return { p, done: new Promise(r => p.on('close', r)) }; };
let seg = null;
const body = req => new Promise(r => { const b = []; req.on('data', d => b.push(d)); req.on('end', () => r(Buffer.concat(b))); });
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.html': 'text/html; charset=utf-8', '.glsl': 'text/plain' };
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  try {
    if (req.method === 'POST') {
      const b = await body(req);
      if (u.pathname === '/still') { const e = encode(['-i', '-', '-vf', 'vflip', '-frames:v', '1', path.join(work, u.searchParams.get('name') + '.png')]); e.p.stdin.end(b); await e.done; }
      else if (!seg.p.stdin.write(b)) await new Promise(r => seg.p.stdin.once('drain', r));
      return res.end('ok');
    }
    const f = path.join(root, u.pathname === '/' ? 'src/index.html' : decodeURIComponent(u.pathname));
    if (!f.startsWith(root) || !fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
    res.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); res.end(fs.readFileSync(f));
  } catch (e) { console.log('server', e.message); res.statusCode = 500; res.end(); }
}).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r));

const wait = ms => new Promise(r => setTimeout(r, ms)), profile = fs.mkdtempSync(path.join(os.tmpdir(), 'snow-'));
const exe = process.env.BROWSER || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
const chrome = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-gpu-watchdog', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
let port; for (let i = 0; i < 200 && !port; i++) { await wait(100); try { port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { } }
const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'), ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0, closing = false; const waiting = new Map();
const cmd = (method, params = {}) => new Promise(r => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const run = async x => { const r = await cmd('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }), d = r.result?.exceptionDetails; if (d) throw Error(d.exception?.description || d.text); return r.result?.result?.value; };
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { waiting.get(m.id)?.(m); waiting.delete(m.id); } else if (m.method === 'Runtime.consoleAPICalled') console.log('page:', m.params.args.map(a => a.value ?? a.description).join(' ')); };
ws.onclose = () => { if (!closing) { console.log('browser closed'); process.exit(3); } };
const quit = async code => { closing = true; cmd('Browser.close'); await wait(800); chrome.kill(); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 300 }); } catch { } process.exit(code); };
await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` });
try {
  for (let i = 0; ; i++) { await wait(200); const s = await run('window.FAILED||window.READY||0').catch(() => 0); if (s === true) break; if (s) throw Error(s); if (i > 600) throw Error('page did not start'); }
  if (mode === 'stills') for (const t of arg.split(',')) { await run(`still(${+t},"${process.env.TAG || 'still'}-${t}",${process.env.OPT || '{}'})`); console.log('still', t); }
  else for (let i = 0; i < FRAMES / PIECE; i++) {
    if (fs.existsSync(piece(i))) continue;
    const tmp = path.join(work, 'part.mkv'), t0 = Date.now();
    seg = encode(['-r', String(FPS), '-i', '-', '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '4', ...bt709, tmp]);
    await run(`frames(${i * PIECE},${PIECE})`); seg.p.stdin.end(); if (await seg.done) throw Error('ffmpeg failed');
    fs.renameSync(tmp, piece(i)); console.log(`piece ${i + 1}/${FRAMES / PIECE}`, ((Date.now() - t0) / PIECE / 1000).toFixed(2), 's/frame');
  }
  await quit(0);
} catch (e) { console.log('FAILED', e.message); await quit(2); }
