// Быстрый просмотр готовых машин видеокартой без игры: node tools/view/view.mjs serve (один раз, в фоне), потом
// node tools/view/view.mjs out.jpg "e30 r8" "вид|вид" [w=640 h=360 cols=4 night=1 tl=1 br=0 rv=0 hd=1 kit=sp5,sl2 col=c8ccd0 lod=0 hide=w only=t mat=brake,lensr off=1 pod=1 bloom=1 wire=1 file=путь.glb]
// вид: угол,расстояние,высота камеры,z,высота цели,обзор,вбок (как в check/carzoom.js) или буква из VW; после вида можно :ключ=значение,ключ=значение
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..'), PORT = +(process.env.VIEWPORT || 8720 + ((+/cars(\d)/.exec(ROOT)?.[1]) || 1));
if (process.argv[2] == 'serve') {
  const jobs = [], wait = []; let page = null; const give = () => { while (jobs.length && page) { const j = jobs.shift(); wait.push(j); page.end(JSON.stringify(j.q)); page = null; } };
  const T = { js: 'text/javascript', mjs: 'text/javascript', html: 'text/html', css: 'text/css', json: 'application/json', glb: 'application/octet-stream', webp: 'image/webp', jpg: 'image/jpeg' };
  http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x');
    if (u.pathname == '/job') { page = r; return give(); }
    if (u.pathname == '/done') { const b = []; q.on('data', d => b.push(d)).on('end', () => { r.end(); const w = wait.shift(); w && w.r.end(Buffer.concat(b)); }); return; }
    if (u.pathname == '/ask') { const b = []; q.on('data', d => b.push(d)).on('end', () => { jobs.push({ q: JSON.parse(Buffer.concat(b)), r }); give(); }); return; }
    const own = path.join(ROOT, 'game', path.basename(u.pathname)), p = /lamps\d\.js$/.test(u.pathname) && u.pathname.startsWith('/abs/') && fs.existsSync(own) ? own : u.pathname == '/' ? path.join(HERE, 'view.html') : u.pathname.startsWith('/abs/') ? decodeURIComponent(u.pathname.slice(5)) : path.join(ROOT, decodeURIComponent(u.pathname));
    fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(p).slice(1)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(d); });
  }).listen(PORT, '127.0.0.1', () => {
    const c = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-sync', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--window-size=1400,900', `--user-data-dir=${path.join(os.tmpdir(), 'flview' + PORT)}`, `http://127.0.0.1:${PORT}/`], { stdio: 'ignore' });
    console.log('порт', PORT, 'chrome', c.pid); const end = () => { c.kill(); process.exit(); }; process.on('SIGINT', end); process.on('SIGTERM', end); c.on('exit', () => process.exit());
  });
} else {
  const [out, ids, vs, ...rest] = process.argv.slice(2), o = Object.fromEntries(rest.map(s => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; }));
  const q = http.request({ host: '127.0.0.1', port: PORT, path: '/ask', method: 'POST' }, r => { const b = []; r.on('data', d => b.push(d)).on('end', () => { const d = Buffer.concat(b); if (d[0] == 0xff) { fs.writeFileSync(out, d); console.log('снимок', d.length >> 10, 'КБ'); } else { console.log(d.toString()); process.exit(1); } }); });
  q.on('error', e => { console.log('просмотр не запущен: node tools/view/view.mjs serve', e.message); process.exit(1); }); q.end(JSON.stringify({ ids: ids.split(' '), vs, ...o }));
}
