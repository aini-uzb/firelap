// Смотрим звук глазами: спектрограммы листом, громкость, пик, центр, полосы. node look.mjs лист.png файл.wav ...
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fft, readF32, SR, TAU } from './dsp.mjs';
const FF = 'ffmpeg';
export function load(f) {
  // свои волны (32 бита, 48 кГц) читаем сами, это быстрее
  const b = /\.wav$/.test(f) ? fs.readFileSync(f) : null;
  if (b && b.readUInt16LE(20) == 3 && b.readUInt32LE(24) == SR && b.toString('latin1', 36, 40) == 'data') {
    const c = b.readUInt16LE(22),
      n = (b.length - 44) / 4 / c,
      o = [new Float32Array(n), new Float32Array(n)];
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) o[k][i] = b.readFloatLE(44 + (i * c + Math.min(k, c - 1)) * 4);
    return o;
  }
  const t = path.join(process.env.TEMP || '.', 'pk_' + process.pid + '.f32');
  execFileSync(FF, ['-v', 'error', '-y', '-i', f, '-ac', '2', '-ar', String(SR), '-f', 'f32le', t]);
  const x = readF32(t, 2);
  fs.unlinkSync(t);
  return x;
}
export function loud(f) {
  const r = execFileSync(FF, ['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { stdio: ['ignore', 'pipe', 'pipe'] });
  return r;
}
// средний спектр по третям октавы, дБ
export function bands(x) {
  const n = 4096,
    w = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((TAU * i) / n)),
    F = [31, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000],
    P = new Float64Array(n / 2),
    m = x[0].length;
  let c = 0;
  for (let s = 0; s + n < m; s += n) {
    const a = new Float64Array(n),
      b = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      a[i] = x[0][s + i] * w[i];
      b[i] = x[1][s + i] * w[i];
    }
    fft(a, b);
    for (let i = 1; i < n / 2; i++) P[i] += a[i] ** 2 + b[i] ** 2 + a[n - i] ** 2 + b[n - i] ** 2;
    c++;
  }
  return F.map(f => {
    const a = (f / 1.122 / SR) * n,
      b = ((f * 1.122) / SR) * n;
    let s = 0;
    for (let i = Math.max(1, Math.floor(a)); i <= Math.ceil(b) && i < n / 2; i++) s += P[i] * Math.max(0, Math.min(i + 0.5, b) - Math.max(i - 0.5, a));
    return [f, +(10 * Math.log10(s / (c || 1) / n / n + 1e-14)).toFixed(1)];
  });
}
// картинка: снизу вверх 40 Гц … 18 кГц по октавам
export function pic(L, out, { cols = 6, W = 300, H = 150, tmax = 0 } = {}) {
  const rows = Math.ceil(L.length / cols),
    w = cols * W,
    h = rows * (H + 14),
    B = Buffer.alloc(w * h * 3, 12);
  L.forEach(([name, x], q) => {
    const X = (q % cols) * W,
      Y = Math.floor(q / cols) * (H + 14) + 14,
      n = 2048,
      T = tmax ? tmax * SR : x[0].length,
      re = new Float64Array(n),
      im = new Float64Array(n);
    for (let c = 0; c < W - 6; c++) {
      const s = Math.round((c / (W - 6)) * T) - n / 2;
      let pk = 0;
      for (let i = 0; i < n; i++) {
        const v = ((x[0][s + i] || 0) + (x[1][s + i] || 0)) / 2;
        re[i] = v * (0.5 - 0.5 * Math.cos((TAU * i) / n));
        im[i] = 0;
        if (Math.abs(i - n / 2) < T / W / 2 + 1) pk = Math.max(pk, Math.abs(v));
      }
      fft(re, im);
      for (let y = 0; y < H - 22; y++) {
        const f = 40 * Math.pow(450, y / (H - 22)),
          f2 = 40 * Math.pow(450, (y + 1) / (H - 22)),
          a = Math.max(1, Math.floor((f / SR) * n)),
          b = Math.max(a, Math.floor((f2 / SR) * n));
        let m = 0;
        for (let i = a; i <= b; i++) m = Math.max(m, Math.hypot(re[i], im[i]));
        const d = Math.max(0, Math.min(1, (20 * Math.log10(m / n * 4 + 1e-7) + 72) / 66)),
          p = ((Y + H - 23 - y) * w + X + c) * 3;
        B[p] = 255 * Math.min(1, d * 1.7);
        B[p + 1] = 255 * Math.max(0, d * 1.6 - 0.5);
        B[p + 2] = 255 * Math.max(0, Math.sin(d * 3.14) * 0.6);
      }
      const k = Math.round(Math.min(1, pk) * 10);
      for (let y = -k; y <= k; y++) {
        const p = ((Y + H - 11 + y) * w + X + c) * 3;
        B[p] = 90;
        B[p + 1] = 200;
        B[p + 2] = pk > 0.99 ? 40 : 230;
      }
    }
  });
  const f = out.replace(/\.png$/, '.rgb');
  fs.writeFileSync(f, B);
  const txt = L.map(([n, x], q) => `drawtext=fontfile='C\\:/Windows/Fonts/consola.ttf':text='${n.replace(/[:']/g, ' ')}':x=${(q % cols) * W + 2}:y=${Math.floor(q / cols) * (H + 14) + 1}:fontsize=12:fontcolor=white`).join(',');
  const sc = out.replace(/\.png$/, '.flt');
  fs.writeFileSync(sc, txt);
  execFileSync(FF, ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-i', f, '-/vf', sc, out]);
  fs.unlinkSync(f);
  fs.unlinkSync(sc);
}
export function stats(x) {
  let s = 0,
    p = 0,
    z = 0,
    lr = 0,
    ll = 0,
    rr = 0;
  const [l, r] = x;
  for (let i = 0; i < l.length; i++) {
    s += l[i] ** 2 + r[i] ** 2;
    p = Math.max(p, Math.abs(l[i]), Math.abs(r[i]));
    lr += l[i] * r[i];
    ll += l[i] ** 2;
    rr += r[i] ** 2;
  }
  return { t: +(l.length / SR).toFixed(2), rms: +(10 * Math.log10(s / l.length / 2 + 1e-12)).toFixed(1), pk: +p.toFixed(2), cor: +(lr / Math.sqrt(ll * rr + 1e-12)).toFixed(2) };
}
if (process.argv[1]?.endsWith('look.mjs')) {
  const [out, ...fs_] = process.argv.slice(2),
    L = fs_.map(f => [path.basename(f).replace(/\.\w+$/, ''), load(f)]);
  for (const [n, x] of L) console.log(n.padEnd(14), JSON.stringify(stats(x)));
  pic(L.map(([n, x]) => [n + ' ' + (x[0].length / SR).toFixed(2) + 's', x]), out);
}
