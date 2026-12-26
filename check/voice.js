// Комментатор: все записи читаются, за гонку автопилота фразы не налезают друг на друга, не повторяются подряд и звучат по делу. args: "секунд гонки"
(async () => {
  const g = __g, VO = g.VO, out = [], bad = [], w = t => new Promise(q => setTimeout(q, t)), MAP = (await import('./voicemap.js')).default;
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true)); window.__noin = 1; window.__auto = 0.93;
  const X = new OfflineAudioContext(1, 48000, 48000), D = {}; let n = 0, sum = 0;
  for (const k in MAP) for (let i = 0; i < MAP[k]; i++) {
    const r = await fetch(`assets/voice/${k}_${i}.ogg`); if (!r.ok) { bad.push('нет записи ' + k + '_' + i); continue; }
    const b = await X.decodeAudioData(await r.arrayBuffer()), a = b.getChannelData(0); let e = 0, p = 0; for (const v of a) { e += v * v; p = Math.max(p, Math.abs(v)); }
    D[k + '_' + i] = b.duration; n++; sum += b.duration; const rms = 20 * Math.log10(Math.sqrt(e / a.length)); if (b.duration < 0.5 || b.duration > (/^m\d/.test(k) ? 5.6 : 4.6) || rms < -26 || rms > -10 || p > 1.01) bad.push(`${k}_${i}: ${b.duration.toFixed(1)} с, громкость ${rms.toFixed(0)} дБ, пик ${p.toFixed(2)}`);
  }
  out.push(`записей ${n}, всего ${sum.toFixed(0)} с`);
  for (let i = 0; i < 60 && !(g.snd.ctx && g.snd.ready); i++) { g.snd.start?.(); await w(200); }
  out.push('звук готов: ' + !!g.snd.ready);
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; await w(150);
  for (const [mode, laps] of [[0, 1], [6, 1]]) {
    VO.log = []; g.setCur(null); g.OPT.mode = mode; g.OPT.laps = laps; g.pickCar(0); g.start(); const S = +(window.__args || 150);
    for (let i = 0; i < S * 60 && g.st != 'finish'; i++) { g.advance(1 / 60); if (i % 30 == 0) await w(0); }
    if (g.st != 'finish') { const L = g.trk.L; if (mode == 0) { g.P.place(L - 700, 0); g.P.lapN = 1; g.P.vx = Math.sin(g.P.yaw) * 45; g.P.vz = Math.cos(g.P.yaw) * 45; for (let i = 0; i < 40 * 60 && g.st != 'finish'; i++) { g.advance(1 / 60); if (i % 30 == 0) await w(0); } } }
    for (let i = 0; i < 180; i++) g.advance(1 / 60);
    const T = VO.log; out.push(`режим ${g.MODES[mode].id}, итог ${g.st}: ` + T.map(q => q.join(' ')).join(', '));
    if (T.length < 4) bad.push('почти молчит: ' + T.length);
    for (let i = 1; i < T.length; i++) { if (T[i][1] == T[i - 1][1]) bad.push('повтор подряд ' + T[i][1]); if (T[i][0] < T[i - 1][0] + 0.9) bad.push(`слишком часто: ${T[i - 1]} и ${T[i]}`); }
    dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); await w(50); document.getElementById('tomenu')?.click(); await w(400);
  }
  VO.log = null; window.requestAnimationFrame = raf;
  return { ok: !bad.length, out, плохо: bad };
})();
