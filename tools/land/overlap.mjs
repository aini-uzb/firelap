// Входят ли контейнеры «Сухого порта» друг в друга: node --import ./tools/phys/reg.mjs tools/land/overlap.mjs out.json (out.json пишет build.mjs)
import { readFileSync } from 'fs';
const J = JSON.parse(readFileSync(process.argv[2])), B = J.X?.box;
if (!B) throw Error('нет контейнеров: ' + Object.keys(J));
const hx = 1.17, hz = 6.05, low = B.filter(b => !B.some(q => q !== b && Math.hypot(q[0] - b[0], q[2] - b[2]) < 0.5 && q[1] < b[1] - 1)), C = new Map(), key = (x, z) => Math.floor(x / 13) + ',' + Math.floor(z / 13);
low.forEach(b => { const k = key(b[0], b[2]); (C.get(k) || C.set(k, []).get(k)).push(b); });
const ax = r => [[Math.cos(r), -Math.sin(r)], [Math.sin(r), Math.cos(r)]], pen = (a, b) => { let m = 1e9; for (const [ux, uz] of [...ax(a[3]), ...ax(b[3])]) { const half = c => { const [p, q] = ax(c[3]); return hx * Math.abs(p[0] * ux + p[1] * uz) + hz * Math.abs(q[0] * ux + q[1] * uz); }, g = half(a) + half(b) - Math.abs((a[0] - b[0]) * ux + (a[2] - b[2]) * uz); m = Math.min(m, g); } return m; };
let n = 0, mx = 0, w = null;
for (const a of low) { const i = Math.floor(a[0] / 13), j = Math.floor(a[2] / 13); for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) for (const b of C.get(i + p + ',' + (j + q)) || []) if (b !== a) { const g = pen(a, b); if (g > 0.02) { n++; if (g > mx) (mx = g), (w = [a, b]); } } }
console.log('стопок', low.length, 'пересечений', n / 2, 'глубже всего', mx.toFixed(2), 'м', w ? JSON.stringify(w.map(v => v.slice(0, 4).map(t => +t.toFixed(1)))) : '');
