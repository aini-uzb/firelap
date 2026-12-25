// Разбор кадра в настоящей гонке. args: "время суток;секунд;имя;что смотреть через +: count вызовы по частям, prof процессор, alloc память, trace все потоки;уровень 0..6;лишние разделы trace"
// Запускать через check\fps.ps1 -Js perf.js. Файлы кладёт рядом: имя.prof.txt, имя.alloc.txt, имя.trace.json
(async () => {
  const g = __g, [tod, sec, name, what, lv, cat] = (window.__args || '3;6;pf;count;0').split(';'), w = t => new Promise(q => setTimeout(q, t)), N = () => performance.now(), PF = g.PF, r = g.r, R = {}, on = k => (what || '').split('+').includes(k);
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.95;
  const D = []; let rec = 0; PF.frame = (raw, cpu) => rec && D.push([raw * 1000, cpu]);
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.pickCar(0); g.start(); g.setCur(null); g.todSet();
  for (let i = 0; i < 300; i++) g.advance(1 / 60);
  PF.start(+(lv || 0), 0); await w(1500);
  const fight = async s => { const e = N() + s * 1000; let n = 0; while (N() < e) { await w(900); g.P.arm = [[0, 6, 11, 2, 1, 7, 12][n++ % 7]]; g.AR.fire(g.P, 0); } };
  const stat = () => { const a = D.map(e => e[0]).sort((x, y) => x - y), c = D.map(e => e[1]).sort((x, y) => x - y), av = x => x.reduce((p, q) => p + q, 0) / (x.length || 1); const o = { кадров: Math.round(1000 / av(a)), хуже1: Math.round(1000 / a[Math.floor(a.length * 0.99)]), процессор: +av(c).toFixed(2), процессор95: +c[Math.floor(c.length * 0.95)]?.toFixed(1) }; D.length = 0; return o; };
  for (const k of ['prof', 'alloc', 'trace'].filter(on)) {
    await snap(k + ':start' + (k == 'trace' && cat ? ',' + cat : '')); rec = 1; await fight(+sec); rec = 0; await snap(k + ':' + name); R[k] = { сек: +sec, кадров_всего: D.length, ...stat() };
  }
  if (on('count')) {
    const own = new Map(), V = g.views(), who = o => { if (own.has(o)) return own.get(o); let p = o, n = 'прочее ' + (o.name || o.material?.type || o.type); while (p) { const i = V.findIndex(v => v && v.root === p); if (i >= 0) { n = i ? 'соперники' : 'игрок'; break; } if (p === g.W.group) { n = 'город'; break; } if (p === g.FXL?.scene) { n = 'эффекты'; break; } p = p.parent; } own.set(o, n); return n; };
    const C = {}, T = {}, M = {}, rb = r.renderBufferDirect, sm = r.shadowMap.render; let frames = 0, sh = 0, lm = 0, key = 0, tri = 0;
    const cpk = new Set(); for (const v of [g.scene, g.FXL.scene]) v.traverse(o => { for (const m of [].concat(o.material || [])) if (!cpk.has(m)) { cpk.add(m); const f = m.customProgramCacheKey; m.customProgramCacheKey = function () { key++; const n = (m.type + ' ' + f.call(m).slice(0, 20)); M[n] = (M[n] || 0) + 1; return f.call(m); }; } });
    r.shadowMap.render = function (...a) { sh++; try { return sm.apply(this, a); } finally { sh--; } };
    r.renderBufferDirect = function (c, s, ge, m, o, gr) { const p = sh ? 'тень' : c === g.cam ? 'мир' : c === g.post.cam ? 'обработка' : s === g.scene ? 'отражение' : 'другое', k = p + ' / ' + (p == 'обработка' ? '' : who(o)), t = N(); rb.call(this, c, s, ge, m, o, gr); T[k] = (T[k] || 0) + N() - t; const e = (C[k] ||= [0, 0, 0]); e[0]++; if (m !== lm) e[1]++; lm = m; e[2] += (ge.index ? ge.index.count : ge.attributes.position?.count || 0) / 3 * (o.isInstancedMesh ? o.count : ge.instanceCount || 1); };
    const f0 = PF.frame; PF.frame = () => frames++;
    await fight(+sec); PF.frame = f0; r.renderBufferDirect = rb; r.shadowMap.render = sm;
    R.вызовы = Object.entries(C).sort((a, b) => T[b[0]] - T[a[0]]).map(([k, e]) => `${k}: вызовов ${(e[0] / frames).toFixed(1)}, материалов ${(e[1] / frames).toFixed(1)}, треуг ${(e[2] / frames / 1000).toFixed(0)}т, мс ${(T[k] / frames).toFixed(2)}`);
    R.подбор_программ_за_кадр = +(key / frames).toFixed(2); R.кто_подбирает = Object.entries(M).sort((a, b) => b[1] - a[1]).slice(0, 14).map(e => e[0] + ' ' + (e[1] / frames).toFixed(2));
  }
  return { ok: true, ...R };
})();
