// Голографические стрелки глазами игрока. args: "приставка;время суток;turn, way или ramp;номера через запятую или число сколько взять;за сколько метров, через запятую;столбцов;погода 0..2"
(async () => {
  const g = __g, [p, tod, kind, ids, ds, cols, wet] = (window.__args || 'sg;0;turn;6;110,60,25;3;0').split(';'), out = [], cv = document.getElementById('gl');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.9; const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 150));
  const NC = +(cols || 3), cw = Math.floor(1920 / NC), ch = Math.round((cw * 9) / 16), NR = Math.max(1, Math.floor(1080 / ch)), S = document.createElement('canvas'), x = S.getContext('2d'); S.width = 1920; S.height = NR * ch;
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S);
  const T = g.trk, L = T.L, G = g.SG; let n = 0, page = 0;
  const save = async () => { if (!n) return; await snap(`check/shots/${p}_${page++}.jpg`); x.fillStyle = '#111'; x.fillRect(0, 0, 1920, 1080); n = 0; };
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.OPT.wet = +(wet || 0); g.pickCar(0); g.start(); g.setCur(null); g.todSet(); for (let i = 0; i < 60 * 12 && (g.st != 'race' || i < 60 * 9); i++) g.advance(1 / 60);
  const A = kind == 'way' ? (T.dia || []).map(d => ({ s0: d.s0 - 18, n: d.roof ? 'крыша' : 'дом' })) : kind == 'ramp' ? T.ramps.map(r => ({ s0: r.s, n: 'трамплин', d: r.d })) : G.C.map(c => ({ s0: c.s0, n: `R${Math.round(1 / c.k)} ${Math.round((c.a * 180) / Math.PI)}°` }));
  const J = ids.includes(',') ? ids.split(',').map(Number) : Array.from({ length: +ids }, (_, i) => Math.floor((i * A.length) / +ids));
  for (const j of J) { const c = A[j % A.length]; if (!c) continue; for (const d of ds.split(',').map(Number)) { const P = g.P, s = (c.s0 - d + L) % L; P.wr = null; P.dmg = 0; P.place(s, c.d || 0); const v = 30; P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.arm = []; g.riv.forEach((q, i) => { q.wr = null; q.place(s + 500 + i * 30, 0); q.v = v; q.arm = []; q.fcd = 99; }); g.cc.init = 0; g.post.first = true;
      for (let i = 0; i < 12; i++) { for (const e of g.AR.items) e.off = 9; g.advance(1 / 60); g.draw(); }
      const k = Math.min(cv.width / 16, cv.height / 9), w = k * 16, h = k * 9, X = (n % NC) * cw, Y = Math.floor(n / NC) * ch; x.drawImage(cv, (cv.width - w) / 2, (cv.height - h) / 2, w, h, X, Y, cw, ch); x.font = '600 14px sans-serif'; x.fillStyle = '#000a'; x.fillRect(X, Y, 200, 20); x.fillStyle = '#fff'; x.fillText(`${kind} ${j} ${c.n} за ${d} м`, X + 5, Y + 15); if (++n >= NC * NR) await save(); } }
  await save();
  // счёт: сколько знаков, не лезут ли в стены, борта и на полосу движения
  const W = {}; let bad = 0, road = 0; for (const e of G.L) { const k = e.X[1] ? 'трамплины' : 'знаки'; W[k] = (W[k] || 0) + 1; if (e.X[1]) continue; for (const q of [-2.2, 0, 2.2]) { const X = e.x + e.X[0] * q, Z = e.z + e.X[2] * q; if (T.gr?.push(X, Z, 0.1, 0) || g.SO?.at(X, Z, 0.1, 1.7)) bad++; if (T.gr && T.gr.loc(X, Z).a < 11.4 && e.y - e.h / 2 < T.gr.gy(X, Z) + 1.8) road++; } }
  S.remove(); window.requestAnimationFrame = raf; return { ok: !out.length && !bad, поворотов: G.C.map(c => Math.round(1 / c.k) + '/' + Math.round((c.a * 180) / Math.PI) + '/' + c.hard.toFixed(1)).join(' '), знаков: W, 'в стенах': bad, 'над полосой': road, out };
})();
