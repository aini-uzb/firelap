// Звуки для вступления: движок звука игры считает мотор, взрывы, залпы и удары в память. Пишет check/film/s_<имя>.wav, сводит их tools/film/trail.py. args: начала имён через запятую, пусто все
(async () => {
  const only = (window.__args || '').split(',').filter(Boolean);
  const { Sound } = await import('game://play/sound.js'), sfx = await (await fetch('game://play/assets/sfx.json')).json(), out = [], bad = [], sr = 48000, F = [], EB = {}; let B = null;
  const P0 = { speed: 0, rpm: 1100, thr: 0, gear: 3, brk: 0, shiftT: 0, air: 0, nosOn: false, nosM: 0, surf: [0, 0], slipR: 0, slipF: 0, lock: 0, spin: 0, s: 0, vx: 0, vz: 0 }, X0 = { city: true, mat: 'conc', surf: '', wall: 30, zone: 'hwy', scr: 0, side: 1, tun: false }, CAM = { x: 0, z: 0, rx: 1, rz: 0 };
  const wav = async (n, b) => {
    const N = b.length, u = new Uint8Array(44 + N * 4), d = new DataView(u.buffer), w = (o, t) => [...t].forEach((c, i) => (u[o + i] = c.charCodeAt(0))), L = b.getChannelData(0), R = b.getChannelData(1); w(0, 'RIFF'); d.setUint32(4, 36 + N * 4, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 2, true); d.setUint32(24, sr, true); d.setUint32(28, sr * 4, true); d.setUint16(32, 4, true); d.setUint16(34, 16, true); w(36, 'data'); d.setUint32(40, N * 4, true);
    for (let i = 0; i < N; i++) { d.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); d.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
    for (let o = 0; o < u.length; o += 6e6) { let t = ''; const q = u.subarray(o, o + 6e6); for (let k = 0; k < q.length; k += 32768) t += String.fromCharCode(...q.subarray(k, k + 32768)); window.__raw = btoa(t); await snap(`file:film/s_${n}.wav`); }
  };
  async function run(name, p, x, ev, o = {}) {
    if (only.length && B && !only.some(q => name.startsWith(q))) return;
    const T = (o.T || 2.4) + 0.8, c = new OfflineAudioContext(2, T * sr, sr), S = new Sound(); S.kind = o.car || 'C'; S.eb = EB; S.cam = CAM;
    if (B) { S.b = { ...B.b }; S.vn = B.vn; S.ln = B.ln; S.foley = () => F.forEach(f => S.addF(...f)); } else { S.pack = { ...sfx[0] }; const w = S.addF.bind(S); S.addF = (...f) => { F.push(f); w(...f); }; }
    S.start(c); if (B) for (const k in S.lp) S.lp[k]();
    if (!B) { const n = Object.keys(sfx[0]).length - 1 + F.filter(f => !/^L_/.test(f[0])).length; for (let i = 0; i < 800 && Object.keys(S.b).length < n; i++) await new Promise(q => setTimeout(q, 25)); B = { b: { ...S.b }, vn: S.vn, ln: S.ln }; }
    if (o.solo) S.eg.disconnect();
    const P = { ...P0, ...p }, st = 1 / 60, X = { ...X0, ...x };
    for (let k = 1; k * st < T - 0.02; k++) c.suspend(k * st).then(() => { try { P.s += P.speed * st; o.step?.(S, X, k * st - 0.8, st, P); S.update(P, [], CAM, false, o.live ?? true, X); if (ev && k == Math.round(0.8 / st)) ev(S, X, P); } catch (e) { if (!bad.some(q => q.startsWith(name))) bad.push(name + ': ' + (e.stack || e).slice(0, 300)); } c.resume(); });
    const b = await c.startRendering(), i0 = (0.8 * sr) | 0, cut = new AudioBuffer({ length: b.length - i0, numberOfChannels: 2, sampleRate: sr }); let pk = 0;
    for (const i of [0, 1]) { const a = b.getChannelData(i).subarray(i0); cut.copyToChannel(a, i); for (const v of a) pk = Math.max(pk, Math.abs(v)); } await wav(name, cut); out.push(`${name} ${(T - 0.8).toFixed(1)} с, пик ${pk.toFixed(2)}`); if (!(pk > 0.01)) bad.push('тишина ' + name);
  }
  { const S = __g.snd, t = performance.now(); S.start(); while (performance.now() - t < 25000 && !(S.b.f_chirp1 && S.L.L_grav)) await new Promise(q => setTimeout(q, 50)); }
  const curve = (L, t) => { let i = 0; while (i < L.length - 1 && t > L[i + 1][0]) i++; const a = L[i], b = L[Math.min(i + 1, L.length - 1)]; return b === a ? a[1] : a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))); };
  // мотор просыпается: холостые, две перегазовки, набор до отсечки
  const rev = [[0, 900], [0.35, 1000], [0.55, 4200], [0.95, 1500], [1.25, 5600], [1.75, 1900], [2.1, 3000], [3.5, 8600]], gas = [[0, 0], [0.34, 0], [0.36, 1], [0.56, 1], [0.58, 0], [1.0, 0], [1.02, 1], [1.26, 1], [1.28, 0], [1.9, 0], [1.95, 1], [3.5, 1]];
  for (const [n, car] of [['rev_v12', 'L'], ['rev_v8', 'C']]) await run(n, {}, {}, null, { T: 3.7, car, step: (S, X, t, dt, P) => { P.rpm = curve(rev, t); P.thr = curve(gas, t); } });
  // длинный разгон с переключениями под быстрый монтаж
  for (const [n, car] of [['run_v12', 'L'], ['run_w16', 'W'], ['run_v8', 'G']]) await run(n, { speed: 55 }, {}, null, { T: 4, car, step: (S, X, t, dt, P) => { const q = (t + 1) % 1.05; P.rpm = 5200 + 3400 * q; P.thr = q < 0.06 ? 0 : 1; P.gear = 3 + Math.floor((t + 1) / 1.05); P.nosOn = t > 1.4; P.nosM = 2; } });
  for (const [k, n] of [[0, 'gun'], [1, 'ball'], [11, 'swarm'], [12, 'comet'], [15, 'dragon'], [2, 'zap']]) { await run('arm_' + n, {}, {}, S => S.arm(k, 0.9), { solo: 1, T: 2.6 }); await run('hit_' + n, {}, {}, S => S.hitS(k, 0.9), { solo: 1, T: 2.4 }); }
  await run('boom', {}, {}, S => S.boom(1), { solo: 1, T: 5 }); await run('boom_far', {}, {}, S => S.boom(1, { x: 20, z: -40 }), { solo: 1, T: 4 });
  for (const m of ['metal', 'glass']) await run('wall_' + m, { speed: 12 }, { mat: m }, S => S.wall(20, m, 1, m == 'glass'), { solo: 1, T: 2 });
  await run('land', { speed: 30 }, {}, S => S.land(10, 0, 1.4), { solo: 1, T: 1.6 }); await run('skid', { speed: 40, rpm: 6000, thr: 1, slipR: 0.3 }, {}, null, { solo: 1, T: 2 });
  for (const [k, v0] of [[0, 142], [1, 84], [15, 70]]) { const p = { k: k > 2 ? 0 : k, vk: k, x: -5, z: 0, h: Math.PI, v: v0 }; await run('fly_' + k, { speed: 40, vz: -40 }, { AR: { on: true, shots: [p], beams: [], holes: [], walls: [], zones: [], drg: [], near8: () => [] } }, null, { solo: 1, T: 2, step: (S, X, t) => (p.z = -(v0 - 40) * (t - 0.9)) }); }
  return { ok: !bad.length, out, плохо: bad };
})();
