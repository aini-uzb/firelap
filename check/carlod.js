// Из чего складываются треугольники машин в гонке: свои по деталям и дальняя модель при разной грубости. args: "машина;сколько строк;0 своя, 1-7 соперник"
(async () => {
  const g = __g, [car, top, who] = (window.__args || '0;30;0').split(';').map(Number), w = t => new Promise(q => setTimeout(q, t));
  window.__noin = 1; window.__auto = 0.9; g.setCur(null); g.OPT.mode = 0; g.pickCar(car); g.start(); for (let i = 0; i < 200; i++) { g.advance(1 / 60); if (i > 150) g.draw(); }
  const v = who ? g.views()[who] : g.pv, L = []; for (const [o, e] of v.skin.by) L.push([v.skin.len(e), (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count), o.userData.k || o.material.type + ' ' + (o.name || o.parent?.name || ''), e.q]);
  L.sort((a, b) => b[0] - a[0]); const S = {}; for (const [n, m, k] of L) { const q = (/^L\d_([A-Za-z]+)_/.exec(k) || [, /^L0_k/.test(k) ? 'обвес' : k])[1]; (S[q] ||= [0, 0])[0] += n / 3; S[q][1] += m / 3; }
  const out = ['по видам (сейчас / было): ' + Object.entries(S).sort((a, b) => b[1][0] - a[1][0]).map(([k, [a, b]]) => `${k} ${(a / 1000).toFixed(1)}/${(b / 1000).toFixed(1)}`).join(', '), ...L.slice(0, top || 30).map(e => `${(e[0] / 3000).toFixed(1)}т из ${(e[1] / 3000).toFixed(1)}т ${e[2]}`)];
  const R = g.views()[1]; const F = R.fr.children[0].geometry; out.push('дальняя соперника 1: ' + F.index.count / 3 + ' треуг, точек ' + F.attributes.position.count);
  return { ok: true, out };
})();
