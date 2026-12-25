// Падение по кадрам: машина таранит предмет, камера стоит сбоку. Лист: python check/sheet.py check/shots/приставка_вид 4 480
// args: "приставка;виды через запятую;скорость;время суток;секунды от удара через запятую;игровая камера 0/1;дальность камеры"
(async () => {
  const g = __g, [p, list, v, tod, ts, game, far] = (window.__args || 'ph;lamp').split(';'), out = [], { lab } = await import('./check/phys_lib.js'), cv = document.getElementById('gl');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await new Promise(q => setTimeout(q, 150));
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = 1280; S.height = 720; S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S);
  g.setCur(null); g.OPT.tr = 0; g.OPT.tod = +(tod || 0); g.OPT.mode = Math.max(0, g.MODES.findIndex(m => m.id == 'free')); g.start(); g.setCur(null); g.todSet?.(); for (let i = 0; i < 420; i++) g.advance(1 / 60);
  const X = lab(g), T = (ts || '-0.1,0.05,0.2,0.4,0.7,1.1,1.8,3').split(',').map(Number);
  const shot = async (name, a, b, fov = 46) => { const c = g.cam, f0 = c.fov; if (a) { c.position.set(...a); c.up.set(0, 1, 0); c.lookAt(...b); c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); } for (let i = 0; i < 9; i++) { g.post.first = true; g.draw(); } const k = Math.min(cv.width / 1280, cv.height / 720); x.drawImage(cv, (cv.width - 1280 * k) / 2, (cv.height - 720 * k) / 2, 1280 * k, 720 * k, 0, 0, 1280, 720); await snap(`check/shots/${name}.png`); c.fov = f0; c.updateProjectionMatrix(); };
  for (const kk of list.split(',')) {
    const [k, vv, alt] = kk.split(':'), sp = +(vv || v || 24), L = X.all[k] || []; let ok = 0;
    for (let i = 0; i < L.length && !ok; i += Math.max(1, Math.floor(L.length / 90))) {
      const q = L[(i + (L.length >> 1)) % L.length]; if (q.st || q.sw || q.of) continue; const D = Math.max(6.5, sp * 0.25) + (q.i != null ? 3 : 1), o = X.aim(q, D); if (!o) continue;
      const h = +(alt || 0) * q.h, big = q.t || q.h > 5, R = +(far || (big ? 17 : 9.5)), sx = o.dz, sz = -o.dx; let sd = 1; { const e = X.E(q.x + sx * R, q.z + sz * R), e2 = X.E(q.x - sx * R, q.z - sz * R); if (e.a > e2.a) sd = -1; }
      X.put(o.x, o.z, o.dx, o.dz, sp, h, o.out); const P = g.P, y = q.y, C = [q.x + sx * R * sd + o.dx * 3, y + (big ? 3.4 : 2.3), q.z + sz * R * sd + o.dz * 3], B = [q.x + o.dx * 2.5, y + (big ? 3.2 : 0.9), q.z + o.dz * 2.5]; let hit = -1, j = 0, t = 0, was = 0; const w = P.hitWall; P.hitWall = function (...a) { was = 1; w.apply(this, a); };
      const t0 = D / sp - 1.2 / sp; ok = 1; T[0] = Math.min(T[0], 0);
      for (let n = 0; n < 60 * (T.at(-1) + 3); n++) { if (hit < 0 && (q.st || q.sw || q.of || was)) hit = t; if (hit < 0) { P.yaw = Math.atan2(o.dx, o.dz); P.r = 0; P.vx = o.dx * sp; P.vz = o.dz * sp; if (h) { P.alt = Math.max(P.alt, h); P.va = Math.max(P.va, 1); } }
        const due = j < T.length && (T[j] < 0 ? t >= t0 - 0.25 + T[j] : hit >= 0 && t - hit >= T[j]); if (due) { await shot(`${p}_${k}_${String(Math.max(0, Math.round((T[j] + 0.2) * 1000))).padStart(5, '0')}`, game == '1' ? null : C, B); j++; } if (j >= T.length) break; g.advance(1 / 60); t += 1 / 60; }
      P.hitWall = w; delete P.hitWall; out.push(`${k}: удар на ${sp} м/с, ${q.st ? 'сломано' : q.of ? 'сдвинуто на ' + q.of.toFixed(2) : 'держится'}, здоровье ${Math.round((1 - P.dmg) * 100)}, кадров ${j}`); for (let n = 0; n < 60; n++) g.advance(1 / 60);
    }
    if (!ok) out.push(k + ': подъезда нет, всего ' + L.length);
  }
  window.requestAnimationFrame = raf; return { ok: true, out };
})();
