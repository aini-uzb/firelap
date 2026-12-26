// Погоня: ты развернулся и едешь против хода трассы (руль и газ через поддельный геймпад). Экипажи обязаны развернуться за тобой. args: "уровни;секунд;снимки 1/0"
(async () => {
  const { g, w, say, bad, yes, end, args } = (await import('./check/qa_lib.js')).qa(), P = g.P, T = P.T; const [lvs = '1 3', sec = 40, pic = 1] = args;
  g.OPT.kc = 0; g.OPT.wet = 0; g.OPT.tr = 1; const raf = window.requestAnimationFrame, i0 = g.CARS.findIndex(c => c.id == 'C'); await g.need(i0); g.pickCar(i0);
  const cv = document.getElementById('gl'), S = document.createElement('canvas'), x = S.getContext('2d'); S.width = 960; S.height = 540; const jpg = {}, V = { a: 0, b: 0, th: 0, br: 0 };
  const pad = { index: 0, connected: true, mapping: 'standard', id: 'test', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; let on = 0; const gp0 = navigator.getGamepads?.bind(navigator);
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => (on ? [pad] : []) });
  const shot = async (k, at, see, f = 58) => { if (!+pic || jpg[k]) return; for (let j = 0; j < 8; j++) { g.draw(); if (at) { g.cam.up.set(0, 1, 0); g.cam.position.set(...at); g.cam.lookAt(...see); g.cam.fov = f; g.cam.clearViewOffset(); g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true); } g.post.first = true; await new Promise(q => setTimeout(q, 0)); } g.draw(); x.drawImage(cv, 0, 0, 960, 540); jpg[k] = S.toDataURL('image/jpeg', 0.88); };
  for (const lv of lvs.split(' ').map(Number)) {
    g.setCur(null); g.OPT.mode = 6; g.OPT.lvl = lv; g.OPT.tod = 0; window.__auto = 0.93; g.start(); g.setCur(null); g.todSet(); window.requestAnimationFrame = () => 0;
    const PO = g.PO, Z = { t: 0, near: 0, alone: 0, am: 0, wr: 0, back: 0, tu: 0, jump: 0 }; let was = 0, w0 = 0; const Q = new Map();
    for (let n = 0; n < (14 + +sec) * 60; n++) {
      if (n == 14 * 60) { on = 1; window.__auto = 0; was = P.dist; }
      if (on) {
        const i = Math.floor((((P.s - 6 - P.speed * 0.5) % T.L) + T.L) % T.L / T.ds) % T.N, back = P.vx * T.tx[i] + P.vz * T.tz[i] < 0 && Math.sin(P.yaw) * T.tx[i] + Math.cos(P.yaw) * T.tz[i] < 0, k = -3; let a = Math.atan2(T.x[i] + T.tz[i] * k - P.x, T.z[i] - T.tx[i] * k - P.z) - P.yaw; a = Math.atan2(Math.sin(a), Math.cos(a));
        const st = Math.max(-1, Math.min(1, a * 2.6 - P.r * 0.12)), v = back ? 36 : 9; pad.axes[0] = -Math.sign(st) * (Math.pow(Math.abs(st), 1 / 1.5) * 0.92 + 0.08); const B = (q, z) => ((pad.buttons[q].value = z), (pad.buttons[q].pressed = z > 0.1)); B(7, P.speed < v ? 0.9 : 0); B(6, P.speed > v + 3 ? 1 : 0);
      }
      if (g.RUN.lives <= 1) g.RUN.lives = 9; g.RUN.left = Math.max(g.RUN.left, 30); g.advance(1 / 60); if (g.st != 'race') continue; if (!on) continue;
      const A = g.riv.filter(c => !c.wr && !c.hid), D = A.map(c => Math.hypot(c.x - P.x, c.z - P.z)), m = Math.min(1e9, ...D); if (P.wr && !w0) Z.wr++; w0 = P.wr; if (P.wr) continue; Z.t += 1 / 60; if (P.fwd < 0 && P.speed > 8) Z.back += 1 / 60; if (m < 25) Z.near += 1 / 60; if (m > 90) Z.am = Math.max(Z.am, (Z.alone += 1 / 60)); else Z.alone = 0;
      for (const c of g.riv) { const q = Q.get(c); if (q && !c.wr && !q[3]) { if (c.uT >= 1 && q[2] < 1) Z.tu++; const mv = Math.hypot(c.x - q[0], c.z - q[1]); if (mv > (Math.max(c.v, c.rv || 0) + 14) / 60 + 0.25 && mv < 8) { if (!(c.ghost > 0) && Math.hypot(c.x - P.x, c.z - P.z) < 120) Z.jump++; say(`  рывок ${mv.toFixed(2)} м на ${Z.t.toFixed(1)} с: s${c.s.toFixed(0)} d${q[4].toFixed(1)}→${c.d.toFixed(1)}, ход ${c.v.toFixed(0)}/${(c.rv || 0).toFixed(0)}, вбок ${c.bv.toFixed(1)}, разворот ${(c.uT || 0).toFixed(2)}, призрак ${(c.ghost || 0).toFixed(1)}, до меня ${Math.hypot(c.x - P.x, c.z - P.z).toFixed(1)} м`); } } Q.set(c, [c.x, c.z, c.uT || 0, c.wr, c.d]); }
      if (+pic) {
        const f = A.find(c => c.uT > 0.35 && c.uT < 0.65 && Math.hypot(c.x - P.x, c.z - P.z) < 90), y = c => (c.y ?? 0) + (c.f?.y ?? 0);
        const gy = c => { const v = g.view?.(c); return v?.root?.position.y ?? c.f.y; };
        if (f) { const j = f.f; await shot(`разворот_${lv}`, [f.x - j.tx * 9 + j.tz * -f.d * 0.4, gy(f) + 3.2, f.z - j.tz * 9 - j.tx * -f.d * 0.4], [f.x, gy(f) + 0.6, f.z]); }
        if (PO.bw && D.filter((d, i) => d < 26 && A[i].uT >= 1).length > 1) { const s = Math.sin(P.yaw), c = Math.cos(P.yaw); await shot(`спереди_${lv}`, [P.x + s * 11 + c * 2, P.f.y + 3, P.z + c * 11 - s * 2], [P.x - s * 6, P.f.y + 0.6, P.z - c * 6]); await shot(`игрок_${lv}`); }
      }
    }
    window.__auto = 0.93; on = 0; window.requestAnimationFrame = raf;
    say(`уровень ${lv}: против хода ${Z.back.toFixed(0)} с из ${Z.t.toFixed(0)}, проехал назад ${Math.round(was - P.dist)} м, рядом ${Math.round(100 * Z.near / Z.t)} % времени, один подряд до ${Z.am.toFixed(1)} с, разворотов экипажей ${Z.tu}, рывков ${Z.jump}, сбит ${Z.wr} раз`);
    yes('проверка и правда ехала назад', Z.back > Z.t * 0.4, Z.back / Z.t); yes('экипажи гонят и против хода трассы', Z.near > Z.t * 0.25, Z.near / Z.t); yes('экипажи развернулись', Z.tu > 0); yes('без рывков', !Z.jump, Z.jump);
  }
  if (gp0) Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: gp0 }); const r = end(); r.jpg = jpg;
  if (!T.land?.id && !args[3]) { window.__args = '5;45;1.05'; const b = await (0, eval)(await (await fetch('check/boss_ryadom.js')).text()); r.ok = r.ok && b.ok; r.out.push('=== дуэль', ...b.out); }
  return r;
})();
