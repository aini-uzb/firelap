// Ограда: нет ли дыр и секций поперёк дороги. Проходим каждый метр обеих сторон трассы и каждого короткого пути.
// node --import ./tools/phys/reg.mjs tools/phys/dyry.mjs карта
import { world, T } from './world.mjs';
const map = +(process.argv[2] || 0), S = world(map, { props: false }), { trk, SO } = S, G = trk.gr, N = trk.N, E = SO.E, out = [];
const ends = s => { const m = s.m.elements, l = Math.hypot(m[8], m[10]), b = s.b * l; return [[s.x - (m[8] / l) * b, s.z - (m[10] / l) * b], [s.x + (m[8] / l) * b, s.z + (m[10] / l) * b]]; };
const gapOf = (a, b) => { let d = 9e9; for (const p of ends(a)) for (const q of ends(b)) d = Math.min(d, Math.hypot(p[0] - q[0], p[1] - q[1])); return d; };
// где край дороги это стена дома: расстояние от середины дороги до самой стены по лучу наружу
const LT = G ? G.lots.filter(l => !l.inner).map(l => ({ l, P: G.cor(l.x, l.z, l.w, l.d, l.ry) })) : [];
const wallAt = (i, g, f = 0) => { const j = (i + 1) % N, l = (a, b) => a + (b - a) * f, ox = l(trk.x[i], trk.x[j]), oz = l(trk.z[i], trk.z[j]), dx = l(trk.tz[i], trk.tz[j]) * g, dz = -l(trk.tx[i], trk.tx[j]) * g; let b = 1e9; for (const { l, P } of LT) { if (Math.abs(l.x - ox) + Math.abs(l.z - oz) > 120) continue; for (let k = 0; k < 4; k++) { const p = P[k], q = P[(k + 1) % 4], ex = q[0] - p[0], ez = q[1] - p[1], D = dx * ez - dz * ex; if (Math.abs(D) < 1e-6) continue; const t = ((p[0] - ox) * ez - (p[1] - oz) * ex) / D, u = ((p[0] - ox) * dz - (p[1] - oz) * dx) / D; if (t > 0 && u >= -0.02 && u <= 1.02) b = Math.min(b, t); } } return b; };
const step = (i, g) => { let a = 9, b = -9; for (let q = -3; q <= 3; q++) { const j = (i + (q >> 1) + N) % N, h = wallAt(j, g, (q & 1) / 2) - G.wl[j], c = E.S[g < 0 ? 1 : 0][j >> 1] ? 0.2 : h; a = Math.min(a, c, h); b = Math.max(b, c, h); } return b - a > 0.35; }; // уступ между домами: край идёт наискось на двух метрах
let ugol = 0, sect = 0, smin = 9, smax = -9, house = 0, tun = 0, hmin = 9, hmax = -9, far = 0;
let no = 0, open = 0, cross = 0, gaps = 0, gmax = 0, tot = 0; const bad = [];
for (const sd of [0, 1]) for (let q = 0; q < N * 2; q++) { // каждый метр
  const i = q >> 1, i2 = (i + 1) % N, t = (q & 1) / 2, L = (a, b) => a + (b - a) * t, g = sd ? -1 : 1, sm = (i + t) * trk.ds, tx = L(trk.tx[i], trk.tx[i2]), tz = L(trk.tz[i], trk.tz[i2]), W0 = G ? G.wl : sd ? trk.wr : trk.wl, W = L(W0[i], W0[i2]);
  const X = L(trk.x[i], trk.x[i2]), Z = L(trk.z[i], trk.z[i2]), at = h => [X + tz * g * (W + h), Z - tx * g * (W + h)], p = at(0.1), e = SO.edge(...p); if (!e) { no++; continue; } tot++;
  if (e.cut < 0.3) { open++; continue; } // въезд на короткий путь: своя ограда
  if (G && ((sm > G.TA - 4 && sm < G.TB + 2) || G.inGal(sm, 0.5))) { tun++; continue; }
  const s = SO.sx(e), bump = m => bad.length < 40 && bad.push(`${sm.toFixed(0)} м сторона ${sd}: ${m}`);
  // где держит физика: идём наружу по сантиметру
  let ph = -1; for (let h = -0.6; h < 3.2; h += 0.02) { const r = SO.bord(...at(h), 0, 0.3); if (r) { ph = h; break; } }
  if (ph < -0.5 && ph !== -1) { cross++; bump(`держит внутри дороги ${ph.toFixed(2)} ${s ? 'секция ' + s.id : 'дом'}`); continue; } if (ph === -1) { no++; bump('ничего не держит'); continue; }
  if (s) { sect++; const m = s.m.elements, c = [m[12], m[14]], h = (c[0] - X) * tz * g - (c[1] - Z) * tx * g - W, d = Math.abs((c[0] - X) * tx + (c[1] - Z) * tz); if (d > 3.4) { no++; bump('секция не здесь'); } const v = h + (s.fx || 0) - ph; if (d < 1.2 && s.g0 == null) { smin = Math.min(smin, v); smax = Math.max(smax, v); if (v > 0.25 || v < -0.2) bump(`лицо ${v.toFixed(2)} ${s.id} ${s.g0 != null ? 'просвет' : ''}`); } }
  else if (G) { const h = wallAt(i, g, t) - W - ph; let hh = h; if (h < -0.12 || h > 0.75) for (let q = -4; q <= 4; q++) hh = Math.min(hh, wallAt((i + (q >> 1) + N) % N, g, (q & 1) / 2) - W - ph); if ((h > -0.12 && h < 0.75) || (h < 9 && hh > -0.35 && hh < 0.75) || (h < 2.6 && step(i, g))) { house++; if (hh != h) ugol++; else { hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); } } else { no++; bump(`держит, но не видно: до стены ${h.toFixed(2)}`); } } else { no++; bump('нет секции'); }
  if (s && !(q % 4) && !(N & 1 && i > N - 3)) { const n = E.S[sd][(Math.floor(e.v / 2) + 1) % ((N + 1) >> 1)]; if (n && s.g0 == null && n.g0 == null) { const d = gapOf(s, n); gmax = Math.max(gmax, d); if (d > 0.45) { gaps++; bump(`щель ${d.toFixed(2)}`); } } }
}
const mid = s => { const [a, b] = ends(s), r = []; for (let k = 0; k <= 4; k++) r.push([a[0] + ((b[0] - a[0]) * k) / 4, a[1] + ((b[1] - a[1]) * k) / 4]); return r; };
let ns = 0; for (const sd of [0, 1]) for (const s of E.S[sd]) if (s) { ns++; for (const [x, z] of mid(s)) { const e = SO.edge(x, z); if (e && e.cut < 1e8 && e.cut < -0.7 && e.a > e.w - 1) { cross++; if (bad.length < 20) bad.push(`секция дороги поперёк короткого пути: ${x.toFixed(0)},${z.toFixed(0)} на ${(-e.cut).toFixed(1)} м`); break; } } }
out.push(`трасса: проверено ${tot} точек, секций ${ns}, край держит ограда ${sect} (лицо ограды дальше того места, где держит, на ${smin.toFixed(2)}…${smax.toFixed(2)} м), въездов ${open}, край держит стена дома ${house} (из них на углу дома ${ugol}, стена дальше того места, где держит, на ${hmin.toFixed(2)}…${hmax.toFixed(2)} м), тоннель и галерея ${tun}, дыр ${no}, щелей больше 45 см ${gaps} (самая большая ${gmax.toFixed(2)} м), поперёк ${cross}`); let sum = no + gaps + cross;
if (G) G.BR.forEach((B, k) => {
  let inn = 0, no = 0, cr = 0, gp = 0, gm = 0, n = 0, ns = 0;
  for (const sd of [0, 1]) {
    const L = (E.C[k]?.[sd] || []).filter(Boolean).sort((a, b) => a.u0 - b.u0), g = sd ? -1 : 1; ns += L.length;
    for (let u = 0; u < B.len - 0.01; u += 1) { n++; const z = B.pts[Math.min(B.n, Math.round(u / B.st))], x = z[0] + z.t[1] * g * (B.w + 0.15), y = z[1] - z.t[0] * g * (B.w + 0.15), e = SO.edge(x, y); if (e && e.a < e.w + 0.5) continue; // здесь уже главная дорога
      if (!L.some(s => u >= s.u0 - 0.6 && u <= s.u1 + 0.6)) { const q = G.locB(x, y); if (q.b && q.b !== B && q.a < q.b.w) continue; if (!B.roof && u >= B.r1 - 1 && u <= B.r2 + 1) { inn++; continue; } no++; if (bad.length < 30) bad.push(`путь ${k} сторона ${sd} на ${u} м из ${B.len.toFixed(0)}: секции нет`); } }
    for (let i = 1; i < L.length; i++) if (L[i].u0 - L[i - 1].u1 < 0.7) { const d = gapOf(L[i - 1], L[i]); gm = Math.max(gm, d); if (d > 0.45) { gp++; if (bad.length < 30) bad.push(`путь ${k} сторона ${sd}: щель ${d.toFixed(2)} на ${L[i].u0.toFixed(0)} м`); } }
    for (const s of L) for (const [x, z] of mid(s)) { const e = SO.edge(x, z), q = G.locB(x, z); if ((e && e.a < 1e7 && e.a < e.w - 0.7) || (q.b && q.a < q.b.w - 0.7 && (q.b !== B || q.u > s.u0 - 6 && q.u < s.u1 + 6))) { cr++; if (bad.length < 30) bad.push(`путь ${k} сторона ${sd} на ${s.u0.toFixed(1)}..${s.u1.toFixed(1)} м: секция поперёк, до края трассы ${(e ? e.a - e.w : 9).toFixed(2)}, путь ${G.BR.indexOf(q.b)} на ${q.u?.toFixed(1)} до края ${(q.a - q.b?.w).toFixed(2)}`); break; } }
  }
  sum += no + gp + cr; out.push(`путь ${k}: ${B.len.toFixed(0)} м, точек ${n}, секций ${ns}, внутри дома ${inn}, дыр ${no}, щелей ${gp} (${gm.toFixed(2)} м), поперёк ${cr}`);
});
console.log(`карта ${map}`); console.log(out.join('\n')); if (bad.length) console.log(bad.join('\n')); console.log('ошибок', sum);
