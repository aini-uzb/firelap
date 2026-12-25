// Честная цена кадра на видеокарте: перед каждым кадром кладём балласт, чтобы видеокарта не простаивала в ожидании процессора (обычный счётчик в игре меряет и этот простой: см. weak.js, там 5-6 мс вместо 1,3).
// args: "времена суток;погода 0..2;ступени через запятую;места, доли круга;что: all кадр, pass проходы, parts части мира, tris треугольники, shot снимки;имя снимков". Качество и карту заранее ставит setmap.js. Запускать через check\fps.ps1 -Js lite.js
(async () => {
  const g = __g, [tods, wet, lv, pl, what, nm] = (window.__args || '0;0;7;;all').split(';'), gl = g.r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), city = !!g.trk.free, on = k => (what || 'all').split('+').includes(k);
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; window.__auto = 0.9;
  const rnd = Math.random, wait = t => new Promise(q => setTimeout(q, t)), r = g.r, post = g.post, T = g.T, out = [], SUM = {}, raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0; await wait(200);
  // балласт: бессмысленный счёт на 8-10 мс, за это время кадр целиком успевает встать в очередь
  const bs = new T.Scene(), bc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), bm = new T.ShaderMaterial({ uniforms: { n: { value: 60 } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform int n;void main(){float a=gl_FragCoord.x*.01;for(int i=0;i<n;i++)a=sin(a*1.7+gl_FragCoord.y*.01);gl_FragColor=vec4(a);}', depthTest: false, depthWrite: false }), bq = new T.Mesh(new T.PlaneGeometry(2, 2), bm), brt = new T.WebGLRenderTarget(1024, 1024, { depthBuffer: false });
  bq.frustumCulled = false; bs.add(bq);
  const timed = async (f, n = 14) => { const Q = []; for (let i = 0; i < n; i++) { g.r.setRenderTarget(brt); rr.call(r, bs, bc); const q = gl.createQuery(); f(q, i); gl.flush(); Q.push(q); if (i % 4 == 3) await wait(1); } for (const e = performance.now() + 3000; performance.now() < e && !gl.getQueryParameter(Q[n - 1], gl.QUERY_RESULT_AVAILABLE); ) await wait(3); const V = Q.map(q => { const v = gl.getQueryParameterSafe?.(q) ?? gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); return v; }).slice(2); return V; };
  const med = (a, k = 0.12) => { a = a.filter(v => v > 0.002).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length * k)] : 0; }; // нижняя часть замеров: чужая работа на видеокарте только прибавляет
  const rr = r.render, sr = r.shadowMap.render, ps = post.pass, fr = g.FXL.render, rb = r.renderBufferDirect;
  // сам балласт всегда одинаковый, поэтому по нему видно, насколько чужая работа и частота мешают сейчас: миллисекунды делим на эту помеху
  const N0 = 9000, T0 = 9.6; bm.uniforms.n.value = N0; const bal = async () => med(await timed(q => { gl.beginQuery(ext.TIME_ELAPSED_EXT, q); g.r.setRenderTarget(brt); rr.call(r, bs, bc); gl.endQuery(ext.TIME_ELAPSED_EXT); }, 24)), BL = []; BL.push(await bal());
  const whole = async (n = 26) => med(await timed(q => { gl.beginQuery(ext.TIME_ELAPSED_EXT, q); g.draw(); gl.endQuery(ext.TIME_ELAPSED_EXT); }, n), 0.06);
  // цена одного куска кадра: в каждом кадре меряем только его, все заходы за кадр складываем
  let want = '', Q = [], open = 0;
  const W = (k, f) => { if (want !== k || open) return f(); const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); open = 1; try { return f(); } finally { gl.endQuery(ext.TIME_ELAPSED_EXT); open = 0; Q.push(q); } };
  const mats = Object.fromEntries(['down', 'up', 'ex', 'ao', 'aob', 'sha', 'ssr', 'srb', 'fin', 'aa', 'low'].filter(k => post[k]?.isMaterial).map(k => [k, post[k]]));
  const wrap = () => {
    r.render = function (s, c) { const k = s === g.scene ? (c === g.cam ? 'мир с тенями' : 'отражение') : s === g.sky?.scene ? 'небо' : ''; return k ? W(k, () => rr.call(r, s, c)) : rr.call(r, s, c); };
    r.shadowMap.render = function (...a) { return this.needsUpdate && a[0].length ? W('тени', () => sr.apply(this, a)) : sr.apply(this, a); };
    post.pass = function (m, rt) { const k = Object.keys(mats).find(k => mats[k] === m); return W('проход ' + k, () => ps.call(post, m, rt)); };
    g.FXL.render = function (c) { return W('эффекты', () => fr.call(this, c)); };
  }, unwrap = () => { r.render = rr; r.shadowMap.render = sr; post.pass = ps; g.FXL.render = fr; };
  const piece = async k => { want = k; Q = []; const N = 24; for (let i = 0; i < N; i++) { g.r.setRenderTarget(brt); rr.call(r, bs, bc); g.draw(); gl.flush(); if (i % 4 == 3) await wait(1); } want = ''; for (const e = performance.now() + 2500; Q.length && performance.now() < e && !gl.getQueryParameter(Q[Q.length - 1], gl.QUERY_RESULT_AVAILABLE); ) await wait(3); const V = Q.map(q => { const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); return v; }); return [med(V) * (V.length / N), V.length / N]; };
  const own = new Map(), who = o => { if (own.has(o)) return own.get(o); let p = o, n = 'прочее'; const V = g.views(); while (p) { const i = V.findIndex(v => v && v.root === p); if (i >= 0) { n = i ? 'соперники' : 'игрок'; break; } if (p === g.W.group) { n = 'город'; break; } p = p.parent; } if (n == 'город' || n == 'прочее') { const m = [].concat(o.material)[0], k = (m?.customProgramCacheKey?.() || '').replace(/\s+/g, ' ').slice(0, 14); n += ' ' + (/^function|^$/.test(k) ? m?.type.replace('Material', '') : k); } own.set(o, n); return n; };
  const L = g.trk.L, U = (pl || (city ? '0.03,0.13,0.44,0.52,0.95' : '0.01,0.3,0.53,0.65,0.88')).split(',').map(Number), add = (k, v) => ((SUM[k] ||= []).push(v));
  g.OPT.wet = +(wet || 0);
  for (const t of tods) {
    g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +t; g.wetSet(); g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 300; i++) g.advance(1 / 60);
    for (const l of String(lv).split(',')) {
      g.PF.start(+l, +l > 3 ? 1 : 0);
      for (const u of U) {
        let sd = 7 + ((u * 1000) | 0); Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
        const P = g.P, s = L * u; P.wr = null; P.dmg = 0; P.place(s, 0); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45; P.arm = [];
        g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.place(s + 12 + i * 13, ((i % 3) - 1) * 3); c.v = 45; c.arm = []; c.fcd = 99; });
        g.cc.init = 0; g.post.first = true; for (let i = 0; i < 50; i++) { g.advance(1 / 60); g.draw(); if (i % 10 == 9) await wait(0); }
        Math.random = rnd; const nameS = `ступень ${l} `;
        BL.push(await bal());
        if (on('all')) { const a = await whole(100); add(nameS + 'кадр', a); out.push(`время ${t} место ${u} ступень ${l}: кадр ${a.toFixed(2)}`); }
        if (on('pass')) { wrap(); for (const k of ['мир с тенями', 'тени', 'отражение', 'эффекты', ...Object.keys(mats).map(k => 'проход ' + k)]) { const [v] = await piece(k); add(nameS + k, v); } unwrap(); }
        if (on('tris')) { let sh = 0; const C = {}; r.shadowMap.render = function (...a) { sh++; try { return sr.apply(this, a); } finally { sh--; } }; r.renderBufferDirect = function (c, s, ge, m, o, gr) { const v = o.multi, a = v ? 0 : 1; rb.call(this, c, s, ge, m, o, gr); const p = sh ? 'тень' : c === g.cam ? 'мир' : s === g.scene ? 'отражение' : c === post.cam ? 'обработка' : 'другое', k = p == 'обработка' || p == 'другое' ? p : p + ' / ' + who(o); let n; if (v) { n = 0; for (let i = 0; i < v.n; i++) n += v.c[i]; } else { const all = ge.index ? ge.index.count : ge.attributes.position?.count || 0, d = ge.drawRange; n = Math.min(all, d.count === Infinity ? all : d.count) * (o.isInstancedMesh ? o.count : ge.instanceCount === undefined || ge.instanceCount === Infinity ? 1 : ge.instanceCount); } const e = (C[k] ||= [0, 0]); e[0]++; e[1] += n / 3000; }; for (let i = 0; i < 24; i++) g.draw(); r.renderBufferDirect = rb; r.shadowMap.render = sr; for (const k in C) { add(nameS + 'вызовов ' + k, C[k][0] / 24); add(nameS + 'тыс.треуг ' + k, C[k][1] / 24); } }
        if (on('parts')) {
          // с частью и без неё через кадр: чужая работа на видеокарте мешает обоим поровну
          const H = {}, small = n => (/fence|cdeck|cmall|cramp|rd\d|hedge|ctun|sea|tuft|hleaf| std$/.test(n) && /^город/.test(n) ? 'город мелочь' : /^прочее/.test(n) && !/civ/.test(n) ? 'прочее' : n); g.scene.traverse(o => { if (o.isMesh || o.isPoints || o.isLine) (H[small(who(o))] ||= []).push(o); });
          for (const k in H) { const A = [[], []], m = H[k].map(o => o.layers.mask); for (let q = 0; q < 3; q++) { const V = await timed((f, i) => { if (i & 1) H[k].forEach(o => (o.layers.mask = 0)); gl.beginQuery(ext.TIME_ELAPSED_EXT, f); g.draw(); gl.endQuery(ext.TIME_ELAPSED_EXT); if (i & 1) H[k].forEach((o, i) => (o.layers.mask = m[i])); }, 26); V.forEach((v, i) => A[i & 1].push(v)); } add(nameS + 'без «' + k + '» легче на', med(A[0]) - med(A[1])); }
          { // и наоборот: кадр совсем без мира, а потом в нём одна только эта часть
            const all = Object.values(H).flat(), M = all.map(o => o.layers.mask), off = () => all.forEach(o => (o.layers.mask = 0)), back = () => all.forEach((o, i) => (o.layers.mask = M[i])); off(); const z = await whole(40); back(); add(nameS + 'кадр без мира', z);
            for (const k in H) { const S = new Set(H[k]), A = [[], []]; for (let q = 0; q < 2; q++) { off(); const V = await timed((f, i) => { if (i & 1) all.forEach((o, j) => S.has(o) && (o.layers.mask = M[j])); gl.beginQuery(ext.TIME_ELAPSED_EXT, f); g.draw(); gl.endQuery(ext.TIME_ELAPSED_EXT); if (i & 1) H[k].forEach(o => (o.layers.mask = 0)); }, 26); back(); V.forEach((v, i) => A[i & 1].push(v)); } add(nameS + 'одна «' + k + '» без «остального» стоит', med(A[1]) - med(A[0])); }
          }
        }
        if (on('shot')) { for (let i = 0; i < 4; i++) g.draw(); g.HU?.draw?.(); await snap(`check/shots/${nm || 'lite'}_${t}${wet || 0}_${l}_${u}.jpg`); }
      }
    }
  }
  window.requestAnimationFrame = raf; const R = {}, N_ = U.length * tods.length, rows = [];
  for (const [k, v] of Object.entries(SUM)) R[k] = v.reduce((a, b) => a + b, 0) / N_;
  for (const l of String(lv).split(',')) {
    const p = `ступень ${l} `, K = Object.keys(R).filter(k => k.startsWith(p)).map(k => [k.slice(p.length), R[k]]), tr = {};
    rows.push(p + '= ' + K.filter(([k]) => !/вызовов|треуг|без «/.test(k)).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', '));
    rows.push(...K.filter(([k, v]) => /без «/.test(k) && v > 0.008).sort((a, b) => b[1] - a[1]).map(([k, v]) => `   ${k} ${v.toFixed(3)}`));
    for (const [k, v] of K) { const m = /^(вызовов|тыс.треуг) (\S+)(?: \/ (.*))?$/.exec(k); if (!m || m[2] == 'ВСЕГО') continue; const e = (tr[m[2]] ||= { c: 0, t: 0, w: {} }), q = (e.w[m[3] || ''] ||= [0, 0]); if (m[1] == 'вызовов') { e.c += v; q[0] += v; } else { e.t += v; q[1] += v; } }
    for (const k in tr) rows.push(`   ${k}: вызовов ${tr[k].c.toFixed(0)}, тыс. треугольников ${tr[k].t.toFixed(0)}: ` + Object.entries(tr[k].w).sort((a, b) => b[1][1] - a[1][1]).slice(0, 14).map(([n, q]) => `${n} ${q[1].toFixed(0)} (${q[0].toFixed(1)})`).join(', '));
  }
  return { ok: true, качество: g.OPT.q, балласт: `${Math.min(...BL).toFixed(2)}-${Math.max(...BL).toFixed(2)} мс, на свободной видеокарте ${T0}`, рисуем: post.rt.width + 'x' + post.rt.height, холст: r.domElement.width + 'x' + r.domElement.height, места: out, среднее: rows };
})();
