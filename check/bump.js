// Удары машин друг о друга по кадрам и в числах. args: "bu;corner,side,rear,pack,cut"
// corner: угол кормы, side: бортом, rear: ровно в корму, pack: двое соперников между собой, cut: он бьёт меня бортом
(async () => {
  const { g, w, run, say, yes, end, args } = (await import('./check/qa_lib.js')).qa(); window.__noin = 1; window.__auto = 0; g.OPT.kc = 0; g.OPT.rv = 7; g.OPT.laps = 3; g.OPT.wet = 0; g.OPT.lvl = 1; g.OPT.tod = 0;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await w(150); // игра не идёт сама, пока снимаем
  const cv = document.getElementById('gl'), sh = document.createElement('canvas'), x = sh.getContext('2d'); sh.width = 1280; sh.height = 720; sh.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(sh);
  const px = args[0] || 'bu', T = g.trk, H = 1 / 60, P = g.P; let S = 0;
  for (let s = 600; s < T.L - 400; s += 10) { let ok = !T.ramps.some(r => r.s > s - 20 && r.s < s + 260) && !T.inTun?.(s) && !T.inTun?.(s + 60); for (let q = 0; ok && q < 220; q += 4) if (Math.abs(T.k[Math.floor(((s + q) % T.L) / T.ds) % T.N]) > 0.002) ok = 0; if (ok) { S = s; break; } }
  say('прямая с ' + S);
  const put = (o, s, d, sp) => { o.place(s, d); if (o === P) { o.vx = o.f.tx * sp; o.vz = o.f.tz * sp; o.speed = sp; o.om.fill(sp / 0.362); o.gear = 4; } else { o.v = o.speed = sp; o.vx = o.f.tx * sp; o.vz = o.f.tz * sp; } o.dmg = 0; o.ghost = 0; };
  const shot = async (c, n) => { const s = Math.sin(c.yaw0), k = Math.cos(c.yaw0), y = T.gy ? T.gy(c.x, c.z) : c.f.y, C = g.cam, f0 = C.fov; C.position.set(c.x - s * 6 + k * 5.5, y + 3.8, c.z - k * 6 - s * 5.5); C.up.set(0, 1, 0); C.lookAt(c.x + s * 0.5, y + 0.5, c.z + k * 0.5); C.fov = 50; C.updateProjectionMatrix(); C.updateMatrixWorld(); for (let i = 0; i < 5; i++) { g.post.first = true; g.draw(); } const q = Math.min(cv.width / 1280, cv.height / 720); x.drawImage(cv, (cv.width - 1280 * q) / 2, (cv.height - 720 * q) / 2, 1280 * q, 720 * q, 0, 0, 1280, 720); await snap(`check/shots/${px}_${n}.png`); C.fov = f0; C.updateProjectionMatrix(); };
  for (const m of (args[1] || 'corner,side,rear,pack,cut').split(',')) {
    g.OPT.mode = 0; g.setCur(null); g.start(); for (let i = 0; i < 900 && g.st != 'race'; i++) g.advance(H); for (let i = 0; i < 60; i++) g.advance(H);
    g.riv.forEach((c, i) => { c.place(S - 900 - 30 * i, 0); c.arm = []; }); g.PL.cars.length = 0; const c = g.riv[0], b = g.riv[1];
    if (m == 'corner') { put(P, S, 1.2, 45); put(c, S + 4.9, 0, 40.5); } else if (m == 'side' || m == 'cut') { put(P, S - 0.9, 2.2, 45); put(c, S, 0, 45); if (m == 'side') { P.vx -= P.f.tz * 6; P.vz += P.f.tx * 6; } else c.bv = 7; } else if (m == 'rear') { put(P, S, 0, 45); put(c, S + 5, 0, 41); } else { put(P, S - 30, 0, 45); put(c, S - 0.6, 1.3, 45); put(b, S, -1.2, 45); c.bv = -7; }
    const who = m == 'cut' ? P : m == 'pack' ? b : c, h0 = Math.atan2(P.f.tx, P.f.tz); who.yaw0 = h0; const v0 = [P.speed, who.speed].map(v => Math.round(v * 3.6)); let yo = 0, ym = 0, n = 0, back = 0, t1 = 0;
    const an = o => { const a = o.yaw - Math.atan2(o.f.tx, o.f.tz); return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 57.3; };
    for (let i = 0; i < 96; i++) { g.advance(H); if (an(who) > yo) { yo = an(who); t1 = i; } ym = Math.max(ym, an(P)); if (i - t1 > 8 && !back && an(who) < 2) back = i * H; who.yaw0 = h0; if ([3, 9, 16, 26, 44].includes(i)) await shot(who, m + n++); }
    say(`${m}: до ${v0} км/ч, после ${Math.round(P.speed * 3.6)} и ${Math.round(who.speed * 3.6)}; его развернуло на ${yo.toFixed(1)}°, меня ${ym.toFixed(1)}°, выровнялся через ${back.toFixed(2)} с; разбит: ${!!who.wr}`);
    yes(m + ': числа целые', [P.x, P.z, P.speed, c.x, c.z, c.v, c.ys, c.heave, b.heave].every(Number.isFinite)); for (let i = 0; i < 60; i++) g.advance(H); yes(m + ': потом едет ровно', who.wr || an(who) < 7, an(who));
  }
  sh.remove(); window.requestAnimationFrame = raf; return end();
})();
