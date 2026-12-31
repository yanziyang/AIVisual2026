// Offline render driver. Serves src/ to a headless Chrome, receives finished frames and pipes them to ffmpeg.
//   node src/render.mjs shots WORKDIR a1:2.5,b3:1 [samples]   still frames (shot : seconds) as JPEG
//   node src/render.mjs film  WORKDIR [ids]                               every shot in pieces of 24 frames; run again to resume
//   node src/render.mjs events WORKDIR                                    what the sound needs to know, as WORKDIR/events.json
//   node src/render.mjs eval  WORKDIR "script"                             runs a script in the page
// The guide is assembled with src/guide.py from the finished film.
//   node src/render.mjs final WORKDIR [MB]                               joins the pieces with WORKDIR/sound.wav into the MP4
// S=.5 works at half size, N=64 pictures are averaged into a frame. WORKDIR holds disposable files. Use the ignored work/ folder. FFMPEG=path if ffmpeg is not on PATH.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const src = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(src), [mode, dir, ...rest] = process.argv.slice(2), work = dir && path.resolve(dir);
if (!mode || !work) { console.log('usage: node src/render.mjs shots|film|events|eval|final WORKDIR ...'); process.exit(1); }
const RSZ = +(process.env.S || 1), W = Math.round(1920 * RSZ), H = Math.round(1080 * RSZ), N = +(process.env.N || 64), FPS = 24, STEP = 24, out = path.join(root, 'Break North - F-15 Eagle.mp4'); fs.mkdirSync(path.join(work, 'parts'), { recursive: true });
const findFf = () => { if (process.env.FFMPEG) return process.env.FFMPEG; const base = path.join(process.env.LOCALAPPDATA || '', 'Microsoft/WinGet/Packages'); try { for (const d of fs.readdirSync(base)) if (d.startsWith('Gyan.FFmpeg')) for (const e of fs.readdirSync(path.join(base, d))) { const f = path.join(base, d, e, 'bin/ffmpeg.exe'); if (fs.existsSync(f)) return f; } } catch { } return 'ffmpeg'; }, FF = findFf();
const part = (id, k) => path.join(work, 'parts', `${id}-${String(k).padStart(3, '0')}.mkv`);
if (mode === 'final') {
  const L = JSON.parse(fs.readFileSync(path.join(work, 'shots.json'), 'utf8')), list = []; let n = 0; for (const [id, f] of L) { for (let k = 0; k < f; k += STEP) { if (!fs.existsSync(part(id, k))) { console.log('missing', id, k); process.exit(1); } list.push(`file '${part(id, k).replace(/\\/g, '/')}'`); } n += f; } const lf = path.join(work, 'list.txt'); fs.writeFileSync(lf, list.join('\n'));
  // two passes: the first measures how hard each second is, the second spends the bits accordingly and lands on the wanted size (default 184 MB)
  const pendingMaster = path.join(work, 'master.pending.mp4');
  const MB = Number(rest[0]) || 184, rate = Math.round(MB * 8e6 / (n / FPS) * .994 - 256e3), log = path.join(work, 'two-pass'), V = ['-c:v', 'libx264', '-preset', process.env.PRESET || 'medium', '-b:v', String(rate), '-maxrate', '36M', '-bufsize', '48M', '-profile:v', 'high', '-level', '4.2', '-pix_fmt', 'yuv420p', '-g', '48', '-x264-params', 'aq-mode=3:deblock=-1,-1', '-passlogfile', log], inp = ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', lf]; let r;
  for (const a of [[...inp, '-an', ...V, '-pass', '1', '-f', 'null', '-'], [...inp, '-i', path.join(work, 'sound.wav'), '-map', '0:v', '-map', '1:a', ...V, '-pass', '2', '-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '256k', '-metadata','title=Break North | McDonnell Douglas F-15 Eagle','-movflags', '+faststart+write_colr', '-t', String(n / FPS), pendingMaster]]) { r = spawnSync(FF, a, { stdio: 'inherit' }); if (r.status !== 0 || r.error) break; }
  if (r.status !== 0 || r.error) {
    console.error('Master encode failed',r.error || r.signal || r.status);
    process.exit(r.status || 2);
  }
  fs.renameSync(pendingMaster,out);
  console.log('done',(n / FPS).toFixed(2),'s',(fs.statSync(out).size / 1e6).toFixed(1),'MB');
  process.exit(0);
}
if (mode === 'film' && !process.env.CHILD) { const count = () => fs.readdirSync(path.join(work, 'parts')).filter(f => !f.startsWith('tmp')).length; for (let i = 0, stuck = 0; i < 25 && stuck < 3; i++) { const n = count(), r = spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, CHILD: '1' } }); if (!r.status) process.exit(0); stuck = count() > n ? 0 : stuck + 1; console.log('starting again', i + 1); await new Promise(r => setTimeout(r, 4000)); } process.exit(2); }
const exe = process.env.BROWSER || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
const raw = (w, h) => ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`], vf = 'vflip,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p';
let seg = null; const openSeg = f => { const tmp = path.join(path.dirname(f),'tmp-'+path.basename(f)), p = spawn(FF, ['-y', '-v', 'error', ...raw(W, H), '-r', String(FPS), '-i', '-', '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '7', '-threads', '3', tmp], { stdio: ['pipe', 'inherit', 'inherit'] }); return { p, tmp, done: new Promise(r => p.on('close', r)) }; };
const body = req => new Promise(r => { const b = []; req.on('data', d => b.push(d)); req.on('end', () => r(Buffer.concat(b))); }); let pending = 0, t0 = Date.now();
export const page = () => fs.readdirSync(src).filter(f => /^\d+-.*\.js$/.test(f)).sort().map(f => fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
const server = http.createServer(async (req, res) => { const u = new URL(req.url, 'http://x'); try {
  if (req.method === 'POST') { const b = await body(req);
    if (u.pathname.startsWith('/cache/')) { const d = path.join(work, 'cache'); fs.mkdirSync(d, { recursive: true }); for (const f of fs.readdirSync(d)) if (f.startsWith(path.basename(u.pathname).split('-')[0] + '-')) fs.rmSync(path.join(d, f)); fs.writeFileSync(path.join(d, path.basename(u.pathname)), b); }
    else if (u.pathname === '/shot') { pending++; const p = spawn(FF, ['-y', '-v', 'error', ...raw(u.searchParams.get('w') || W, u.searchParams.get('h') || H), '-i', '-', '-vf', 'vflip', '-q:v', '2', '-frames:v', '1', path.join(work, path.basename((process.env.TAG || '') + u.searchParams.get('name')) + '.jpg')], { stdio: ['pipe', 'inherit', 'inherit'] }); p.on('close', () => pending--); p.stdin.end(b); }
    else if (u.pathname === '/frame') { if (!seg.p.stdin.write(b)) await new Promise(r => seg.p.stdin.once('drain', r)); } res.end('ok'); return; }
  if (u.pathname.startsWith('/cache/')) { const f = path.join(work, 'cache', path.basename(u.pathname)); if (!fs.existsSync(f)) { res.statusCode = 404; res.end(); return; } fs.createReadStream(f).pipe(res); return; }
  if (u.pathname === '/') { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(`<!doctype html><meta charset=utf-8><body style="margin:0;background:#000"><canvas id=c></canvas><script>const FPS=${FPS};${page()}</script>`); return; } res.statusCode = 404; res.end(); } catch (e) { console.log('server', e.message); res.statusCode = 500; res.end(e.message); } }).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r)); const port = server.address().port, wait = ms => new Promise(r => setTimeout(r, ms));
const profile = path.join(work, 'browser'); fs.rmSync(path.join(profile, 'DevToolsActivePort'), { force: true });      // kept between runs, because it holds the compiled shaders
const chrome = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--disable-background-networking','--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-gpu-watchdog', '--disable-extensions', '--use-angle=' + (process.env.ANGLE || 'vulkan'), '--js-flags=--max-old-space-size=1400', 'about:blank'], { stdio: 'ignore' });
let dp; for (let i = 0; i < 200 && !dp; i++) { await wait(60); try { dp = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { } }
const tab = (await (await fetch(`http://127.0.0.1:${dp}/json`)).json()).find(t => t.type === 'page'), ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let id = 0; const pend = new Map();
const cmd = (method, params = {}) => new Promise(r => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); }), ev = async x => { const r = await cmd('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); return r.result?.result?.value; };
let closing = false; const quit = async c => { closing = true; try { cmd('Browser.close'); } catch { } for (let i = 0; i < 80 && chrome.exitCode === null; i++) await wait(50); chrome.kill(); while (pending) await wait(50); process.exit(c); };
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { pend.get(m.id)?.(m); pend.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') console.log('EXCEPTION', (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text) + ' line ' + m.params.exceptionDetails.lineNumber); else if (m.method === 'Runtime.consoleAPICalled') console.log('·', m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 3000)); }; ws.onclose = () => { if (closing) return; console.log('browser closed'); process.exit(3); };
await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Page.navigate', { url: `http://127.0.0.1:${port}/?s=${process.env.S || 1}` });
try {
  for (let i = 0; i < 1800; i++) { await wait(100); const s = await ev('window.FAILED||window.READY||0').catch(() => 0); if (s === true) break; if (s) throw Error(s); if (i === 60 && await ev('typeof window.ready') === 'undefined') throw Error('page script did not start'); }
  console.log('ready', ((Date.now() - t0) / 1000).toFixed(1), 's');
  if (mode === 'shots') for (const s of rest[0].split(',')) { const [i, t] = s.split(':'); console.log(await ev(`shot("${i}",${+t},${+(rest[1] || 8)})`)); }
  else if (mode === 'events') fs.writeFileSync(path.join(work, 'events.json'), JSON.stringify(await ev('events()')));
  else if (mode === 'eval') console.log(JSON.stringify(await ev(`(async()=>{${rest[0]}})()`), null, 1));

  else if (mode === 'film') { fs.writeFileSync(path.join(work,'events.json'),JSON.stringify(await ev('events()'))); const L = await ev('list()'), only = rest[0] && rest[0].split(','); fs.writeFileSync(path.join(work, 'shots.json'), JSON.stringify(L)); for (const [i, n] of L) { if (only && !only.includes(i)) continue; for (let k = 0; k < n; k += STEP) { const f = part(i, k), e = Math.min(n, k + STEP); if (fs.existsSync(f)) continue; t0 = Date.now(); seg = openSeg(f); await ev(`renderShot("${i}",${k},${e},${N})`); seg.p.stdin.end(); if (await seg.done) throw Error('ffmpeg'); fs.renameSync(seg.tmp, f); console.log(`${i} ${k}-${e - 1}  ${((Date.now() - t0) / 1000 / (e - k)).toFixed(2)} s/frame  ${new Date().toTimeString().slice(0, 8)}`); } } console.log('film done'); }
  await quit(0);
} catch (e) { console.log('FAILED', e.message); await quit(2); }
