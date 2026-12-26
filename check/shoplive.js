// Мастерская как у игрока: открываем разделы нажатием, выбираем карточки и цвета, снимаем окно целиком. args: "приставка;коды машин;разделы"
// Проверяет, что выбранное и правда на машине: рисунок в материале краски, цвет, тонировка у каждого стекла, и что оно осталось после выхода
(async () => {
  const g = __g, [p = 'sl', ids = 'L', secs = 'liv,col,gls,cal,smk'] = (window.__args || '').split(';'), out = [], bad = [], w = t => new Promise(q => setTimeout(q, t)), H = g.SHOP, $ = i => document.getElementById(i);
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  g.OPT.have = g.CARS.filter(c => c.pr).map(c => c.id);
  for (const id of ids.split(' ')) {
    const i = g.CARS.findIndex(c => c.id == id); if (i < 0 || !(await g.need(i))) { bad.push('нет машины ' + id); continue; }
    g.OPT.sty[id] = {}; g.OPT.cols[id] = 0; g.pickCar(i); g.tabTo('shop'); await w(1800);
    const shot = n => snap(`check/shots/${p}_${id}_${n}.jpg`), sec = k => document.querySelector(`.x-key.sec[data-k="${k}"]`), v = () => g.pv;
    for (const s of secs.split(',')) {
      const b = sec(s); if (!b || b.hidden) { bad.push(`${id}: раздела ${s} нет`); continue; } b.click(); await w(900);
      if (s == 'liv') {
        const L = H.items; for (const n of [2, 3, 4]) { H.deck.go(n, 1); await w(700); if (v().lv.value.x !== L[n].id) bad.push(`${id}: примерка рисунка «${L[n].name}»: на машине ${v().lv.value.x} вместо ${L[n].id}`); await shot('liv' + n); }
        $('xgo').click(); await w(700); if (g.OPT.sty[id].lk !== L[4].id) bad.push(`${id}: рисунок не сохранился: ${g.OPT.sty[id].lk}`); if (v().lv.value.x !== L[4].id) bad.push(`${id}: после «Поставить» рисунка на машине нет`); if (H.state()[0] != 'on') bad.push(`${id}: карточка не отмечена: ${H.state()}`);
        const c = v().p1.color, l = v().lc.value, q = x => x.r * 0.3 + x.g * 0.6 + x.b * 0.1; out.push(`${id}: рисунок «${L[4].name}», яркость краски ${q(c).toFixed(2)} и полос ${q(l).toFixed(2)}`); if (Math.abs(Math.sqrt(q(c)) - Math.sqrt(q(l))) < 0.18) bad.push(id + ': полосы почти того же цвета, что краска');
      } else {
        const con = $('xcon'), B = [...con.querySelectorAll('button')]; out.push(`${id} ${s}: кнопок ${B.length}: ${B.map(q => q.textContent || q.title || q.getAttribute('aria-label') || '').join('|').slice(0, 300)}`);
        const before = JSON.stringify([v().p1.color.getHex(), v().p1.roughness, v().p1.metalness, v().glM.opacity, v().glM.color.getHex(), v().head.emissive.getHex(), v().rim.color.getHex(), v().calM.color.getHex(), v().fm?.uniforms.tc.value.w, v().let.visible]);
        for (const n of s == 'gls' ? [3, 5, 7] : [3, 9]) { const q = [...con.querySelectorAll('button')][n]; if (!q) continue; q.click(); await w(600); await shot(s + n); }
        const after = JSON.stringify([v().p1.color.getHex(), v().p1.roughness, v().p1.metalness, v().glM.opacity, v().glM.color.getHex(), v().head.emissive.getHex(), v().rim.color.getHex(), v().calM.color.getHex(), v().fm?.uniforms.tc.value.w, v().let.visible]); if (before == after) bad.push(`${id}: раздел ${s} на машине ничего не изменил ${after}`); else out.push(`${id} ${s}: ${before} → ${after}`);
      }
    }
    g.tabTo('home'); await w(1500); await shot('home'); if (g.OPT.sty[id].lk >= 0 && g.pv.lv.value.x !== g.OPT.sty[id].lk) bad.push(id + ': после выхода из мастерской рисунка нет');
  }
  return { ok: !bad.length, out, плохо: bad };
})();
