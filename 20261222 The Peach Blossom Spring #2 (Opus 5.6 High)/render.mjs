// Offline renderer driver. Serves src/ to a headless Chrome, receives finished frames and pipes them to ffmpeg.
//   node render.mjs shots WORKDIR 10,45,120 [samples]      still frames as JPEG
//   node render.mjs film  WORKDIR [samples]                whole film in 5-second pieces; run again to resume
//   node render.mjs audio WORKDIR                          soundtrack as WORKDIR/sound.wav
//   node render.mjs encode WORKDIR best|small [crf]        compresses finished pieces; may run while the film renders
//   node render.mjs final WORKDIR best|small [crf]         compresses what is left, joins pieces and sound into the MP4 here
// WORKDIR is for intermediates and should be outside the repository. FFMPEG=path if ffmpeg is not on PATH.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), [mode, work, ...rest] = process.argv.slice(2);
if (!mode || !work) { console.log('usage: node render.mjs shots|film|audio|encode|final WORKDIR ...'); process.exit(1); }
const W = 1920, H = 1080, FPS = 24, SEG = 120, out = path.join(root, '桃花源记.mp4'); fs.mkdirSync(work, { recursive: true });
const findFf = () => { if (process.env.FFMPEG) return process.env.FFMPEG; const base = path.join(process.env.LOCALAPPDATA || '', 'Microsoft/WinGet/Packages'); try { for (const d of fs.readdirSync(base)) if (d.startsWith('Gyan.FFmpeg')) for (const e of fs.readdirSync(path.join(base, d))) { const f = path.join(base, d, e, 'bin/ffmpeg.exe'); if (fs.existsSync(f)) return f; } } catch { } return 'ffmpeg'; }, FF = findFf();
const END = +fs.readFileSync(path.join(root, 'src/07-film.js'), 'utf8').match(/RUN = (\d+)/)[1], TOTAL = END * FPS;
// Pieces are compressed one by one (so this can run while the film is still rendering), then joined without re-encoding.
const KIND = { best: { crf: '22', vf: 'hqdn3d=1.5:1:3:3', x: 'aq-mode=3:aq-strength=0.9:deblock=-1,-1', a: '224k' }, small: { crf: '31', vf: 'hqdn3d=3:2:7:7', x: 'aq-mode=3:aq-strength=0.8:deblock=0,0', a: '160k' } };
if (mode === 'encode' || mode === 'final') {
  const kind = rest[0] || 'best', K = KIND[kind], crf = rest[1] || K.crf, skip = (process.env.SKIP || '').split(',').filter(Boolean).map(Number), n = Math.ceil(TOTAL / SEG), name = i => String(i).padStart(3, '0'), dir = path.join(work, `${kind}-${crf}`); fs.mkdirSync(dir, { recursive: true }); os.setPriority(0, 10);
  for (let i = 0; i < n; i++) { const src = path.join(work, `seg-${name(i)}.mkv`), dst = path.join(dir, `${name(i)}.mkv`); if (skip.includes(i) || fs.existsSync(dst)) continue; while (!fs.existsSync(src)) { if (mode === 'final') { console.log('missing piece', i, '- run film again'); process.exit(1); } await new Promise(r => setTimeout(r, 2000)); } const tmp = path.join(dir, 'part.mkv'), r = spawnSync(FF, ['-y', '-v', 'error', '-i', src, '-vf', K.vf, '-c:v', 'libx264', '-preset', 'slow', '-crf', crf, '-profile:v', 'high', '-level', '4.1', '-pix_fmt', 'yuv420p', '-g', '48', '-x264-params', `${K.x}:open-gop=0`, '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', tmp], { stdio: 'inherit' }); if (r.status) process.exit(r.status); fs.renameSync(tmp, dst); console.log(kind, i, (fs.statSync(dst).size / 1048576).toFixed(2), 'MB'); }
  if (mode === 'encode') process.exit(0);
  const lf = path.join(dir, 'list.txt'); fs.writeFileSync(lf, Array.from({ length: n }, (_, i) => `file '${path.join(dir, name(i) + '.mkv').replace(/\\/g, '/')}'`).join('\n')); const r = spawnSync(FF, ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', lf, '-i', path.join(work, 'sound.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', K.a, '-movflags', '+faststart', kind === 'best' ? out : out.replace('.mp4', ' (small).mp4')], { stdio: 'inherit' }); process.exit(r.status);
}
const exe = process.env.BROWSER || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
const vf = 'vflip,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p';
let seg = null; // current ffmpeg piece
function openSeg(i) { const tmp = path.join(work, `part-${String(i).padStart(3, '0')}.mkv`), p = spawn(FF, ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '8', '-threads', '4', tmp], { stdio: ['pipe', 'inherit', 'inherit'] }); return { i, p, tmp, done: new Promise(r => p.on('close', r)) }; }
const body = req => new Promise(r => { const b = []; req.on('data', d => b.push(d)); req.on('end', () => r(Buffer.concat(b))); });
let pending = 0; const t0 = Date.now(); let count = 0;
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  try {
    if (req.method === 'POST') {
      const b = await body(req);
      if (u.pathname === '/shot') { pending++; const p = spawn(FF, ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', '-', '-vf', 'vflip', '-q:v', '2', '-frames:v', '1', path.join(work, u.searchParams.get('name') + '.jpg')], { stdio: ['pipe', 'inherit', 'inherit'] }); p.on('close', () => pending--); p.stdin.end(b); }
      else if (u.pathname === '/frame') { const i = +u.searchParams.get('i'), s = Math.floor(i / SEG); if (!seg) seg = openSeg(s); if (seg.i !== s) throw Error('piece order'); if (!seg.p.stdin.write(b)) await new Promise(r => seg.p.stdin.once('drain', r)); count++; if (i % 24 === 0) console.log(`frame ${i}/${TOTAL}  ${((Date.now() - t0) / count / 1000).toFixed(3)} s/frame`); if ((i + 1) % SEG === 0 || i + 1 === TOTAL) { seg.p.stdin.end(); const c = await seg.done; if (c) throw Error('ffmpeg ' + c); fs.renameSync(seg.tmp, path.join(work, `seg-${String(s).padStart(3, '0')}.mkv`)); seg = null; } }
      else if (u.pathname === '/sound') { fs.writeFileSync(path.join(work, 'sound.wav'), b); }
      res.end('ok'); return;
    }
    if (u.pathname === '/') { const files = fs.readdirSync(path.join(root, 'src')).filter(f => f.endsWith('.js') && (mode === 'audio' ? /^(01|05|07|10)/.test(f) : !/^10/.test(f))).sort(); res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(`<!doctype html><meta charset=utf-8><body style="margin:0;background:#000"><canvas id=c></canvas><script>${files.map(f => fs.readFileSync(path.join(root, 'src', f), 'utf8')).join('\n')}</script>`); return; }
    res.statusCode = 404; res.end();
  } catch (e) { console.log('server', e.message); res.statusCode = 500; res.end(e.message); }
}).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r)); const port = server.address().port;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pbs2-')), chrome = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-gpu-watchdog', '--autoplay-policy=no-user-gesture-required', '--js-flags=--max-old-space-size=3000', 'about:blank'], { stdio: 'ignore' });
const wait = ms => new Promise(r => setTimeout(r, ms)); let dp; for (let i = 0; i < 200 && !dp; i++) { await wait(60); try { dp = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { } }
const quit = async c => { try { cmd('Browser.close'); } catch { } await wait(500); chrome.kill(); while (pending) await wait(50); await wait(200); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 300 }); } catch { } process.exit(c); };
process.on('SIGINT', () => quit(1));
const tab = (await (await fetch(`http://127.0.0.1:${dp}/json`)).json()).find(t => t.type === 'page'), ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let id = 0; const pend = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { pend.get(m.id)?.(m); pend.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') console.log('EXCEPTION', m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); else if (m.method === 'Runtime.consoleAPICalled') console.log('·', m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 3000)); };
ws.onclose = () => { console.log('browser closed'); if (mode === 'film') process.exit(3); };
const cmd = (method, params = {}) => new Promise(r => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); }), ev = async x => { const r = await cmd('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); return r.result?.result?.value; };
await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Page.navigate', { url: `http://127.0.0.1:${port}/` });
try {
  for (let i = 0; i < 1500; i++) { await wait(100); const s = await ev('window.FAILED||window.READY||0').catch(() => 0); if (s === true) break; if (s) throw Error(s); }
  if (mode === 'shots') { const N = +(rest[1] || 10); for (const s of rest[0].split(',')) console.log(JSON.stringify(await ev(`shot(${+s},"${process.env.TAG || 's'}${String(s).padStart(5, '0')}",${N},${process.env.OPT || '{}'})`))); if (process.env.EVAL) console.log(JSON.stringify(await ev(process.env.EVAL))); }
  else if (mode === 'film') { const N = +(rest[0] || 8); for (let s = 0; s * SEG < TOTAL; s++) { if (fs.existsSync(path.join(work, `seg-${String(s).padStart(3, '0')}.mkv`))) continue; await ev(`renderRange(${s * SEG},${Math.min(TOTAL, (s + 1) * SEG)},${N})`); } console.log('film done'); }
  else if (mode === 'audio') console.log(await ev('renderSound()'));
  await quit(0);
} catch (e) { console.log('FAILED', e.message); await quit(2); }
