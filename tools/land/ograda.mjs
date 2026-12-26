// Ограда новых карт без окна: нет ли секций на асфальте главной и второй дороги, щелей и крутых изломов. node --import ./tools/phys/reg.mjs tools/land/ograda.mjs [трасса …]
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }), documentElement: { classList: { add() {} } } };
const T = await import('three'), { buildTrack, frame } = await import('../../game/sim.js'), { OFF } = await import('../../game/rails.js'), { forkRoad } = await import('../../game/forkroad.js');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['marina', 'arch', 'ozero', 'pereval', 'serpan', 'motel', 'tash', 'fan', 'dry', 'salt'];
for (const id of ids) {
  const trk = buildTrack(id), { N, ds } = trk, F = Array.from({ length: N }, (_, i) => frame(trk, i * ds, {})), bad = [], add = o => o, one = new T.Vector3(1, 1, 1);
  // секции: [начало, конец, номер, чья]
  const S = [], W = i => (i + N) % N;
  for (const sd of [1, -1]) for (let i = 0; i < N; i += 2) { const P = i => { const f = F[W(i)], e = ((sd > 0 ? trk.wl : trk.wr)[W(i)] + OFF.conc) * sd; return [f.x + f.tz * e, f.y, f.z - f.tx * e]; }; S.push([P(i), P(i + 2), i, sd > 0 ? 'слева' : 'справа']); }
  const n0 = S.length;
  if (trk.forks) for (const s of forkRoad({ trk, F, strip() {}, MT: {}, add, at: () => new T.Matrix4() })) { const e = s.m.elements, l = [e[8] * 2, e[10] * 2]; S.push([[e[12] - l[0], e[13], e[14] - l[1]], [e[12] + l[0], e[13], e[14] + l[1]], s.i, 'остров']); }
  // клетки дороги 10 м: в каждой номера точек середины
  const C = new Map(), key = (x, z) => Math.floor(x / 10) + ',' + Math.floor(z / 10); for (let i = 0; i < N; i++) { const k = key(trk.x[i], trk.z[i]); (C.get(k) || C.set(k, []).get(k)).push(i); }
  let road = 0, second = 0, bend = 0, gap = 0, gm = 0, am = 0;
  S.forEach(([a, b, i, q], n) => {
    for (let u = 0; u <= 1; u += 0.25) { const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, z = a[2] + (b[2] - a[2]) * u; let hit = '';
      for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) for (const j of C.get(Math.floor(x / 10) + dx + ',' + (Math.floor(z / 10) + dz)) || []) {
        const ex = x - trk.x[j], ez = z - trk.z[j], al = ex * trk.tx[j] + ez * trk.tz[j]; if (Math.abs(al) > ds / 2 + 0.05) continue; const d = ex * trk.tz[j] - ez * trk.tx[j]; if (Math.abs(trk.y[j] - y) > 4) continue;
        if (Math.abs(d) < 7.5) hit = 'главная'; const K = trk.fk?.[j] && trk.forks[trk.fk[j] - 1]; if (K && Math.abs(d - K.C[j]) < K.w && Math.abs(d) > 7.5 && !(n >= n0 && Math.abs(j - i) > 40)) hit = 'вторая'; }
      if (hit) { hit == 'главная' ? road++ : second++; if (bad.length < 12) bad.push(`${Math.round(i * ds)} м ${q}: секция на дороге (${hit})`); break; } }
    { const j = i, t = [b[0] - a[0], b[2] - a[2]], l = Math.hypot(...t), c = Math.abs(t[0] * trk.tx[j] + t[1] * trk.tz[j]) / l, g = (Math.acos(Math.min(1, c)) * 180) / Math.PI; am = Math.max(am, g); if (g > 35) { bend++; if (bad.length < 12) bad.push(`${Math.round(i * ds)} м ${q}: излом ${g.toFixed(0)}°`); } }
    const r = S[n + 1]; if (r && r[3] === q && q != 'остров') { const g = Math.hypot(r[0][0] - b[0], r[0][2] - b[2]); gm = Math.max(gm, g); if (g > 0.45) { gap++; if (bad.length < 12) bad.push(`${Math.round(i * ds)} м ${q}: щель ${g.toFixed(2)}`); } }
  });
  // въезды: ширина проёма между главной и островом
  const gate = (trk.forks || []).map(K => { const w = k => { const i = (K.I + k) % N; return (K.C[i] * K.sg + K.w).toFixed(1); }; return `${K.nm || K.id}: остров ${Math.round(((K.i1 - K.i0) * ds))} м, въезд ${Math.round(K.i0 * ds)} м, выезд ${Math.round((K.len / ds - K.i1) * ds)} м, край в начале острова ${w(K.i0)}`; });
  console.log(id, 'секций', n0, '+', S.length - n0, 'на главной', road, 'на второй', second, 'изломов', bend, `(до ${am.toFixed(0)}°)`, 'щелей', gap, `(до ${gm.toFixed(2)})`, bad.length ? 'ПЛОХО' : 'чисто'); if (gate.length) console.log('  ', gate.join('; ')); for (const b of bad) console.log('   ', b);
}
