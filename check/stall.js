// Замирания на открытой карте: переносит гонку по участкам, как landfps.js, и записывает каждый кадр дольше 200 мс: где застрял (ход, картинка, обработка), сколько программ, картинок и сеток добавилось, шла ли фоновая загрузка.
// args: "время суток;секунд на место;метры через запятую;погода;имя следа, если нужен след всех потоков (check/имя.trace.json)". Через fps.ps1 -Js stall.js -More "--map=2"
(async () => {
  const g = __g, [tod, sec, list, wet, tr] = (window.__args || '0;5;300,3000,7500;0').split(';'), w = t => new Promise(q => setTimeout(q, t)), N = () => performance.now(), PF = g.PF, bad = [], R = {};
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.95;
  let nn = 0, gap = 0, c = {}, pr = [0, 0, 0], fr = 0, rs = 0, hid = 0, place = '', t0 = N(), big = 0;
  const wrap = (o, k, n) => { if (!o?.[k]) return; const f = o[k]; o[k] = function (...a) { const t = N(); try { return f.apply(this, a); } finally { c[n] = (c[n] || 0) + N() - t; } }; };
  wrap(g.post, 'render', 'картинка'); wrap(g.r.shadowMap, 'render', 'тени'); wrap(g.W, 'update', 'мир'); wrap(g.AR, 'update', 'оружие'); wrap(g.PL, 'update', 'поток'); wrap(g.UI2, 'tick', 'меню'); wrap(g.PK, 'wide', 'средняя тень'); wrap(g.PK, 'view', 'список'); wrap(g.HU, 'frame', 'приборы'); wrap(g.FXL, 'render', 'эффекты'); wrap(g.snd, 'update', 'звук'); wrap(g.VX, 'update', 'искры'); wrap(g.r, 'compile', 'сборка');
  for (const q of ['texImage2D', 'texSubImage2D', 'compressedTexImage2D', 'compressedTexSubImage2D', 'compressedTexSubImage3D', 'texStorage2D', 'bufferData', 'bufferSubData', 'linkProgram', 'getProgramParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'getUniformLocation', 'getActiveUniform', 'readPixels', 'getBufferSubData', 'clientWaitSync', 'getQueryParameter', 'getSyncParameter', 'finish', 'flush', 'generateMipmap', 'drawElements', 'drawElementsInstanced', 'drawArrays']) wrap(g.r.getContext(), q, 'gl ' + q);
  const seen = (raw, cpu, how) => { gap = N() - nn; nn = N(); raw = Math.max(raw, gap / 1000); const i = g.r.info, n = [i.programs.length, i.memory.textures, i.memory.geometries]; if (place && raw > 0.2) bad.push(`${place} +${((N() - t0) / 1000).toFixed(1)}с: перерыв по часам кадра ${Math.round(raw * 1000)} мс, на самом деле ${Math.round(gap)} мс, кадр считался ${Math.round(cpu)} мс, ${how}${document.hidden ? ', окно спрятано' : ''}, новое ${n.map((q, k) => q - pr[k]).join('/')}, ВПЕРВЫЕ [${LS.map((q, k) => (q.length ? k + ' назад: ' + q.join(' ; ') : '')).filter(Boolean).slice(0, 5).join(' || ').slice(0, 900)}] ${Object.entries(c).filter(q => q[1] > 15).sort((a, b) => b[1] - a[1]).slice(0, 7).map(q => q[0] + ' ' + Math.round(q[1])).join(', ')}`); pr = n; c = {}; fr++; LS.pop(); LS.unshift([]); };
  // что нарисовано впервые: пара «программа + вид сетки + цель». Драйвер досчитывает шейдер при первом таком рисовании, и кадр встаёт
  const U1 = new Set(), LS = Array.from({ length: 240 }, () => []), ALL = [], rb = g.r.renderBufferDirect;
  g.r.renderBufferDirect = function (cam, sc, ge, m, o, gr) {
    const n0 = g.r.info.programs.length; rb.call(this, cam, sc, ge, m, o, gr);
    const p = g.r.properties?.get(m)?.currentProgram, rt = g.r.getRenderTarget(), T3 = g.r.info.programs.length > n0;
    let k = (p?.id ?? m.uuid) + '|' + Object.keys(ge.attributes).sort().map(q => { const a = ge.attributes[q], b = a.data || a; return q + b.array.constructor.name[0] + b.array.BYTES_PER_ELEMENT + a.itemSize + (a.normalized ? 'n' : '') + (b.isInstancedInterleavedBuffer || a.isInstancedBufferAttribute ? 'i' : ''); }).join() + '|' + (rt ? rt.textures.map(q => q.format + '.' + q.type).join() + (rt.samples || 0) : 'экран') + '|' + m.side + (m.transparent ? 't' : '') + m.blending;
    if (!U1.has(k) || T3) { U1.add(k); if (place) { let q = o, w = ''; while (q) { w += (q.name || q.type) + '<'; q = q.parent; } const s = (T3 ? 'НОВАЯ ПРОГРАММА ' : '') + (m.name || m.type) + ' ' + (m.isShaderMaterial ? '{' + Object.keys(m.uniforms).filter(q => !/^(time|tSh|fog|mSh|res)/.test(q)).slice(0, 9).join(' ') + '}' : (m.customProgramCacheKey?.() || '').replace(/function[^]*$/, '~').slice(0, 40)) + ' :: ' + w.slice(0, 90) + (rt ? ' в цель ' + rt.width + 'x' + rt.height : ''); LS[0].push(s); ALL.push(place + ': ' + s); } }
  };
  const F = PF.frame.bind(PF), Z = PF.reset.bind(PF); let lt = 0;
  PF.frame = (raw, cpu, t) => { seen(raw, cpu, 'обычный'); F(raw, cpu, t); }; PF.reset = () => { rs++; const n = N(); seen(0, 0, 'фон'); lt = n; Z(); };
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.OPT.wet = +(wet || 0); g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 300; i++) g.advance(1 / 60); PF.start(0, 0);
  let caught = 0; if (tr) await snap('trace:start');
  for (const m of list.split(',')) {
    if (tr && caught) break;
    const P = g.P, s = +m; P.wr = null; P.dmg = 0; P.place(s, 0); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45;
    g.riv.forEach((c, i) => { c.wr = null; c.dmg = 0; c.place(s + [14, 25, 40, 60, 85, 110, 150][i % 7], [3, -3, 1.5, -2, 4, 2, -1][i % 7]); if (c.v != null) c.v = 44; }); g.cc.init = 0;
    place = m; t0 = N(); fr = rs = hid = 0; const e = N() + sec * 1000 + 900; while (N() < e) { await w(200); if (tr && bad.some(q => +(q.match(/на самом деле (\d+)/)?.[1] || 0) > 1200 && +(q.match(/на самом деле (\d+)/)?.[1] || 0) < 15000)) { caught = 1; break; } if (document.hidden) hid++; }
    R[m] = `кадров ${fr}, из них при фоновой загрузке ${rs}, спрятано ${hid}, машин ${g.riv.length}, состояние ${g.st}`;
  }
  if (tr) await snap('trace:' + tr);
  return { ok: !bad.length, ...R, замирания: bad, впервые: ALL };
})();
