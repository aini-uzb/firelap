// Как лесенка ступеней ведёт себя на разных видеокартах, без самой игры: node check/ladder.mjs
// Берём замеры лёгких ступеней на RTX 4060 (мс), умножаем на «во сколько раз видеокарта слабее» и смотрим, за сколько секунд ступень встаёт и не скачет ли
import { Perf, LVL, gpuKind, gpuStart } from '../game/perf.js';
const MS = [1.3, 1.15, 1.05, 0.92, 0.85, 0.78, 0.7]; // средний кадр ступени, полная частота
const L = [['Intel(R) UHD Graphics 620', 22, 9], ['Intel(R) HD Graphics 520', 30, 11], ['Intel(R) Iris(R) Xe Graphics', 7.5, 6.5], ['AMD Radeon(TM) Vega 8 Graphics', 11, 8], ['AMD Radeon(TM) Graphics', 9, 7], ['NVIDIA GeForce MX130', 16, 8], ['AMD Radeon R7 M340', 20, 9]];
for (const [n, k, cpu] of L) {
  let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const log = []; let t = 0, q0 = 0; const P = new Perf({ kind: gpuKind(n), low: gpuKind(n) != 'ok', apply(q, c) { if (q !== q0) log.push(`${(t / 1000).toFixed(1)}с→${q}`); q0 = q; }, tell() {} });
  q0 = gpuStart(n); P.start(q0, 0); const D = []; let F = 0;
  while (t < 90000) { const busy = t % 20000 < 6000 ? 1.25 : 1, g = MS[P.q] * k * busy * (0.9 + 0.2 * rnd()) + 1, c = cpu * (0.85 + 0.3 * rnd()), raw = Math.max(16.67, g, c); t += raw; F++; if (F % 4 == 0) P.gpu(g); P.frame(raw / 1000, c, t); D.push(raw); }
  const av = a => a.reduce((p, q) => p + q, 0) / a.length; console.log(`${n} (${gpuKind(n)}, начало ${gpuStart(n)}): кадров ${Math.round(1000 / av(D))}, первые 5 с ${Math.round(1000 / av(D.slice(0, 200)))}, ступень в конце ${P.q}, смен ${log.length}: ${log.slice(0, 14).join(' ')}`);
}
