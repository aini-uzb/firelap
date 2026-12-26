// Рельеф и дорога в числа для картинки: node tools/land/dump.mjs les out.bin
import { writeFileSync } from 'fs';
import { field } from '../../game/ground.js';
import { buildTrack } from '../../game/sim.js';
const [, , id = 'les', out = 'land.bin'] = process.argv;
let t0 = performance.now(); const T = buildTrack(id), t1 = performance.now(), G = field(T); console.log('путь', Math.round(t1 - t0), 'мс, поле', Math.round(performance.now() - t1), 'мс');
const W = 1160, H = Math.round((W * G.D.size[1]) / G.D.size[0]), a = new Float32Array(W * H), d = new Float32Array(W * H);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = G.D.mid[0] + ((i + 0.5) / W - 0.5) * G.D.size[0], z = G.D.mid[1] + ((j + 0.5) / H - 0.5) * G.D.size[1]; a[j * W + i] = G.hAt(x, z); d[j * W + i] = G.dAt(x, z); }
const hd = JSON.stringify({ W, H, size: G.D.size, mid: G.D.mid, N: T.N, ds: T.ds, vs: T.vs, lakes: G.D.lakes, bridges: T.bridges, tunnels: T.tunnels, ramps: T.ramps, id, sea: G.D.sea, zones: T.zones.map(z => ({ id: z.id, s0: z.s0, len: z.len })), forks: (T.forks || []).map(q => ({ s0: q.s0, len: q.len, pts: q.draw?.(T) || [] })) });
writeFileSync(out + '.json', hd); writeFileSync(out, Buffer.concat([a, d, T.x, T.y, T.z, T.k].map(q => Buffer.from(q.buffer))));
let mx = 0, up = 0, cr = 0; for (let i = 0; i < T.N; i++) { const j = (i + 1) % T.N, k = (i + 2) % T.N, g = (T.y[j] - T.y[i]) / T.ds; mx = Math.max(mx, Math.abs(g)); up += Math.max(0, g * T.ds); cr = Math.min(cr, (T.y[k] - 2 * T.y[j] + T.y[i]) / T.ds ** 2); }
console.log('длина', Math.round(T.L), 'высоты', Math.min(...T.y).toFixed(0), Math.max(...T.y).toFixed(0), 'уклон до', (mx * 100).toFixed(1) + '%', 'подъёма', Math.round(up), 'самый острый гребень: радиус', Math.round(-1 / cr));
