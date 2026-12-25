// Общее для phys.js и physpic.js: найти предмет нужного вида, разогнать на него машину, проверить, где он лежит
export const lab = g => {
  const SO = g.SO, T = g.trk, P = () => g.P, K = SO.KIND, key = k => Object.keys(K).find(n => K[n] === k);
  const all = {}, add = (n, q) => (all[n] ||= []).push(q), seen = new Set();
  for (const L of SO.H.values()) for (const q of L) if (!seen.has(q)) { seen.add(q); add(key(q.k) || 'prop' + (g.PL.PL || []).findIndex(l => l.includes(q.e)), q); }
  for (const S of SO.E?.S || []) S.forEach(s => s.ok || s.k.v > 1e8 ? add(s.id, s) : 0);
  const near = (x, z, r, no) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of SO.H.get((Math.floor(x / 6) + i) * 8192 + Math.floor(z / 6) + j) || []) if (q !== no && !(no?.g && q.g === no.g) && !(no && no.k === K.tyre && q.k === K.tyre) && !q.st && Math.hypot(q.x - x, q.z - z) < r + Math.max(q.a, q.b)) return q; return null; };
  const E = (x, z) => ({ ...SO.edge(x, z) });
  // откуда ехать: прямая без других предметов. fence: под углом 60° с дороги, за оградой: вдоль неё снаружи
  const aim = (q, D) => {
    if (q.i != null) {
      const e = E(q.x, q.z), tx = T.gr ? T.gr.tx[q.i] : T.tx[q.i], tz = T.gr ? T.gr.tz[q.i] : T.tz[q.i];
      if (q.k.v < 1e8 && [-4, -2, 2, 4].some(d => !SO.E.S[q.sd][(q.i + d) >> 1]?.ok || SO.E.S[q.sd][(q.i + d) >> 1].st)) return null; // соседи тоже должны поддаваться
      for (const s of [1, -1]) { const dx = -e.nx * 0.87 + tx * s * 0.5, dz = -e.nz * 0.87 + tz * s * 0.5; let ok = 1; for (let u = 1; u < D && ok; u += 1.5) if (near(q.x - dx * u, q.z - dz * u, 1.4)) ok = 0; if (ok && !SO.H.get(0)?.x) return { x: q.x - dx * D, z: q.z - dz * D, dx, dz, out: 0 }; }
      return null;
    }
    const e = E(q.x, q.z), out = e.a > e.w - 0.3;
    for (let a = 0; a < 16; a++) {
      const w = a * 0.3927, dx = Math.sin(w), dz = Math.cos(w); let ok = 1;
      for (let u = 0; u <= D && ok; u += 1.2) { const x = q.x - dx * u, z = q.z - dz * u, c = E(x, z); if ((u > 1.2 && near(x, z, 1.3, q)) || c.i == null || (c.cut > 0.5 && c.cut < 14)) ok = 0; else if (u < 1.8) continue; else if (out ? u > q.a + 1 && (c.a < c.w + 1.4 || c.a > c.w + SO.E.R[c.sd][c.i] - 0.6) : c.a > c.w - 1.5) ok = 0; }
      // за выбитой оградой едем только вперёд по обочине
      if (ok) return { x: q.x - dx * D, z: q.z - dz * D, dx, dz, out };
    }
    return null;
  };
  // поставить машину: место, направление, скорость, высота
  const put = (x, z, dx, dz, v, alt = 0, out = 0) => {
    const p = P(), e = E(x, z); p.wr = null; p.dmg = 0; p.ghost = 0; p.sh = 0; p.place(e.i * T.ds, 0); p.x = x; p.z = z; p.yaw = Math.atan2(dx, dz); p.vx = dx * v; p.vz = dz * v; p.speed = v; p.r = 0; p.om.fill(v / 0.362); p.arm = []; p.nos = 0;
    p.alt = alt; p.va = alt ? 2.2 : 0; p.air = alt ? 0.3 : 0; p.gh = 0; p.oS = out ? e.sd + 1 : 0; p.brT = 0;
    if (!T.gr) { p.s = e.i * T.ds; const f = p.f; Object.assign(f, { x: T.x[e.i], z: T.z[e.i], y: T.y[e.i], tx: T.tx[e.i], tz: T.tz[e.i], ty: T.ty[e.i], bank: T.bank[e.i], wl: T.wl[e.i], wr: T.wr[e.i], i: e.i, s: p.s }); p.d = (x - f.x) * f.tz - (z - f.z) * f.tx; }
    g.riv.forEach(c => { c.wr = null; c.hid = 1; });
  };
  // таран: держим скорость до касания, потом машина сама по себе. Возвращает, что вышло
  const ram = (q, v, { alt = 0, on, t = 0.5, D } = {}) => {
    const L = D ?? Math.max(5.5, v * 0.2) + (q.i != null ? 2 : 0) + Math.max(q.a, 1), o = aim(q, L); if (!o) return null;
    const p = P(), n0 = SO.n, mine = s => s && (s === q || (q.i != null && s.i != null && s.sd === q.sd && Math.abs(s.i - q.i) < 9)), moved = () => (q.i != null ? Math.max(...[-4, -2, 0, 2, 4].map(d => SO.E.S[q.sd][(q.i + d) >> 1]?.of || 0)) : q.of || 0); SO.ev.length = 0; SO.lq = null; put(o.x, o.z, o.dx, o.dz, v, alt, o.out); const st = () => q.st || q.sw || moved() > 0; let hit = 0, sp = v, v1 = v, k = 0, over = 0;
    const N = Math.ceil((L / v) * 60 + 18);
    for (let i = 0; i < N + t * 60; i++) {
      if (!hit && !q.st && !st()) { p.yaw = Math.atan2(o.dx, o.dz); p.r = 0; p.vx = o.dx * v; p.vz = o.dz * v; if (alt) { p.alt = Math.max(p.alt, alt); p.va = Math.max(p.va, 1); } }
      g.advance(1 / 60); on?.(i); sp = Math.hypot(p.vx, p.vz); if (mine(SO.lq)) hit = 1; if (hit || q.st) { if (!k) v1 = sp; if (++k > t * 60) break; } else if ((p.x - q.x) * o.dx + (p.z - q.z) * o.dz > 5) { over = 1; if (alt) break; }
    }
    return { br: !!q.st, hit, over, v, k: +(v1 / v).toFixed(2), nan: p.x !== p.x || p.dmg !== p.dmg, n: SO.n - n0, of: +moved().toFixed(2), lean: +Math.hypot(q.sw?.x || q.lx || 0, q.sw?.z || q.lz || 0).toFixed(2), d: +(p.d || 0).toFixed(1) };
  };
  // насколько тело ушло под нарисованную землю
  const sink = b => { let m = 1e9; const v = b.p.clone(); for (const p of b.P) { v.copy(p).applyQuaternion(b.q); m = Math.min(m, b.p.y + v.y * b.sq - SO.gnd(b.p.x + v.x, b.p.z + v.z)); } return m; };
  return { SO, T, K, all, near, aim, put, ram, sink, E, key };
};
