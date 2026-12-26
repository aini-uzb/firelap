// Снимает макет приборов (check/hudmock.html) без окна игры: node check/hudmock.mjs папка "имя|1920x1080|s=full&f=fon.jpg&b=.83" ...
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), GAME = path.join(ROOT, 'game'), [dir, ...jobs] = process.argv.slice(2);
const TY = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2' };
const srv = http.createServer((q, a) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1), f = path.join(/^check\//.test(u) ? ROOT : GAME, u); fs.readFile(f, (e, b) => { if (e) return a.writeHead(404).end(); a.writeHead(200, { 'content-type': TY[u.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }).end(b); }); }).listen(0, '127.0.0.1');
await new Promise(q => srv.on('listening', q)); const port = srv.address().port;
const CH = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
const prof = path.join(dir, 'prof'); fs.mkdirSync(prof, { recursive: true });
const p = spawn(CH, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + path.resolve(prof), '--no-first-run', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws = await new Promise((q, no) => { let s = ''; p.stderr.on('data', d => { s += d; const m = /ws:\/\/\S+/.exec(s); if (m) q(m[0]); }); setTimeout(() => no(new Error('браузер не открылся: ' + s)), 20000); });
const c = new WebSocket(ws); await new Promise(q => (c.onopen = q)); let id = 0; const W = new Map(), log = []; c.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { W.get(m.id)?.(m); W.delete(m.id); } else if (m.method == 'Runtime.exceptionThrown') log.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); else if (m.method == 'Runtime.consoleAPICalled' && m.params.type == 'error') log.push(m.params.args.map(a => a.value || a.description).join(' ')); };
const S = (method, params = {}, sessionId) => new Promise(q => { const i = ++id; W.set(i, m => q(m.result || m.error)); c.send(JSON.stringify({ id: i, method, params, sessionId })); });
for (const j of jobs) {
  const [n, sz, q] = j.split('|'), [w, h] = sz.split('x').map(Number), { targetId } = await S('Target.createTarget', { url: 'about:blank' }), { sessionId: s } = await S('Target.attachToTarget', { targetId, flatten: true });
  await S('Runtime.enable', {}, s); await S('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }, s); await S('Page.navigate', { url: `http://127.0.0.1:${port}/check/hudmock.html?${q}` }, s);
  const t = Date.now(); let ok = 0; while (Date.now() - t < 25000) { const r = await S('Runtime.evaluate', { expression: 'window.__done?1:0' }, s); if (r?.result?.value) { ok = 1; break; } await new Promise(q => setTimeout(q, 120)); }
  if (process.env.EV) console.log(JSON.stringify((await S('Runtime.evaluate', { expression: process.env.EV, returnByValue: true, awaitPromise: true }, s)).result?.value, null, 1));
  const r = await S('Page.captureScreenshot', { format: 'jpeg', quality: 90 }, s); if (r?.data) fs.writeFileSync(path.join(dir, n + '.jpg'), Buffer.from(r.data, 'base64')); console.log(n, ok ? 'готово' : 'НЕ ДОЖДАЛСЯ', log.splice(0).slice(0, 3).join(' | ')); await S('Target.closeTarget', { targetId });
}
await S('Browser.close'); srv.close(); setTimeout(() => process.exit(0), 300);
