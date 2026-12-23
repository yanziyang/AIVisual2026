// Opens the built page from disk (file://) in an installed Chrome or Edge and saves screenshots or runs a script.
//   node tools/shot.mjs OUTDIR "page?query" WIDTHxHEIGHT  name=javascript  name=javascript ...
// Each step evaluates its JavaScript, prints the result, then saves OUTDIR/name.jpg (names starting with _ are not saved).
// name=@drag x0,y0,x1,y1 drags with the mouse. HEADED=1 uses a visible window, BROWSER=path picks another browser.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const [out, query, size, ...steps] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
fs.mkdirSync(out, { recursive: true });
const exe = process.env.BROWSER || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'slack-water-test-'));
const headed = process.env.HEADED === '1';
const proc = spawn(exe, [...(headed ? ['--start-maximized'] : ['--headless=new', `--window-size=${w},${h}`]), '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-device-scale-factor=1', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: 'ignore' });
const tidy = () => { try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch {} };
process.on('exit', () => { proc.kill(); tidy(); });
setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, +(process.env.LIMIT || 90000));
const wait = ms => new Promise(r => setTimeout(r, ms));
let port; for (let i = 0; i < 100 && !port; i++) { await wait(60); try { port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(), net = [];
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id) { pend.get(m.id)(m); pend.delete(m.id); }
  else if (m.method === 'Runtime.exceptionThrown') console.log('EXCEPTION', m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  else if (m.method === 'Runtime.consoleAPICalled') console.log('CONSOLE', m.params.type, m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 1800));
  else if (m.method === 'Log.entryAdded') console.log('LOG', m.params.entry.level, m.params.entry.text);
  else if (m.method === 'Network.requestWillBeSent') net.push(m.params.request.url.slice(0, 90));
};
const cmd = (method, params = {}) => new Promise(r => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
for (const d of ['Runtime', 'Log', 'Network', 'Page']) await cmd(d + '.enable');
if (!headed) await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
await cmd('Page.navigate', { url: pathToFileURL(path.join(root, 'slack-water.html')).href + query });
for (let i = 0; i < 400; i++) { await wait(60); if ((await cmd('Runtime.evaluate', { expression: 'document.readyState==="complete"&&!!window.SW' })).result.result.value) break; }
for (const s0 of steps) { const s = s0.replace(/@file\(([^)]+)\)/g, (_, f) => fs.readFileSync(f, "utf8"));
  const i = s.indexOf('='), name = s.slice(0, i), drag = s.slice(i + 1).match(/^@drag (\d+),(\d+),(\d+),(\d+)$/);
  if (drag) {   // a real mouse drag, ending with the button still held for the screenshot
    const [x0, y0, x1, y1] = drag.slice(1).map(Number), ev = (type, x, y, buttons) => cmd('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
    await ev('mousePressed', x0, y0, 1); for (let k = 1; k <= 12; k++) { await ev('mouseMoved', x0 + (x1 - x0) * k / 12, y0 + (y1 - y0) * k / 12, 1); await wait(25); } await wait(350);
    const p = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 90 }); fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(p.result.data, 'base64')); await ev('mouseReleased', x1, y1, 0); console.log(name, 'dragged'); continue;
  }
  const r = await cmd('Runtime.evaluate', { expression: s.slice(i + 1), awaitPromise: true, returnByValue: true });
  const v = r.result.exceptionDetails ? 'ERROR ' + r.result.exceptionDetails.exception?.description : JSON.stringify(r.result.result.value);
  console.log(name, v ?? '');
  if (name[0] !== '_') { const p = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 90 }); fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(p.result.data, 'base64')); }
}
console.log('requests:', net.join(' '));
await cmd('Browser.close').catch(() => {}); await wait(1200);
process.exit(0);
