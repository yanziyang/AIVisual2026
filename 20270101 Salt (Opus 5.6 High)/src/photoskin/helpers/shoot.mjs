#!/usr/bin/env node
// Run window.measureShots() in a page without opening a window, and save the frames.
//   node shoot.mjs http://localhost:5173/ --out shots [--call "measureShots()"] [--chrome path] [--screenshot page.png] [--size 1200x900]
// Needs Node 22+ and an installed Chrome, Edge or Chromium (a Playwright one works: pass it with --chrome). Installs nothing.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(`--${k}`); return i < 0 ? d : args[i + 1]; }, url = args[0];
if (!url || url.startsWith('--')) { console.log('usage: node shoot.mjs <page url> --out <folder> [--call "measureShots()"] [--chrome <path>] [--screenshot <file>] [--size 1200x900]'); process.exit(url === '--help' ? 0 : 2); }
const stop = (m) => { console.error(`STOP: ${m}`); process.exitCode = 2; }, e = process.env;
const chrome = [opt('chrome'), e.CHROME_PATH, ...[e.PROGRAMFILES, e['PROGRAMFILES(X86)'], e.LOCALAPPDATA].flatMap((d) => [`${d}/Google/Chrome/Application/chrome.exe`, `${d}/Microsoft/Edge/Application/msedge.exe`]), '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => p && existsSync(p));
const [W, H] = opt('size', '1200x900').split('x').map(Number), out = opt('out'), shot = opt('screenshot');
if (!chrome) { stop('no Chrome, Edge or Chromium found; pass --chrome <path>, or call download(await capture(...)) in the page'); process.exit(); }
const home = mkdtempSync(join(tmpdir(), 'shoot-')), child = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${home}`, '--no-first-run', '--enable-unsafe-webgpu', `--window-size=${W},${H}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
try {
  const port = await new Promise((ok, no) => { let s = ''; const t = setTimeout(() => no(new Error('the browser did not start')), 60000); child.stderr.on('data', (d) => { s += d; const m = s.match(/ws:\/\/127\.0\.0\.1:(\d+)/); if (m) { clearTimeout(t); ok(m[1]); } }); });
  let page; for (let i = 0; i < 50 && !page; i++) { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); if (!page) await new Promise((r) => setTimeout(r, 100)); }
  const ws = new WebSocket(page.webSocketDebuggerUrl), wait = {}; let id = 0; await new Promise((r) => (ws.onopen = r));
  const send = (method, params = {}) => new Promise((r) => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  let loaded; const ready = new Promise((r) => (loaded = r));
  ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) wait[m.id](m.result ?? m.error); else if (m.method === 'Page.loadEventFired') loaded(); else if (m.method === 'Runtime.exceptionThrown') console.error('page error:', m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); else if (m.method === 'Runtime.consoleAPICalled') console.log('page:', ...m.params.args.map((a) => a.value ?? a.description)); };
  const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result?.value; };
  await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url }); await Promise.race([ready, new Promise((r) => setTimeout(r, 60000))]);
  if (out) {
    const call = opt('call', 'measureShots()'), name = call.match(/^[\w$]+/)?.[0];
    if (!(await run(`new Promise(async (r) => { for (let i = 0; i < 150 && typeof ${name} === 'undefined'; i++) await new Promise((q) => setTimeout(q, 100)); r(typeof ${name} !== 'undefined'); })`))) throw new Error(`the page has no ${name}(); add: window.measureShots = () => capture(THREE, object)`);
    const names = await run(`(async () => { window.__s = (await ${call}).files; return Object.keys(__s); })()`); mkdirSync(out, { recursive: true });
    for (const n of names) writeFileSync(join(out, n.replace(/[^\w.-]/g, '_')), Buffer.from(await run(`new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(new Blob([__s[${JSON.stringify(n)}]])); })`), 'base64'));
    console.log(`wrote ${names.length} files to ${out}`);
  }
  if (shot) { await new Promise((r) => setTimeout(r, +opt('wait', 2500))); writeFileSync(shot, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); console.log('wrote', shot); }
  send('Browser.close');
} catch (err) { stop(err.message); } finally { child.kill(); await new Promise((r) => setTimeout(r, 400)); try { rmSync(home, { recursive: true, force: true, maxRetries: 5 }); } catch {} process.exit(); }
