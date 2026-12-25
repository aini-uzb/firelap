// Путь карты в числах: node tools/land/route.mjs les
import { LANDS } from '../../game/lands.js';
const D = LANDS[process.argv[2] || 'les'], P = D.pts, n = P.length; let L = 0; const bad = [], out = [];
const T = P.map((v, i) => { const p = P[(i - 1 + n) % n], q = P[(i + 1) % n], a = [p[0] - v[0], p[1] - v[1]], b = [q[0] - v[0], q[1] - v[1]], A = Math.hypot(...a), B = Math.hypot(...b), th = Math.acos((a[0] * b[0] + a[1] * b[1]) / A / B); return { t: v[2] / Math.tan(th / 2), arc: (Math.PI - th) * v[2], th: 180 - th * 57.3 }; });
P.forEach((v, i) => { const j = (i + 1) % n, l = Math.hypot(P[j][0] - v[0], P[j][1] - v[1]), st = l - T[i].t - T[j].t; L += st + T[i].arc; if (st < 0) bad.push(`${i}-${j}: не хватает ${(-st).toFixed(0)} м`); out.push(`${i} (${v}) поворот ${T[i].th.toFixed(0)}° s=${L.toFixed(0)} прямая ${st.toFixed(0)}`); });
console.log(out.join('\n')); console.log('длина', Math.round(L), 'плохо:', bad);
