// Одна и та же запись руля и педалей на 30, 60, 120 и 144 кадрах: насколько расходится машина. Нужен Node.js.
// node --import ./tools/phys/reg.mjs tools/phys/hz.mjs [old]
const sim = await import(new URL('../../game/' + (process.argv.slice(2).find(a => a.endsWith('.js')) || 'sim.js'), import.meta.url).href);
const N = 8000, ds = 2, z = () => new Float32Array(N), T = { N, ds, L: N * ds, x: z(), y: z(), z: z(), tx: z(), ty: z(), tz: z().fill(1), bank: z(), wl: z().fill(900), wr: z().fill(900), k: z(), lk: z(), line: z(), v: z().fill(200), vb: z().fill(200), ramps: [] };
for (let i = 0; i < N; i++) T.z[i] = i * ds;
const H = 1 / 240, I0 = () => ({ th: 0, br: 0, st: 0, hb: 0, nos: 0 });
const TUNE = { power: 1.1, gripK: 1.15, brkK: 1.6, shK: 0.8, turnK: 0.75, driftK: 1.1, driftA: 1, nosK: 0.85, nosP: 1.1, drag: 0.9, aero: 1.1, sens: 1, hw: 1.0, hl: 2.3, fL: 2.3, rL: -2.3, me: 1, wd: 1 };
// смены педалей стоят на долях секунды, которые есть на любой частоте (1/6 с)
const S6 = t => Math.floor(t * 6 + 1e-6);
const REC = {
  'прямая 30 с, газ в пол': [30, () => ({ th: 1 })],
  'прямая 30 с, газ, нитро, тормоз': [30, t => { const k = S6(t) % 36; return { th: k < 28 ? 1 : 0, br: k >= 30 ? 1 : 0, nos: k > 8 && k < 16 ? 1 : 0 }; }],
  'змейка 6 с': [6, t => ({ th: 0.6, st: [0.5, 0.5, 0.5, -0.5, -0.5, -0.5][S6(t) % 6] })],
  'занос ручником 4 с': [4, t => ({ th: 1, st: t < 1.99 ? 1 : 0, hb: S6(t) < 2 ? 1 : 0 })],
  'полёт 1 с и посадка': [2, () => ({ th: 1 }), P => { P.alt = 3; P.va = 4; P.air = 0.1; P.gh = 0; }],
};
export const run = (fps, [sec, f, pre], v0 = 25) => {
  const P = new sim.Car(T); Object.assign(P, TUNE); P.place(200, 0); P.vz = v0; P.speed = v0; P.om.fill(v0 / 0.362); P.nos = 1; P.gear = 2;
  pre?.(P);
  // old: как было до 26.12.2026, шаг подгонялся под длину кадра
  const dt = 1 / fps, old = globalThis.process?.argv.includes('old');
  let acc = 0, ex = null;
  for (let i = 0; i < Math.round(sec * fps); i++) { const I = { ...I0(), ...f(i * dt) }; P.nos = Math.max(P.nos, 0.3); if (ex) { P.x -= ex[0]; P.z -= ex[1]; P.yaw -= ex[2]; ex = null; } if (old) { const n = Math.min(26, Math.max(1, Math.ceil(dt / H - 0.02))), h = Math.min(dt / n, H * 1.02); for (let k = 0; k < n; k++) P.step(h, I); } else { acc += dt; const n = Math.min(26, Math.max(0, Math.floor(acc / H + 0.02))); for (let k = 0; k < n; k++) P.step(H, I); acc = Math.min(H, Math.max(-H, acc - n * H)); ex = [P.vx * acc, P.vz * acc, P.r * acc]; P.x += ex[0]; P.z += ex[1]; P.yaw += ex[2]; } P.land = 0; }
  return { x: P.x, z: P.z, v: P.speed * 3.6, yaw: P.yaw };
};
if (process.argv[1]?.replace(/\\/g, '/').endsWith('tools/phys/hz.mjs')) {
  let bad = 0;
  for (const [nm, r] of Object.entries(REC)) {
    const A = [30, 60, 120, 144].map(q => run(q, r)), b = A[1];
    const D = A.map(a => Math.hypot(a.x - b.x, a.z - b.z)), V = A.map(a => Math.abs(a.v - b.v)), Y = A.map(a => Math.abs(a.yaw - b.yaw) * 57.3);
    const lim = nm.startsWith('прямая'), ok = !lim || (Math.max(...D) <= 0.25 && Math.max(...V) <= 0.5);
    if (!ok) bad++;
    console.log((ok ? (lim ? 'ОК    ' : '      ') : 'ПЛОХО ') + nm.padEnd(34), 'проехал', (b.z - 200).toFixed(1), 'м,', b.v.toFixed(1), 'км/ч; расхождение 30/60/120/144:', D.map(q => q.toFixed(3)).join(' / '), 'м;', V.map(q => q.toFixed(3)).join(' / '), 'км/ч; нос', Y.map(q => q.toFixed(2)).join(' / ') + '°');
  }
  console.log(bad ? 'ИТОГ: расхождение больше допуска' : 'ИТОГ: на прямой расхождение в допуске 0,25 м и 0,5 км/ч');
}
