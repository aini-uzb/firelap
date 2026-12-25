// Эффекты по времени: ряд это один случай, столбцы это миллисекунды после выстрела или удара. Случаи одинаковые, чтобы сравнивать «до» и «после».
// args: "приставка;время суток;случаи через запятую;миллисекунды через запятую;столбцов на листе;m0..m2 вид (0 из-за машины, 1 сбоку от цели)"
// Случаи: 0f..14f способность вперёд, 0b..14b назад (камера смотрит назад), h0..h14 попадание крупно, k0..k14 гибель от способности,
// me1 в тебя, mh0..mh15 удар по твоей машине, md0..md15 твоя гибель, dr дракон сбоку, drf дракон в лицо, sh щит держит удар, boom, mine, nos1, nos2, nosb, drift, rail, belly, land, pick, road, roadc значки вблизи, zone wall oil mine1 hole поле боя вблизи, kc0..kc13 показ гибели, gun соперник стреляет
(async () => {
  const g = __g, [p, tod, list, ms, cols] = (window.__args || 'fx;0;0f,1f;0,80,160,300,600;5').split(';'), out = [], cv = document.getElementById('gl');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.95;
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
  await new Promise(q => setTimeout(q, 120));
  const T_ = (ms || '0,80,160,300,600').split(',').map(Number), NC = +(cols || 5), cw = Math.floor(1920 / NC), ch = Math.round((cw * 9) / 16), NR = Math.floor(1080 / ch);
  const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = 1920; S.height = 1080;
  S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;background:#111'; document.body.append(S);
  const T = g.trk, L = T.L, C = g.cam;
  let row = 0, page = 0;
  const save = async () => { if (!row) return; await snap(`check/shots/${p}_${tod}_${page++}.jpg`); x.fillStyle = '#111'; x.fillRect(0, 0, 1920, 1080); row = 0; };
  let items = 0;
  const step = () => { if (!items) for (const e of g.AR.items) e.off = 9; g.riv.forEach(c => { c.arm = []; c.fcd = 99; c.rgT = 99; }); g.advance(1 / 60); };
  const run = (n, f) => { for (let i = 0; i < n; i++) { f?.(i); step(); g.draw(); } };
  // ровный участок без трамплинов: свой для каждого случая, чтобы фон был разный, но всегда одинаковый при повторе
  const near = (s, a) => T.ramps.some(r => { const q = r.s - s; return q > -60 && q < a; });
  // без крыши над дорогой и без въезда сквозь дом: иначе за стеной ничего не видно
  const open = s => { for (let q = -20; q < 160; q += 12) { const i = Math.round((((s + q) % L) + L) % L / T.ds) % T.N; if (T.gr?.ceil && T.gr.ceil(T.x[i], T.z[i]) < 15.5) return false; } return !(T.dia || []).some(D => D.s0 - s > -120 && D.s0 - s < 200); };
  const flat = s0 => { for (let s = s0; s < s0 + 2400; s += 10) { const i = Math.round((s % L) / T.ds) % T.N; if (Math.abs(T.k[i]) < 2e-3 && Math.abs(T.k[(i + 40) % T.N]) < 3e-3 && !near(s % L, 180) && !/tunnel/.test(T.gr?.zAt?.(i) || '') && open(s % L)) return s % L; } return s0; };
  const put = (s, d, v, R = []) => {
    const P = g.P, A = g.AR; P.wr = null; P.dmg = 0; P.ghost = P.sh = P.emp = P.fan = P.icy = P.com = P.ics = 0; P.nx = 0; P.nos = 1; P.place(s, d); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.arm = []; P.gear = 4; P.om.fill(v / 0.362);
    for (const k of ['shots', 'q', 'mines', 'waves', 'zones', 'ice', 'holes', 'beams', 'walls', 'fx', 'fly']) if (A[k]) A[k].length = 0; g.VX?.reset?.();
    g.riv.forEach((c, i) => { const [a, b] = R[i] || [700 + i * 40, 0]; c.wr = null; c.out = c.hid = 0; c.dmg = 0; c.sh = c.ghost = c.emp = c.fan = c.com = 0; c.place(s + a, b); c.v = v; c.arm = []; c.fcd = 99; c.rgT = 99; });
    g.cc.init = 0; g.post.first = true; g.key.KeyB = 0; window.__nos = 0; window.__auto = 0.95;
  };
  // съёмка ряда: c(ms) может поставить свою камеру
  const film = async (name, view, times = T_) => {
    let t = 0;
    for (let i = 0; i < times.length; i++) {
      while (t < times[i] - 1) { step(); t += 1000 / 60; g.draw(); }
      const own = view && view(), c0 = [C.position.clone(), C.quaternion.clone(), C.fov];
      if (own) { C.position.set(...own[0]); C.up.set(0, 1, 0); C.lookAt(...own[1]); C.fov = own[2] || 46; C.updateProjectionMatrix(); C.updateMatrixWorld(); g.post.first = true; }
      g.draw();
      const k = Math.min(cv.width / 16, cv.height / 9), w = k * 16, h = k * 9, X = (i % NC) * cw, Y = (row + Math.floor(i / NC)) * ch;
      x.drawImage(cv, (cv.width - w) / 2, (cv.height - h) / 2, w, h, X, Y, cw, ch);
      x.font = '600 14px sans-serif'; x.fillStyle = '#000a'; x.fillRect(X, Y, 118, 20); x.fillStyle = '#fff'; x.fillText(name + '  ' + times[i] + ' мс', X + 5, Y + 15);
      if (own) { C.position.copy(c0[0]); C.quaternion.copy(c0[1]); C.fov = c0[2]; C.updateProjectionMatrix(); C.updateMatrixWorld(); }
    }
    row += Math.ceil(times.length / NC); if (row + Math.ceil(times.length / NC) > NR) await save();
  };
  // сбоку от машины c: видно и полёт, и удар
  const side = (c, a = -9, b = 6, h = 2.6, fov = 52) => () => { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), q = c.wr ? c.wr.p : [c.x, g.AR.hk.y(c), c.z], y = c.wr ? c.wr.g : q[1]; return [[q[0] + s * a + k * b, y + h, q[2] + k * a - s * b], [q[0], y + 1, q[2]], fov]; };
  const SP = (k, z) => flat((900 + k * 560 + (z || 0)) % (L - 1800));
  const one = async n => {
    let m; const P = g.P;
    if ((m = n.match(/^(\d+)([fb])$/))) {
      const k = +m[1], b = m[2] == 'b', back = b; // E у всех вперёд, X у всех назад
      put(SP(k), 0.6, 44, back ? [[-17, -1.4], [-30, 2.4], [70, 0]] : [[k == 7 ? 70 : 30, -1.4], [k == 7 ? 95 : 46, 2.6], [-40, 0]]);
      if (back) g.key.KeyB = 1;
      run(40); g.riv[0].dmg = 0; P.arm = [k]; P.ghost = 0; if (k == 3) { P.dmg = 0.6; g.AR.give(P, 3); g.AR.hk.took(P, 3, {}); } else g.AR.fire(P, b ? 1 : 0);
      return film(n + ' ' + NM[k], k ? null : () => { if (k == 0 && !b && P.arm.length) { P.sct = 0; g.AR.fire(P, 0); } });
    }
    if ((m = n.match(/^h(\d+)$/))) {
      const k = +m[1], c = g.riv[0]; put(SP(k, 200), 0.6, 44, [[26, 0.6]]); run(20); c.dmg = 0;
      // удар чуть сбоку: видно и клевок, и крен. Волна и воронка бьют своими правилами
      const a = c.yaw + (k == 6 ? 1.2 : k == 12 ? 0.8 : 0.35), nx = Math.sin(a), nz = Math.cos(a);
      if (k == 6) g.AR.hk.wave(c, P, nx, nz, 0.8); else if (k == 8) g.AR.hk.holeHit(c, { c: P, x: c.x - nx * 3, z: c.z - nz * 3 });
      else g.AR.hk.hit(c, k == 11 || k == 13 ? 0 : k == 12 || k == 15 ? 1 : k == 14 ? 2 : k, P, { x: c.x - nx * 1.8, y: g.AR.hk.y(c) + 0.6, z: c.z - nz * 1.8, h: a, k, vk: k, dm: 0.4 });
      return film(n + ' ' + NM[k], side(c));
    }
    if ((m = n.match(/^k(\d+)$/))) {
      const k = +m[1], c = g.riv[0]; g.OPT.kc = 0; put(SP(k, 300), 0.6, 40, [[24, -0.8], [34, 3.4]]); run(20); g.wreckCar(c, 5, [3, 2, 1], 1, k); const r = film(n + ' ' + NM[k], null); await r; g.OPT.kc = 1; return;
    }
    const C1 = g.riv[0], y = () => g.AR.hk.y(P);
    if (n == 'me1') { put(SP(3), 0, 44, [[-30, 0]]); run(20); P.arm = []; g.AR.hk.hit(P, 1, C1, { x: P.x - Math.sin(P.yaw) * 2, y: y() + 0.6, z: P.z - Math.cos(P.yaw) * 2, h: P.yaw, k: 1 }); return film('таран в тебя'); }
    if (n == 'me2') { put(SP(3), 0, 44, [[-30, 0]]); run(20); g.AR.hk.hit(P, 2, C1, { x: P.x - Math.sin(P.yaw) * 2, y: y() + 0.6, z: P.z - Math.cos(P.yaw) * 2, h: P.yaw, k: 2 }); return film('разряд в тебя'); }
    if (n == 'sh') { put(SP(5), 0, 44, [[30, 0]]); run(16); C1.sh = 5; C1.shT = 1; P.arm = [1]; g.AR.fire(P, 0); run(8); return film('удар в щит'); }
    if (n == 'boom') { put(SP(1, 120), 0, 44, [[34, 1.5]]); run(20); g.boom(C1.x, g.AR.hk.y(C1), C1.z, C1.vx * 0.7, C1.vz * 0.7); g.blast(C1.x, g.AR.hk.y(C1), C1.z, 15, 1); return film('взрыв'); }
    if (n == 'boomS') { put(SP(1, 120), 0, 0.1, [[26, 1.5]]); window.__auto = 0; C1.v = 0; run(12, () => { P.vx = P.vz = 0; C1.v = 0; }); C1.hid = 1; g.boom(C1.x, g.AR.hk.y(C1), C1.z, 0, 0); g.blast(C1.x, g.AR.hk.y(C1), C1.z, 15, 1); const v = () => { P.vx = P.vz = 0; return null; }; await film('взрыв стоя', v); window.__auto = 0.95; C1.hid = 0; return; }
    if (n == 'mine') { put(SP(4, 100), 0, 44, [[22, 0]]); run(20); const f = C1; g.AR.mines.push({ c: P, x: f.x + Math.sin(f.yaw) * 5, z: f.z + Math.cos(f.yaw) * 5, y: g.AR.hk.y(f) + 0.32, s: f.s, vx: 0, vz: 0, vy: 0, l: 60, a: 0, own: 3, r: 0, fl: 0 }); return film('мина бьёт'); }
    if (n == 'nos1' || n == 'nos2') { put(SP(2, 150), 0, 40, [[30, -3]]); run(20); window.__nos = n == 'nos2' ? 2 : 1; await film(n == 'nos2' ? 'нитро x2' : 'нитро'); window.__nos = 0; run(20); return; }
    if (n == 'nosb') { put(SP(2, 150), 0, 40, []); run(20); window.__nos = 2; await film('нитро x2 сбоку', side(P, -5.4, 3.4, 1.3, 50)); window.__nos = 0; run(20); return; }
    if (n == 'drift') { put(SP(6), -3, 34, []); run(10); window.__auto = 0; for (const k of ['ArrowUp', 'ArrowLeft', 'Space']) g.key[k] = 1; run(34); await film('занос'); for (const k of ['ArrowUp', 'ArrowLeft', 'Space']) g.key[k] = 0; window.__auto = 0.95; return; }
    if (n == 'driftb') { put(SP(6), -3, 34, []); run(10); window.__auto = 0; for (const k of ['ArrowUp', 'ArrowLeft', 'Space']) g.key[k] = 1; run(34); await film('занос сбоку', side(P, -6.5, -4, 1.4, 52)); for (const k of ['ArrowUp', 'ArrowLeft', 'Space']) g.key[k] = 0; window.__auto = 0.95; return; }
    if (n == 'rail') { put(SP(7), 11, 40, []); window.__auto = 0; const a = P.yaw + 0.16; for (let i = 0; i < 90 && !(P.scr0 > 5); i++) { P.yaw = a; P.vx = Math.sin(a) * 40; P.vz = Math.cos(a) * 40; step(); g.draw(); } const v = side(P, -7, -5, 2, 54); await film('борт', () => { P.yaw = a - 0.1; P.vx = Math.sin(a) * 38; P.vz = Math.cos(a) * 38; return v(); }); window.__auto = 0.95; return; }
    if (n == 'belly') { put(SP(8), 0, 46, []); run(10); const V = g.pv; let q = 0.05; Object.defineProperty(V, 'scrp', { get: () => q, set() {}, configurable: true }); run(8); await film('днище', side(P, -7, -4, 1.6, 52)); delete V.scrp; V.scrp = 0; return; }
    if (n == 'land') { const r = T.ramps.find(r => r.t == 0) || T.ramps[0]; put(r.s - 60, r.d, 46); window.__auto = 0; let up = 0; for (let i = 0; i < 400; i++) { if (!up) { const j = Math.round((((P.s % L) + L) % L) / T.ds) % T.N; P.yaw = Math.atan2(T.tx[j], T.tz[j]) + (r.d - P.d) * 0.02; P.vx = Math.sin(P.yaw) * 46; P.vz = Math.cos(P.yaw) * 46; } if (P.air > 0.3) up = 1; step(); g.draw(); if (up && P.air == 0) break; } await film('посадка'); window.__auto = 0.95; return; }
    if (n == 'pick') { items = 1; for (const q of g.AR.items) q.off = 0; const e = g.AR.items.find(e => e.s > 1200 && e.k < 0 && !near(e.s - 60, 120)); e.off = 0; e.on = 9; e.t = 1; put(e.s - 22, e.d, 40, []); for (let i = 0; i < 60 && !(e.off > 0); i++) { run(1); } await film('подбор'); items = 0; return; }
    if (n == 'road' || n == 'roadc') { items = 1; const it = g.AR.items.filter(e => e.k < 0); const n3 = it.filter(e => it.filter(q => q.g == e.g).length == 3); for (let q = 0; q < 5; q++) { const e = n3[q * 3 + 3] || n3[0]; const R = g.AR.items.filter(z => z.g == e.g); R.forEach((z, i) => { z.t = [0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 3][(q * 3 + i) % 15]; z.off = 0; z.on = 9; }); put(e.s - (n == 'road' ? 14 : 4.5), 0, n == 'road' ? 10 : 2, []); g.riv.forEach(c => (c.hid = 1)); run(4); await film('значки', null, [0]); row--; const X = q * cw; x.drawImage(S, 0, row * ch, cw, ch, X, row * ch, cw, ch); g.riv.forEach(c => (c.hid = 0)); } row++; items = 0; return; }
    if (n == 'roadf') { items = 1; for (const q of g.AR.items) q.off = 0; const e = g.AR.items.find(e => e.s > 1000 && e.k < 0 && !near(e.s - 100, 200)); put(e.s - 75, 0, 30, []); run(6); await film('значки издали'); items = 0; return; }
    if (n == 'gun') { put(SP(9), 0, 44, [[18, -3], [30, 2]]); run(20); C1.arm = [0]; g.AR.fire(C1, 1, P); return film('очередь в тебя'); }
    // то, что лежит и стоит на дороге, вблизи: круг грозы, заслон, лужи, мина, воронка в 14 м впереди
    if (/^(zone|wall|oil|mine1|hole)$/.test(n)) {
      put(SP(5, 60), 0.4, 8, [[60, -6]]); run(16); const A = g.AR, c = C1, f = i => { const j = Math.round((((P.s + i) % L) + L) % L / T.ds) % T.N; return { x: T.x[j], z: T.z[j], tx: T.tx[j], tz: T.tz[j], s: j * T.ds }; };
      const q = f(14), y0 = T.gy ? T.gy(q.x, q.z) : T.y[0];
      if (n == 'zone') A.addZones(c, [q.x, q.z, q.s, 0]);
      if (n == 'wall') A.walls.push({ c, vis: 1, t: 0, L: 9, s: q.s, d: 0, w: 6.8, own: 9, did: new Set([P]), x: q.x, z: q.z, tx: q.tx, tz: q.tz, y: y0 });
      if (n == 'oil') for (const i of [6, 11, 16]) { const e = f(i); A.ice.push({ c, x: e.x + e.tz * (i % 2 ? 1.6 : -1.4), z: e.z - e.tx * (i % 2 ? 1.6 : -1.4), y: T.gy ? T.gy(e.x, e.z) : y0, s: e.s, d: 0, r: 4.3, t: 0, L: 9, own: 9, did: new Set([P]), a: i, h: 0.4 }); }
      if (n == 'mine1') { const e = f(6); A.mines.push({ c, x: e.x + e.tz * 2, z: e.z - e.tx * 2, y: (T.gy ? T.gy(e.x, e.z) : y0) + 0.32, s: e.s, vx: 0, vz: 0, vy: 0, l: 60, a: 9, own: 9, r: 0, fl: 0 }); }
      if (n == 'hole') { A.holes.push({ c: P, s0: q.s, s: q.s, d0: 0, d1: 0, d: 0, rng: 0, t0: 0.01, x: q.x, y: y0, z: q.z, t: 0, L: 2.7, R: 31, g: 0, on: 0, sw: 1, did: new Set(), h: 0.3 }); }
      window.__auto = 0; await film({ zone: 'круг грозы', wall: 'сетка', oil: 'масло', mine1: 'мина', hole: 'воронка' }[n], () => { P.vx *= 0.7; P.vz *= 0.7; return null; }); window.__auto = 0.95; return;
    }
    // показ гибели: сбил способностью, камера ушла к сопернику
    if ((m = n.match(/^kc(\d+)$/))) { const k = +m[1]; put(SP(k, 400), 0.6, 42, k == 6 ? [[13, -1], [60, 3]] : [[34, -1], [60, 3]]); run(30); C1.dmg = 0.95; P.arm = [k]; P.ghost = 0; g.AR.fire(P, 0); for (let i = 0; i < 90 && !g.KC; i++) { step(); g.draw(); } await film('показ: ' + NM[k]); for (let i = 0; i < 400 && g.KC; i++) step(); return; }
    if (n == 'dr' || n == 'drf') { put(SP(3, 300), 0.4, 30, [[90, 0], [150, 2]]); run(20); P.arm = [15]; P.ghost = 0; g.AR.fire(P, 0); const D = () => g.AR.drg[0]; await film(n == 'dr' ? 'дракон сбоку' : 'дракон в лицо', () => { const d = D(); if (!d) return null; const s = Math.sin(d.h), k = Math.cos(d.h), [a, b, h] = n == 'dr' ? [-3, 9, 1.4] : [6.5, 2.6, 0.4]; return [[d.x + s * a + k * b, d.y + h, d.z + k * a - s * b], n == 'dr' ? [d.x - s * 5, d.y, d.z - k * 5] : [d.x - s * 1, d.y, d.z - k * 1], n == 'dr' ? 62 : 50]; }); return; }
    // удар по твоей машине (mh) и твоя гибель (md): своя камера игры
    if ((m = n.match(/^m([hd])(\d+)$/))) {
      const k = +m[2], H = g.AR.hk; put(SP(k, 500), 0.4, 44, [[-24, 1]]); run(24); P.dmg = m[1] == 'd' ? 0.99 : 0; P.ghost = 0;
      const a = P.yaw + (k == 6 ? 1.3 : k == 12 ? 0.8 : 0.3), nx = Math.sin(a), nz = Math.cos(a);
      if (k == 6) { H.wave(P, C1, nx, nz, 0.9); if (m[1] == 'd') g.crashMe(nx * 5, nz * 5, 1, 'Орлов', 6); } else if (k == 8) H.holeHit(P, { c: C1, x: P.x - nx * 3, z: P.z - nz * 3 });
      else H.hit(P, k == 11 || k == 13 ? 0 : k == 12 || k == 15 ? 1 : k == 14 ? 2 : k, C1, { x: P.x - nx * 1.8, y: H.y(P) + 0.6, z: P.z - nz * 1.8, h: a, k, vk: k, dm: 1 });
      if (m[1] == 'd' && !P.wr) g.crashMe(nx * 5, nz * 5, 1, 'Орлов', k);
      return film((m[1] == 'd' ? 'твоя гибель: ' : 'в тебя: ') + NM[k]);
    }
    out.push('нет случая ' + n);
  };
  const NM = ['Очередь', 'Таран', 'Разряд', 'Аптечка', 'Мина', 'Щит', 'Волна', 'Гроза', 'Воронка', 'Фантом', 'Масло', 'Рой', 'Комета', 'Луч', 'Сетка', 'Дракон'];
  g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 3; g.OPT.tod = +tod; g.pickCar(0); g.start(); g.setCur(null); g.todSet();
  for (let i = 0; i < 60 * 12 && (g.st != "race" || i < 60 * 9); i++) g.advance(1 / 60);
  for (const n of list.split(',')) {
    let sd = 77; const rnd = Math.random; Math.random = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
    try { await one(n); } catch (e) { out.push(n + ': ' + e.message + ' ' + (e.stack || '').split('\n')[1]); }
    Math.random = rnd; g.key.KeyB = 0;
  }
  await save();
  S.remove(); window.requestAnimationFrame = raf;
  return { ok: !out.length, out };
})();
