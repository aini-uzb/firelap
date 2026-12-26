// Рябь решёток при повороте машины. Камера обходит нос шагом в полградуса, соседние кадры сравниваются между собой и с тем же проходом,
// снятым вдевятеро точнее: во сколько раз картинка дрожит сильнее, чем положено движению.
// args: "коды или all;место: menu витрина, shop мастерская;приставка;что выключить: ao cs shp через запятую"
(async () => {
  const g = __g, [ids = 'W', where = 'menu', pre = 'rp', off = ''] = (window.__args || '').split(';'), out = [], cv = document.getElementById('gl');
  window.__noin = 1; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  for (const k of ['how', 'over', 'acc']) { const e = document.getElementById(k); if (e) e.hidden = true; }
  const wait = ms => new Promise(q => setTimeout(q, ms)), raf = window.requestAnimationFrame, N = 7, ST = Math.PI / 360;
  g.OPT.have = g.CARS.filter(c => c.pr).map(c => c.id); g.OPT.tod = 0; g.OPT.wet = 0; g.todSet();
  const W = innerWidth, H = innerHeight, S = document.createElement('canvas'), x = S.getContext('2d', { willReadFrequently: true }); S.width = W; S.height = H;
  const cam = (a, R, h, z, ty, fov) => {
    const P = g.P, p = g.pv.root.position, q = (where == 'shop' ? g.pv.root.rotation.y : P.yaw) + a, y0 = where == 'shop' ? g.pv.root.rotation.y : P.yaw, X = p.x + Math.sin(y0) * z, Z = p.z + Math.cos(y0) * z;
    g.cam.position.set(X + Math.sin(q) * R, p.y + h, Z + Math.cos(q) * R); g.cam.up.set(0, 1, 0); g.cam.lookAt(X, p.y + ty, Z); g.cam.fov = fov; g.cam.near = 0.1; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld();
  };
  const lum = () => { x.drawImage(cv, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, l = new Float32Array(W * H); for (let i = 0; i < l.length; i++) l[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11; return l; };
  const post = g.post, f = post.fin.uniforms, ms = post.rt.samples, w0 = post.rt.width, h0 = post.rt.height;
  const walk = V => { const L = []; for (let k = 0; k < N; k++) { cam(V[0] + k * ST, ...V.slice(1)); post.first = true; g.draw(); L.push(lum()); } return L; };
  const jerk = L => { const o = new Float32Array(W * H); for (let k = 1; k < N - 1; k++) for (let i = 0; i < o.length; i++) o[i] += Math.abs(L[k - 1][i] - 2 * L[k][i] + L[k + 1][i]) / (N - 2); return o; };
  for (const [c, i] of g.CARS.map((c, i) => [c, i]).filter(([c]) => !c.off)) {
    if (ids != 'all' && !ids.split(' ').includes(c.id)) continue; if (!(await g.need(i))) { out.push('ПЛОХО: не загрузилась ' + c.id); continue; }
    g.pickCar(i); if (where == 'shop') { g.tabTo('shop'); await wait(900); }
    window.requestAnimationFrame = () => 0; await wait(80); g.pv.mz.value = 9; for (let k = 0; k < 24; k++) { g.advance(1 / 60); g.draw(); }
    if (/ao/.test(off)) f.aoK.value = 0; if (/cs/.test(off)) f.csK.value = 0; if (/shp/.test(off)) f.shp.value = 0;
    const L0 = g.pv.g.L[0], row = [];
    for (const [nm, V] of [['спереди', [-0.02, 5.4, 0.85, L0 - 0.5, 0.5, 26]], ['сбоку', [0.55, 5.2, 0.9, L0 - 0.6, 0.5, 26]]]) {
      const A = walk(V), a = jerk(A); post.size(w0 * 3, h0 * 3, ms); g.r.setPixelRatio((w0 * 3) / W); g.r.setSize(W, H, false); const s0 = f.shp.value; f.shp.value = 0; const B = walk(V), b = jerk(B); x.drawImage(cv, 0, 0, W, H); f.shp.value = s0;
      post.size(w0, h0, ms); g.r.setPixelRatio(w0 / W); g.r.setSize(W, H, false);
      // решётка: нижняя середина кадра, там, где в точном проходе есть мелкий рисунок
      const x0 = (W * 0.34) | 0, x1 = (W * 0.68) | 0, y0 = (H * 0.42) | 0, y1 = (H * 0.64) | 0; let sa = 0, sb = 0, er = 0, n = 0, big = 0;
      for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) { const p = v * W + u; sa += a[p]; sb += b[p]; const e = Math.max(0, a[p] - b[p] * 1.2); er += e; if (e > 14) big++; n++; }
      row.push(`${nm}: дрожь ${(sa / n).toFixed(2)} против ${(sb / n).toFixed(2)}, лишняя ${(er / n).toFixed(2)}, точек с рябью ${((100 * big) / n).toFixed(2)}%`);
      const I = x.createImageData(W, H); for (let q = 0; q < a.length; q++) { const e = Math.min(255, Math.max(0, a[q] - b[q] * 1.2) * 6); I.data[q * 4] = e; I.data[q * 4 + 1] = e * 0.6; I.data[q * 4 + 2] = Math.min(255, b[q] * 3); I.data[q * 4 + 3] = 255; }
      const T2 = document.createElement('canvas'); T2.width = W * 2; T2.height = H * 2; const z = T2.getContext('2d'); cam(...V); post.first = true; g.draw(); z.drawImage(cv, 0, 0, W, H); x.putImageData(I, 0, 0); z.drawImage(S, 0, H); z.imageSmoothingEnabled = false; cam(...V); post.first = true; g.draw(); x.drawImage(cv, 0, 0, W, H); z.drawImage(S, W * 0.3, H * 0.38, W * 0.4, H * 0.4, W, 0, W, H);
      cam(V[0] + ST, ...V.slice(1)); post.first = true; g.draw(); x.drawImage(cv, 0, 0, W, H); z.drawImage(S, W * 0.3, H * 0.38, W * 0.4, H * 0.4, W, H, W, H);
      T2.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100vw;height:100vh;object-fit:contain;background:#111'; document.body.append(T2); await snap(`check/shots/${pre}_${c.id}_${nm == 'спереди' ? 'f' : 'q'}.jpg`); T2.remove();
    }
    out.push(`${c.id} ${c.name}: ${row.join(' | ')}`); window.requestAnimationFrame = raf; if (where == 'shop') g.tabTo('home');
  }
  return { ok: !out.some(s => /ПЛОХО/.test(s)), out };
})();
