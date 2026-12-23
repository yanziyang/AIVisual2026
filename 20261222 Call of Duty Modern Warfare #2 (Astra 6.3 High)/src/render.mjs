// Offline renderer driver. Serves src/ to a headless Chrome, receives finished frames and pipes them to ffmpeg.
//   node src/render.mjs shots WORKDIR 02:2.5,07:4 [samples]   still frames as JPEG (shot id : seconds into the shot)
//   node src/render.mjs film  WORKDIR [base samples] [ids]         action shots add 16 samples, writes WORKDIR/shot-ID.mkv; run again to resume
//   node src/render.mjs final WORKDIR              joins the shots with WORKDIR/sound.wav into the MP4 in this folder
// Use work for ignored intermediates. Mode plates renders guide comparisons. FFMPEG=path if ffmpeg is not on PATH.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createHash } from 'node:crypto';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
process.chdir(root);
const [mode, work, ...rest] = process.argv.slice(2);
if (!mode || !work) { console.log('usage: node src/render.mjs shots|film|plates|final WORKDIR ...'); process.exit(1); }
const W = 1920, H = 1080, FPS = 24; fs.mkdirSync(work, { recursive: true });
const findFf = () => { if (process.env.FFMPEG) return process.env.FFMPEG; const base = path.join(process.env.LOCALAPPDATA || '', 'Microsoft/WinGet/Packages'); try { for (const d of fs.readdirSync(base)) if (d.startsWith('Gyan.FFmpeg')) for (const e of fs.readdirSync(path.join(base, d))) { const f = path.join(base, d, e, 'bin/ffmpeg.exe'); if (fs.existsSync(f)) return f; } } catch { } return 'ffmpeg'; }, FF = findFf();
if(mode==='final'){
  const job=spawnSync(process.execPath,[path.join(root,'src','assemble.mjs'),work,'all'],{cwd:root,stdio:'inherit'});process.exit(job.status??1);
}
const exe = process.env.BROWSER || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
const raw = ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`], vf = 'vflip,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p';
const cacheFile = k => { const f = k.startsWith('tex') ? '04-textures.js' : '06-people.js', h = createHash('md5').update(fs.readFileSync(path.join(root, 'src', f))).digest('hex').slice(0, 10), d = path.join(work, 'cache'); fs.mkdirSync(d, { recursive: true }); return path.join(d, `${k.replace(/[^\w-]/g, '')}-${h}.bin`); };
let seg = null; const openSeg = id => { const tmp = path.join(work, `part-${id}.mkv`), p = spawn(FF, ['-y', '-v', 'error', ...raw, '-r', String(FPS), '-i', '-', '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '9', '-threads', '3', tmp], { stdio: ['pipe', 'inherit', 'inherit'] }); return { id, p, tmp, done: new Promise(r => p.on('close', r)) }; };
const body = req => new Promise(r => { const b = []; req.on('data', d => b.push(d)); req.on('end', () => r(Buffer.concat(b))); }); let pending = 0, count = 0, t0 = Date.now();
const server = http.createServer(async (req, res) => { const u = new URL(req.url, 'http://x'); try {
  if (req.method === 'POST') { const b = await body(req);
    if (u.pathname === '/cache') fs.writeFileSync(cacheFile(u.searchParams.get('k')), b);
    else if (u.pathname === '/shot') { pending++; const p = spawn(FF, ['-y', '-v', 'error', ...raw, '-i', '-', '-vf', 'vflip', '-q:v', '2', '-frames:v', '1', path.join(work, (process.env.TAG || '') + u.searchParams.get('name') + '.jpg')], { stdio: ['pipe', 'inherit', 'inherit'] }); p.on('close', () => pending--); p.stdin.end(b); }
    else if (u.pathname === '/frame') { if (!seg) seg = openSeg(u.searchParams.get('id')); if (!seg.p.stdin.write(b)) await new Promise(r => seg.p.stdin.once('drain', r)); count++; if(count%12===0)fs.writeFileSync(path.join(work,'frame.json'),JSON.stringify({id:seg.id,frame:+u.searchParams.get('i'),time:Date.now()})); } res.end('ok'); return; }
  if (u.pathname === '/cache') { const f = cacheFile(u.searchParams.get('k')); if (fs.existsSync(f)) { res.end(fs.readFileSync(f)); return; } }
  if(['/facade.webp','/shops.webp'].includes(u.pathname)){res.setHeader('Content-Type','image/webp');res.end(fs.readFileSync(path.join(root,'src',u.pathname.slice(1))));return;}
  if (u.pathname === '/') { const fl = fs.readdirSync(path.join(root, 'src')).filter(f => /^\d+-.*\.js$/.test(f)).sort(); res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(`<!doctype html><meta charset=utf-8><body style="margin:0;background:#000"><canvas id=c></canvas><script>const FPS=${FPS};${fl.map(f => fs.readFileSync(path.join(root, 'src', f), 'utf8')).join('\n')}</script>`); return; } res.statusCode = 404; res.end(); } catch (e) { console.log('server', e.message); res.statusCode = 500; res.end(e.message); } }).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r)); const port = server.address().port, wait = ms => new Promise(r => setTimeout(r, ms));
const profile = fs.mkdtempSync(path.resolve(work,'gw-')), chrome = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-gpu-watchdog', '--disable-extensions', '--js-flags=--max-old-space-size=2000', 'about:blank'], { stdio: 'ignore' });
let dp; for (let i = 0; i < 200 && !dp; i++) { await wait(60); try { dp = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { } }
const tab = (await (await fetch(`http://127.0.0.1:${dp}/json`)).json()).find(t => t.type === 'page'), ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let id = 0; const pend = new Map();
const cmd = (method, params = {}) => new Promise(r => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); }), ev = async x => { const r = await cmd('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); return r.result?.result?.value; };
let closing = false; const quit = async c => { closing = true; try { cmd('Browser.close'); } catch { } await wait(600); chrome.kill(); while (pending) await wait(50); await wait(200); try { if(path.dirname(profile)===path.resolve(work)&&path.basename(profile).startsWith('gw-')) fs.rmSync(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 300 }); } catch { } process.exit(c); };
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { pend.get(m.id)?.(m); pend.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') console.log('EXCEPTION', (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text) + ' line ' + m.params.exceptionDetails.lineNumber); else if (m.method === 'Runtime.consoleAPICalled') console.log('·', m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 3000)); }; ws.onclose = () => { if (closing) return; console.log('browser closed'); process.exit(3); };
await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Page.navigate', { url: `http://127.0.0.1:${port}/` });
try {
  for (let i = 0; i < 1800; i++) { await wait(100); const s = await ev('window.FAILED||window.READY||0').catch(() => 0); if (s === true) break; if (s) throw Error(s); if (i === 50 && await ev('typeof window.ready') === 'undefined') throw Error('page script did not start'); }
  if (mode === 'plates') {
    for (const [id,t,n,option] of [['02',2.25,48,{normals:true,noFX:true}],['06',.875,64,{asphalt:true}],['16',1.5,64,{single:true}],['21',29/24,64,{noFX:true}]]) {
      for (const b of [false,true]){
        process.env.TAG = b?'after-':'before-';
        console.log(await ev(`shot("${id}",${t},${b?n:option.single?1:24},${JSON.stringify(b?{}:option)})`));
      }
    }
  }
  else if (mode === 'shots') { const N = +(rest[1] || 8); let L = rest[0]; if (L === 'all') L = (await ev('list()')).map(([i, f]) => `${i}:${(f / FPS * .5).toFixed(1)}`).join(','); for (const s of L.split(',')) { const [i, u] = s.split(':'); console.log(await ev(`shot("${i}",${+u},${N},${process.env.OPT || '{}'})`)); } }
  else { const L = await ev('list()'), N = +(rest[0] || 8), only = rest[1] && rest[1].split(','); fs.writeFileSync(path.join(work, 'shots.json'), JSON.stringify(L)); const tot = L.reduce((a, b) => a + b[1], 0); console.log('film', tot, 'frames', (tot / FPS).toFixed(1), 's'); for (const [i, n] of L) { const f = path.join(work, `shot-${i}.mkv`); if (fs.existsSync(f) || (only && !only.includes(i))) continue; seg = null; t0 = Date.now();
    const samples = N + (['06','07','08','10','12','13','14','16','18','19','20','21'].includes(i)?16:0);
    fs.appendFileSync(path.join(work,'progress.log'),JSON.stringify({id:i,event:'start',samples,time:t0})+'\n');
    await ev(`renderShot("${i}",0,${n},${samples})`); seg.p.stdin.end(); const c = await seg.done; if (c) throw Error('ffmpeg ' + c); fs.renameSync(seg.tmp, f);
    fs.appendFileSync(path.join(work,'progress.log'),JSON.stringify({id:i,event:'done',samples,frames:n,time:Date.now(),ms:Date.now()-t0})+'\n'); console.log(`shot ${i} ${n} frames ${((Date.now() - t0) / n / 1000).toFixed(2)} s/frame  ${new Date().toTimeString().slice(0, 8)}`); } console.log('film done'); }
  await quit(0);
} catch (e) { console.log('FAILED', e.message); await quit(2); }

