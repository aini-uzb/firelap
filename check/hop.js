// Карьера с карты на карту: в окне «Карьера» выбирается глава, «На старт» загружает её карту и игра сама выезжает на старт первой ступени. args пусто: по кругу 1, 2, 3, 0
(async () => {
  const g = __g, a = window.__args || '', w = t => new Promise(q => setTimeout(q, t)), out = [], bad = [];
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__auto = 0.9;
  const FIRST = g.CAREER.map((s, i) => i).filter(i => i == 0 || (g.CAREER[i].map | 0) != (g.CAREER[i - 1].map | 0));
  let to = 1;
  if (a) {
    const k = +a; // приехали на карту k
    await w(2500);
    const s = g.CAREER[g.OPT.stage], t = `карта ${k}: состояние ${g.st}, ступень «${s.n}», карта трассы ${g.trk.L.toFixed(0)} м, соперников ${g.riv.length}`;
    if (g.OPT.map != k || !/grid|race/.test(g.st) || g.OPT.stage != FIRST[k]) bad.push(t); else out.push(t);
    for (let i = 0; i < 40 && g.st != 'race'; i++) await w(500);
    await w(4000); await snap(`check/shots/hop${k}.jpg`);
    if (g.st != 'race' || g.P.speed < 5) bad.push(`карта ${k}: гонка не пошла: ${g.st} ${g.P.speed.toFixed(1)}`); else out.push(`карта ${k}: едет ${(g.P.speed * 3.6).toFixed(0)} км/ч`);
    dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); await w(400); (document.getElementById('tomenu') || document.querySelector('#pause [data-act=menu]'))?.click(); await w(1200);
    out.push('в меню: ' + g.st);
    to = (k + 1) % 4; if (k == 0) return { ok: !bad.length, out, плохо: bad };
  }
  g.tabTo('way'); await w(700);
  const T = [...document.querySelectorAll('#xchap button')]; out.push('глав ' + T.length); T[to].click(); await w(400); await snap(`check/shots/hopw${to}.png`);
  const go = document.getElementById('xgo'); out.push('кнопка: ' + go.textContent + ' | ' + document.getElementById('xsub').textContent);
  if (go.disabled) return { ok: false, out, плохо: ['кнопка закрыта у главы ' + to] };
  setTimeout(() => go.click(), 60);
  return { ok: !bad.length, out: out.concat(bad), next: String(to) };
})();
