// Сколько стоит одна часть игры: в одной гонке она по очереди включена и выключена. args: "время суток;секунд на отрезок;повторов;что выключать через + (hud fx shadow cube detail snd ...)"
// Свой код вместо имени: на странице window.__ab = { имя: [выключить, включить] } перед запуском не нужен, добавь строку в словарь ниже. Запускать через check\fps.ps1 -Js ab.js
(async () => {
  const g = __g, [tod, sec, rep, what] = (window.__args || '3;1.5;4;hud').split(';'), w = t => new Promise(q => setTimeout(q, t)), PF = g.PF, r = g.r, out = [];
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.95;
  let D = null; PF.frame = (raw, cpu) => D && D.push([raw * 1000, cpu]);
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 300; i++) g.advance(1 / 60); PF.start(0, 0); await w(1500);
  const sv = {}, off = (o, k, f = () => {}) => [() => { sv[k] = [o, Object.hasOwn(o, k), o[k]]; o[k] = f; }, () => { const [q, own, v] = sv[k]; own ? (q[k] = v) : delete q[k]; }];
  const css = t => { const e = document.createElement('style'); e.textContent = t; return [() => document.head.append(e), () => e.remove()]; };
  const sr = r.shadowMap.render, Q = {
    hud: css('#hud,.vz{display:none!important}'), hudjs: off(g.HU, 'frame'), hudall: null, fx: off(g.FXL, 'render'), shadow: [() => (r.shadowMap.render = () => {}), () => (r.shadowMap.render = sr)],
    post: off(g.post, 'pass'), snd: off(g.snd, 'update'), city: [() => (g.W.group.visible = false), () => (g.W.group.visible = true)], draw: off(g.r, 'renderBufferDirect'), map: off(g.HU, 'map'), bars: off(g.HU, 'bars'), tags: off(g.HU, 'tags'), lock: off(g.HU, 'lock'), slots: off(g.HU, 'slots'), time: off(g.HU, 'time'), gauge: off(g.HU, 'gauge'), ring: off(g.HU, 'ring'),
    wc: css('.vz,.vz *{will-change:auto!important}.vz{will-change:transform!important}'), clip: css('.vz,.vz *{clip-path:none!important}'), wcclip: css('.vz,.vz *{will-change:auto!important;clip-path:none!important;mask:none!important;-webkit-mask:none!important}.vz{will-change:transform!important}'),
    comp: css('canvas{filter:none}#hud *{will-change:auto!important}'), mask: css('#hud *{-webkit-mask:none!important;mask:none!important}'), pl: off(g.PL, 'update'), ar: off(g.AR, 'draw'), bx: off(g.UI2, 'tick'),
  };
  for (const [k, q] of Object.entries({ tag: '.vz-tag', lockd: '.vz-lock,.vz-inf', deck: '.vz-deck', mapd: '.vz-map', gas: '.vz-gas', ti: '.vz-ti', li: '.vz-li', pos: '.vz-pos', msg: '#feed,#msg,#turn,#toast', top: '.vz-top', ringd: '.vz-ring' })) Q[k] = css(q + '{display:none!important}');
  Q.hudall = [() => (Q.hud[0](), Q.hudjs[0]()), () => (Q.hud[1](), Q.hudjs[1]())];
  if (/snd/.test(what || '')) { g.snd.start(); await w(2500); } // в проверках звук сам не включается
  let n = 0, fire = setInterval(() => { g.P.arm = [[0, 6, 11, 2, 1, 7, 12][n++ % 7]]; g.AR.fire(g.P, 0); }, 900);
  for (const k of (what || 'hud').split('+')) {
    const A = [[], []];
    for (let i = 0; i < +rep * 4; i++) { const o = [0, 1, 1, 0][i & 3]; if (o) Q[k][0](); await w(200); D = []; await w(+sec * 1000); A[o].push(...D); D = null; if (o) Q[k][1](); }
    const f = a => { const x = a.map(e => e[0]).sort((p, q) => p - q), c = a.map(e => e[1]), av = v => v.reduce((p, q) => p + q, 0) / v.length; return `${Math.round(1000 / av(x))} к/с, худший 1% ${Math.round(1000 / x[Math.floor(x.length * 0.99)])}, шаг ${av(x).toFixed(2)} мс, код ${av(c).toFixed(2)} мс`; };
    out.push(`${k}: есть ${f(A[0])} | нет ${f(A[1])}`);
  }
  clearInterval(fire); return { ok: true, out };
})();
