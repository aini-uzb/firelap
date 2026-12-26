// Считает для каталога карт длину, высоты, трамплины и схему трассы из самой геометрии. Запуск: node --import ./tools/phys/reg.mjs tools/tracks.mjs
// Пишет game/tracks_data.js. Руками этот файл не править
globalThis.document = { createElement: () => ({ getContext: () => null, style: {} }) };
globalThis.window = globalThis;
const { buildTrack } = await import('../game/sim.js'), { LANDN } = await import('../game/lands.js'), { writeFileSync } = await import('fs');
const out = [];
for (let id = 0; id < LANDN.length; id++) {
  const T = buildTrack(id ? LANDN[id] : 1), X = Array.from(T.x), Z = Array.from(T.z), a = Math.min(...X), b = Math.max(...X), e = Math.min(...Z), d = Math.max(...Z), k = 1000 / Math.max(b - a, d - e), ox = (1000 - (b - a) * k) / 2, oy = (1000 - (d - e) * k) / 2;
  const m = (x, z) => Math.round(1000 - ox - (x - a) * k) + ',' + Math.round(1000 - oy - (z - e) * k), st = Math.max(1, Math.round(T.N / 260)), P = [];
  for (let i = 0; i < T.N; i += st) P.push(m(X[i], Z[i]));
  const cuts = (T.gr?.BR || []).map(q => { const L = [], s = Math.max(1, Math.round(q.n / 14)); for (let i = 0; i <= q.n; i += s) L.push(m(q.pts[i][0], q.pts[i][1])); return L.join(' '); });
  let lo = 1e9, hi = -1e9; for (const y of T.y) (lo = Math.min(lo, y)), (hi = Math.max(hi, y));
  out.push({ len: Math.round(T.L), lo: Math.round(lo), hi: Math.round(hi), ramps: T.ramps.length, cuts, start: m(X[0], Z[0]), line: P.join(' ') });
  console.log(id, LANDN[id], Math.round(T.L), Math.round(lo), Math.round(hi), T.ramps.length, 'коротких путей', cuts.length, 'точек', P.length);
}
writeFileSync('game/tracks_data.js', '// Собирает tools/tracks.mjs из геометрии трасс, руками не править\nexport const DATA = ' + JSON.stringify(out).replaceAll('},{', '},\n{') + ';\n');
