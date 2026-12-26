// Окно игры для Windows. Файлы берутся прямо из папки game, сборка не нужна: поправил файл → F5 в игре.
// Ключи: --check            прогнать check/check.js и выйти (0 = всё хорошо)
//        --js=файл.js       вместо check.js выполнить свой скрипт на странице
//        --shot=файл.png    куда сохранить снимок (по умолчанию check/screen.png)
//        --second           второе окно с отдельным сохранением: проверить комнату на одном компьютере
//        --window           не на весь экран
//        --out=имя          своё имя результата (check/имя.txt), журнала и сохранения: так несколько проверок идут одновременно
//        --size=1920x1080   размер окна проверки
//        --lazy             грузиться как у игрока (меню раньше остального), а не дожидаться всего
//        --bootprof=имя     чем занят процессор во время загрузки, check/имя.prof.txt
//        --slow=3           проверка на слабом процессоре: страница считает во столько раз медленнее, в __long копятся остановки длиннее 50 мс [когда, сколько]
//        --peer=9123        проверка комнаты через свой сервер связи на этом компьютере (check/peerserver.mjs), без интернета
//        --front            показать окно проверки на экране (нужно для замера скорости); без ключа части проверки идут за краем экрана
// В своём скрипте: await snap('check/shots/a.png') сохраняет снимок окна прямо по ходу
const { app, BrowserWindow, protocol, net, shell, screen } = require('electron');
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url'), { Readable } = require('stream');

const ROOT = path.resolve(__dirname, '..'), GAME = path.join(ROOT, 'game'), CHECK = path.join(ROOT, 'check');
const has = k => process.argv.includes('--' + k);
const val = k => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const isCheck = has('check') || !!val('js'), OUT = (val('out') || '').replace(/[^\w-]/g, '');
let set = {};
try { set = JSON.parse(fs.readFileSync(path.join(__dirname, 'settings.json'), 'utf8')); } catch {}
if (isCheck && +val('peer')) set.peer = { host: '127.0.0.1', port: +val('peer'), path: '/', secure: false, config: { iceServers: [] } };

// сохранение игрока лежит отдельно от игры; проверка его не трогает
app.setPath('userData', isCheck && OUT ? path.join(app.getPath('temp'), 'polnyy-krug-check', OUT) : path.join(app.getPath('appData'), 'Polnyy krug' + (isCheck ? ' check' : has('second') ? ' 2' : '')));
app.setAppUserModelId('polnyy.krug');

const LOG = OUT ? path.join(CHECK, OUT + '.log') : path.join(ROOT, 'log.txt');
const log = (...a) => { const s = a.join(' '); try { fs.appendFileSync(LOG, `${new Date().toISOString().slice(11, 19)} ${s}\n`); } catch {} console.log(s); };

app.commandLine.appendSwitch('force_high_performance_gpu'); // на ноутбуках берём игровую видеокарту
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-renderer-backgrounding'); // чтобы у друга машина не вставала при Alt+Tab
app.commandLine.appendSwitch('disable-background-timer-throttling');
const HIDE = isCheck && OUT && !has('front');
if (HIDE) app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

protocol.registerSchemesAsPrivileged([{ scheme: 'game', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2', svg: 'image/svg+xml', md: 'text/plain', ogg: 'audio/ogg', webm: 'video/webm' };

if (!isCheck && !app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(start);
let win;
const QS = () => '?check' + (has('lazy') ? '&lazy' : '') + (val('map') ? '&map=' + +val('map') : ''); // --map=2 открывает проверку на этой карте
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());

function start() {
  try { fs.writeFileSync(LOG, ''); } catch {}
  log('FIRELAP RACING, Electron', process.versions.electron, 'Chrome', process.versions.chrome);
  protocol.handle('game', async q => {
    const u = new URL(q.url), rel = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
    const base = rel.startsWith('desktop/') || rel.startsWith('check/') ? ROOT : GAME, f = path.join(base, rel);
    if (!f.startsWith(base + path.sep)) return new Response('', { status: 403 });
    if (rel === 'desktop/peer.js') return new Response('window.__peerCfg=' + JSON.stringify(set.peer || {}), { headers: { 'content-type': 'text/javascript' } });
    if (!fs.existsSync(f)) { log('НЕТ ФАЙЛА', rel); return new Response('', { status: 404 }); }
    if (f.endsWith('.webm')) { // ролики браузер читает кусками и перематывает: без ответа 206 они не повторяются по кругу
      const size = fs.statSync(f).size, m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.get('range') || ''), a = m ? Math.min(+m[1], size - 1) : 0, b = m && m[2] ? Math.min(+m[2], size - 1) : size - 1;
      return new Response(Readable.toWeb(fs.createReadStream(f, { start: a, end: b })), { status: m ? 206 : 200, headers: { 'content-type': TYPES.webm, 'accept-ranges': 'bytes', 'content-length': String(b - a + 1), ...(m ? { 'content-range': `bytes ${a}-${b}/${size}` } : {}) } });
    }
    const r = await net.fetch(pathToFileURL(f).toString());
    return new Response(r.body, { headers: { 'content-type': TYPES[path.extname(f).slice(1)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  });
  const full = !isCheck && !has('window') && !has('second') && set.fullscreen !== false;
  const area = screen.getPrimaryDisplay().workAreaSize, [sw, sh] = (val('size') || '1280x720').split('x').map(Number);
  win = new BrowserWindow({
    width: val('size') ? sw : Math.min(1280, area.width), height: val('size') ? sh : Math.min(720, area.height), useContentSize: true, ...(isCheck ? {} : { minWidth: 960, minHeight: 540 }), show: !HIDE, fullscreen: full, ...(HIDE ? { x: -6000, y: 0, skipTaskbar: true, focusable: false } : {}), backgroundColor: '#150a2e', title: 'FIRELAP RACING',
    icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: false },
  });
  win.setMenu(null);
  win.on('close', () => { try { win.webContents.session.flushStorageData(); } catch {} }); // прогресс сразу на диск, даже если игру закрыли через секунду после заезда
  if (HIDE) win.showInactive();
  const web = win.webContents;
  if (isCheck) web.setAudioMuted(true); // проверки считают звук, но в колонки не пускают: хозяин в это время играет
  web.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  web.on('will-navigate', (e, url) => { if (!url.startsWith('game:')) { e.preventDefault(); if (/^https:/.test(url)) shell.openExternal(url); } });
  web.on('before-input-event', (e, k) => {
    if (k.type !== 'keyDown') return;
    if (k.key === 'F11' || (k.alt && k.key === 'Enter')) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    // F5 перезапускает игру изнутри, тогда она успевает сказать друзьям в комнате, что сейчас вернётся. Не ответила: перезапускаем снаружи
    if (k.key === 'F5' && !k.isAutoRepeat) {
      const t = setTimeout(() => web.reloadIgnoringCache(), 1500);
      web.once('did-start-navigation', () => clearTimeout(t));
      web.executeJavaScript('location.reload()').catch(() => {});
      e.preventDefault();
    }
    if (k.key === 'F12') { web.toggleDevTools(); e.preventDefault(); }
  });
  const errs = [];
  web.on('console-message', e => { const m = e.message; if (e.level === 'error' || (e.level === 'warning' && /shader|THREE/i.test(m) && !/KHR_parallel|X3595/.test(m))) { errs.push(m); log(e.level === 'error' ? 'ОШИБКА' : 'внимание', m, `${e.sourceId}:${e.lineNumber}`); } });
  web.on('render-process-gone', (e, d) => { log('ИГРА УПАЛА', d.reason, d.exitCode); if (isCheck) app.exit(3); else win.reload(); });
  web.on('did-fail-load', (e, c, t, u) => log('НЕ ЗАГРУЗИЛОСЬ', c, t, u));
  win.loadURL('game://play/index.html' + (isCheck ? QS() : ''));
  if (isCheck) check(win, web, errs);
}

// Профиль процессора: в скрипте await snap('prof:start') ... await snap('prof:имя') → check/имя.prof.txt, самые тяжёлые функции
async function prof(web, n) {
  const d = web.debugger;
  if (n === 'start') {
    if (!d.isAttached()) d.attach('1.3');
    await d.sendCommand('Profiler.enable');
    await d.sendCommand('Profiler.setSamplingInterval', { interval: 250 });
    return d.sendCommand('Profiler.start');
  }
  const { profile: P } = await d.sendCommand('Profiler.stop'), N = new Map(P.nodes.map(x => [x.id, x])), self = {}, tot = {}, up = {};
  for (const x of P.nodes) for (const c of x.children || []) up[c] = x.id;
  const nm = x => (x.callFrame.functionName || '(без имени)') + ' ' + x.callFrame.url.split('/').pop() + ':' + (x.callFrame.lineNumber + 1);
  let all = 0;
  P.samples.forEach((id, i) => {
    const w = (P.timeDeltas[i] || 0) / 1000, k = nm(N.get(id)), seen = new Set();
    all += w; self[k] = (self[k] || 0) + w;
    for (let x = id; x; x = up[x]) { const q = nm(N.get(x)); if (!seen.has(q)) { seen.add(q); tot[q] = (tot[q] || 0) + w; } }
  });
  const top = (o, k) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, k).map(([a, b]) => ((b / all) * 100).toFixed(1).padStart(6) + '%  ' + a).join('\n');
  fs.writeFileSync(path.join(CHECK, n + '.prof.txt'), 'САМИ ПО СЕБЕ\n' + top(self, 45) + '\n\nВМЕСТЕ С ВЫЗОВАМИ\n' + top(tot, 70) + '\n');
}

// Кто выделяет память в кадре: await snap('alloc:start') ... await snap('alloc:имя') → check/имя.alloc.txt, килобайты по функциям
async function alloc(web, n) {
  const d = web.debugger;
  if (!d.isAttached()) d.attach('1.3');
  if (n === 'start') {
    await d.sendCommand('HeapProfiler.enable');
    // мусор, который уже убран, тоже считаем: он и вызывает остановки
    return d.sendCommand('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  }
  const { profile: P } = await d.sendCommand('HeapProfiler.stopSampling'), self = {}, line = {};
  let all = 0;
  const go = (x, up) => {
    const f = x.callFrame, k = (f.functionName || '(без имени)') + ' ' + f.url.split('/').pop() + ':' + (f.lineNumber + 1);
    self[k] = (self[k] || 0) + x.selfSize; all += x.selfSize;
    if (x.selfSize) line[k + ' <- ' + up] = (line[k + ' <- ' + up] || 0) + x.selfSize;
    for (const c of x.children || []) go(c, k);
  };
  go(P.head, '');
  const top = (o, k) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, k).map(([a, b]) => (b / 1024).toFixed(0).padStart(8) + ' КБ  ' + a).join('\n');
  fs.writeFileSync(path.join(CHECK, n + '.alloc.txt'), 'ВСЕГО ' + (all / 1048576).toFixed(1) + ' МБ\n' + top(self, 60) + '\n\nКТО ВЫЗВАЛ\n' + top(line, 60) + '\n');
}
// Чем заняты все потоки (код страницы, видеокарта, сборщик окна): await snap('trace:start') ... await snap('trace:имя') → check/имя.trace.json (открывается в chrome://tracing). Лишние разделы через запятую: 'trace:start,cc.debug'
let traceQ = null;
async function trace(web, n) {
  const d = web.debugger;
  if (!d.isAttached()) d.attach('1.3');
  if (/^start/.test(n)) {
    traceQ = [];
    d.on('message', (e, m, o) => { if (!traceQ) return; if (m === 'Tracing.dataCollected') traceQ.push(...o.value); if (m === 'Tracing.tracingComplete') traceQ.done?.(); });
    return d.sendCommand('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { recordMode: 'recordAsMuchAsPossible', includedCategories: ['toplevel', 'gpu', 'viz', 'cc', 'blink', 'v8', 'devtools.timeline', 'disabled-by-default-v8.gc', ...n.split(',').slice(1)] } });
  }
  const end = new Promise(q => (traceQ.done = q));
  await d.sendCommand('Tracing.end');
  await end;
  fs.writeFileSync(path.join(CHECK, n + '.trace.json'), '{"traceEvents":[' + traceQ.map(e => JSON.stringify(e)).join(',\n') + ']}');
  traceQ = null;
}

// Настоящие нажатия и мышь: в скрипте await snap('key:Escape'), 'down:KeyW', 'up:KeyW', 'click:x,y', 'move:x,y', 'wheel:x,y,dy', 'size:1920x1080'.
// События из скрипта (dispatchEvent) не двигают ползунки и не нажимают кнопки сами, а эти двигают
const HAND = /^(ctrl|key|down|up|click|move|wheel|size):/;
async function hand(win, web, n) {
  const d = web.debugger, [k, a] = [n.slice(0, n.indexOf(':')), n.slice(n.indexOf(':') + 1)], S = (m, o) => d.sendCommand(m, o), nap = t => new Promise(q => setTimeout(q, t));
  if (k === 'size') {
    // рамка окна считается по-разному, поэтому поправляем по тому, что видит страница
    const [w, h] = a.split('x').map(Number); let W = w, H = h;
    for (let i = 0; i < 3; i++) { win.setContentSize(W, H); await nap(400); const [x, y] = await web.executeJavaScript('[innerWidth,innerHeight]'); if (x === w && y === h) return; W += w - x; H += h - y; }
    return;
  }
  if (!d.isAttached()) d.attach('1.3');
  await S('Emulation.setFocusEmulationEnabled', { enabled: true });
  if (k === 'ctrl') { // 'ctrl:V' вставка из буфера, 'ctrl:A' выделить всё
    const o = { code: 'Key' + a, key: a.toLowerCase(), windowsVirtualKeyCode: a.charCodeAt(0), modifiers: 2 };
    await S('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...o }); return S('Input.dispatchKeyEvent', { type: 'keyUp', ...o });
  }
  if (/key|down|up/.test(k)) {
    const VK = { Escape: 27, Enter: 13, Space: 32, Tab: 9, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, ShiftLeft: 16, ShiftRight: 16, ControlRight: 17, Backspace: 8 };
    const key = { Space: ' ', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlRight: 'Control' }[a] || a.replace(/^Key|^Digit/, '').replace(/^[A-Z]$/, c => c.toLowerCase());
    const o = { code: a, key, windowsVirtualKeyCode: VK[a] || a.slice(-1).charCodeAt(0) }, text = a === 'Enter' ? '\r' : key.length === 1 ? key : '';
    if (k !== 'up') await S('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...o, ...(text ? { text } : {}) });
    if (k === 'key') await nap(30);
    if (k !== 'down') await S('Input.dispatchKeyEvent', { type: 'keyUp', ...o });
    return;
  }
  const [x, y, dy] = a.split(',').map(Number), M = (type, o = {}) => S('Input.dispatchMouseEvent', { type, x, y, ...o });
  if (k === 'wheel') return M('mouseWheel', { deltaX: 0, deltaY: dy });
  await M('mouseMoved');
  if (k === 'click') { const o = { button: 'left', clickCount: 1 }; await M('mousePressed', { ...o, buttons: 1 }); await nap(30); await M('mouseReleased', o); }
}

async function check(win, web, errs) {
  const out = [], file = val('js') || path.join(CHECK, 'check.js'), shot = val('shot') || path.join(CHECK, 'screen.png');
  let code = 0;
  try {
    let t = 0, doms = 0, seen = 0; // страниц открылось всего и сколько из них уже дождались: быстрая перезагрузка не теряется
    web.on('dom-ready', () => doms++);
    const ready = async args => {
      while (doms <= seen) await new Promise(q => setTimeout(q, 40));
      seen = doms;
      t = Date.now();
      const bp = val('bootprof'); // профиль процессора всей загрузки: --bootprof=имя → check/имя.prof.txt
      if (bp) await prof(web, 'start');
      while (!(await web.executeJavaScript('!!window.ready'))) {
        if (Date.now() - t > 4000 && errs.some(e => /SyntaxError|does not provide an export/.test(e))) throw new Error('Игра не запустилась, см. ошибки ниже');
        if (Date.now() - t > 180000) throw new Error('Игра не загрузилась за 3 минуты: ' + (await web.executeJavaScript('document.getElementById("lt")?.textContent')));
        await new Promise(q => setTimeout(q, 300));
      }
      if (val('size')) await hand(win, web, 'size:' + val('size')); // окно с рамкой больше рабочего стола Windows ужимает: 1920x1080 становилось 1920x1010, и наезды на полном экране проверка не видела
      out.push('загрузка ' + ((Date.now() - t) / 1000).toFixed(1) + ' с');
      if (bp) await prof(web, bp);
      await web.executeJavaScript('window.__args=' + JSON.stringify(args) + ';window.snap=n=>new Promise(r=>{window.__snapQ={n,r}});0');
    };
    const slow = +(val('slow') || 0);
    if (slow) {
      const d = web.debugger;
      if (!d.isAttached()) d.attach('1.3');
      await d.sendCommand('Page.enable');
      await d.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: "window.__long=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>__long.push([Math.round(e.startTime),Math.round(e.duration)]))).observe({entryTypes:['longtask']})" });
      await d.sendCommand('Emulation.setCPUThrottlingRate', { rate: slow });
      web.loadURL('game://play/index.html' + QS());
    }
    await ready(val('args') || '');
    let run = true;
    const snaps = (async () => {
      while (run) {
        const n = await web.executeJavaScript('window.__snapQ?.n||""').catch(() => '');
        if (/^prof:/.test(n)) {
          await prof(web, n.slice(5));
          await web.executeJavaScript('{const q=window.__snapQ;window.__snapQ=null;q.r()}0');
        } else if (/^(alloc|trace):/.test(n)) {
          await (n[0] === 'a' ? alloc(web, n.slice(6)) : trace(web, n.slice(6)));
          await web.executeJavaScript('{const q=window.__snapQ;window.__snapQ=null;q.r()}0');
        } else if (n === 'gc') { // убрать мусор и вернуть живую память страницы, МБ: сами скрипты и то, что они держат снаружи (файлы, сетки)
          const d = web.debugger;
          if (!d.isAttached()) d.attach('1.3');
          await d.sendCommand('HeapProfiler.collectGarbage');
          const m = await d.sendCommand('Runtime.getHeapUsage');
          await web.executeJavaScript('{const q=window.__snapQ;window.__snapQ=null;q.r(' + JSON.stringify([m.usedSize, m.backingStorageSize || 0].map(v => Math.round(v / 1e6))) + ')}0');
        } else if (n === 'use') {
          // сколько секунд процессора уже потратил каждый процесс: чужая работа на компьютере это число не портит. const m = await snap('use') → [['Tab', 12.3], ['GPU', 4.5], ...]
          const m = app.getAppMetrics().map(p => [p.type, p.cpu.cumulativeCPUUsage ?? 0]);
          await web.executeJavaScript('{const q=window.__snapQ;window.__snapQ=null;q.r(' + JSON.stringify(m) + ')}0');
        } else if (/^file:/.test(n)) { // дописать window.__raw (base64) в файл внутри check: так film.js отдаёт ролики
          const f = path.resolve(CHECK, n.slice(5));
          if (!f.startsWith(path.resolve(CHECK) + path.sep)) throw new Error('писать можно только в check');
          fs.mkdirSync(path.dirname(f), { recursive: true });
          const part = Buffer.from(await web.executeJavaScript('{const r=window.__raw;window.__raw="";r}'), 'base64');
          for (let i = 0; ; i++) { // защитник Windows на миг запирает свежий файл
            try { fs.appendFileSync(f, part); break; } catch (e) { if (i > 40) throw e; await new Promise(q => setTimeout(q, 150)); }
          }
          await web.executeJavaScript('{const q=window.__snapQ;window.__snapQ=null;q.r()}0');
        } else if (HAND.test(n)) {
          await hand(win, web, n);
          await web.executeJavaScript('{const q=window.__snapQ;window.__snapQ=null;q.r()}0');
        } else if (n) {
          const f = path.resolve(ROOT, n);
          await web.capturePage();
          await new Promise(q => setTimeout(q, 120));
          fs.mkdirSync(path.dirname(f), { recursive: true });
          const im = await web.capturePage();
          fs.writeFileSync(f, /jpg$/.test(f) ? im.toJPEG(88) : im.toPNG());
          await web.executeJavaScript('{const q=window.__snapQ;window.__snapQ=null;q.r()}0');
        } else await new Promise(q => setTimeout(q, 60));
      }
    })();
    const src = fs.readFileSync(path.resolve(file), 'utf8'), was = [];
    let r;
    try {
      r = await web.executeJavaScript(src);
      // сценарий вернул { next: 'аргументы' } и сам перезагружает страницу: после загрузки тот же файл продолжает с новыми аргументами
      while (r && r.next != null) {
        was.push(...(r.out || [])); if (r.ok === false) code = 1;
        await ready(r.next);
        r = await web.executeJavaScript(src);
      }
    } finally { run = false; }
    await snaps;
    if (was.length && r?.out) r.out.unshift(...was);
    out.push(typeof r === 'string' ? r : JSON.stringify(r, null, 1));
    if (r && r.ok === false) code = 1;
    // снимок берём, когда на экран реально вышли свежие кадры
    await web.executeJavaScript('new Promise(r => { let n = 6; const f = () => (--n ? requestAnimationFrame(f) : setTimeout(r, 300)); f(); })');
    await web.capturePage();
    await new Promise(q => setTimeout(q, 300));
    fs.mkdirSync(path.dirname(path.resolve(shot)), { recursive: true });
    fs.writeFileSync(path.resolve(shot), (await web.capturePage()).toPNG());
  } catch (e) { code = 2; out.push('ПРОВЕРКА СЛОМАЛАСЬ: ' + (e.stack || e)); }
  if (errs.length) { code ||= 1; out.push('Ошибки в консоли:', ...new Set(errs)); }
  out.push(code ? 'ИТОГ: ЕСТЬ ПРОБЛЕМЫ' : 'ИТОГ: ВСЁ ХОРОШО');
  fs.writeFileSync(path.join(CHECK, (OUT || 'result') + '.txt'), out.join('\n') + '\n');
  log(out.join('\n'));
  try { web.session.flushStorageData(); await new Promise(q => setTimeout(q, 500)); } catch {} // чтобы следующий запуск с тем же именем увидел сохранение
  app.exit(code);
}
