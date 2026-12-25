// Из чего состоит рывок, когда в гараж везут новую машину: профиль процессора в check/<имя>.prof.txt. args: "коды;имя"
(async () => {
  const g = __g, [ids, name] = (window.__args || 'e30 r34 f40;nprof').split(';'), out = []; window.__noin = 1; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  await new Promise(q => setTimeout(q, 1500));
  for (const id of ids.split(' ')) {
    const i = g.CARS.findIndex(c => c.id == id); let gap = 0, tl = performance.now(), mk = 0; const L = [], M0 = g.GAR.g.make;
    g.GAR.g.make = k => { const a = performance.now(), v = M0(k); mk = performance.now() - a; return v; };
    const n0 = g.r.info.programs.length; if (id == ids.split(' ')[0]) await snap('prof:start');
    tl = performance.now(); // запуск профиля сам стоит полсекунды, в остановки его не считаем
    const tm = setInterval(() => { const n = performance.now(); if (n - tl > 25) L.push(Math.round(n - tl)); gap = Math.max(gap, n - tl); tl = n; }, 1), t0 = performance.now();
    await g.need(i); clearInterval(tm); if (id == ids.split(' ')[0]) await snap('prof:' + name); g.GAR.g.make = M0;
    out.push(`${id}: всего ${Math.round(performance.now() - t0)} мс, сборка ${mk.toFixed(0)}, остановки дольше 25 мс: ${L.join(' ') || 'нет'}, новых шейдеров ${g.r.info.programs.length - n0}`);
  }
  return { ok: true, out };
})();
