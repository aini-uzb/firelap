// Дальний вид соперника: 5–150 м туда и обратно, машина в кадре всегда одного размера. По строке на проход, столбцы метры.
// args: "коды|all с какой по какую (0-9);угол;время суток;краска hex;приставка;1: как в гонке, точка в точку"; снимки: python tools/pics.py имя
(async () => {
  const g = __g, [ids = 'e30', ang = '2.5', tod = '0', col = 'c81018', pre = 'fr', real = ''] = (window.__args || '').split(';'), T = g.T, out = [], ext = {}, cv = document.getElementById('gl'), w = t => new Promise(q => setTimeout(q, t));
  window.__noin = 1; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); for (const k of ['how', 'over', 'acc']) { const e = document.getElementById(k); if (e) e.hidden = true; }
  const live = g.CARS.map((c, i) => [c, i]).filter(([c]) => !c.off), R = /^all (\d+)-(\d+)$/.exec(ids), L = R ? live.slice(+R[1], +R[2] + 1) : live.filter(([c]) => ids.split(' ').includes(c.id));
  const D = real ? [10, 14, 17, 20, 27, 35, 50, 70] : [5, 35, 65, 69, 70, 71, 85, 150], W = 240, H = 135, raf = window.requestAnimationFrame; g.OPT.wet = 0; g.OPT.tod = +tod; g.todSet(); let bad = 0;
  for (const [c, i] of L) {
    if (!(await g.need(i))) { out.push(c.id + ': НЕ ЗАГРУЗИЛАСЬ'); bad++; continue; }
    const v = g.GAR.g.rival(i, parseInt(col, 16)), VS = g.views(); VS.push(v); v.root.visible = true; window.requestAnimationFrame = () => 0; await w(60);
    const S = document.createElement('canvas'), x = S.getContext('2d', { willReadFrequently: true }); S.width = W * D.length; S.height = H * 2; const row = [], p = g.pv.root.position, B = {};
    for (const o of g.GAR.g.scene.children) if (o.isMesh || o.isGroup) (B[o.uuid] = o.visible), o !== v.root && (o.visible = false);
    v.root.position.set(p.x, p.y + 400, p.z); v.root.quaternion.identity(); const G = v.g, cy = v.root.position.y + G.H * 0.5;
    const shot = (d, k, r) => {
      const place = () => { g.cam.position.set(p.x + Math.sin(+ang) * d, cy + d * 0.12, p.z + Math.cos(+ang) * d); g.cam.up.set(0, 1, 0); g.cam.lookAt(p.x, cy, p.z); g.cam.fov = real ? 55 : (Math.atan(1.35 / d) * 360) / Math.PI; g.cam.near = 0.1; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(); };
      for (let j = 0; j < 3; j++) { place(); g.post.first = true; g.draw(); }
      const q = real ? 1 : Math.min(cv.width / W, cv.height / H); /* real: кусок кадра точка в точку, как видит игрок */ x.drawImage(cv, (cv.width - W * q) / 2, (cv.height - H * q) / 2, W * q, H * q, k * W, r * H, W, H);
      let n = 0; v.root.traverseVisible(o => { if (o.isMesh && !o._sk && o.layers.mask) n += (o.geometry.index ? Math.min(o.geometry.drawRange.count, o.geometry.index.count) : o.geometry.attributes.position.count) / 3; });
      row.push([d, Math.round(n), v.fOn ? 'д' : 'б', x.getImageData(k * W, r * H, W, H).data]);
    };
    for (let j = 0; j < 14; j++) { g.draw(); await w(40); }
    D.forEach((d, k) => shot(d, k, 0)); D.slice().reverse().forEach((d, k) => shot(d, D.length - 1 - k, 1));
    // насколько меняется картинка между соседними расстояниями: скачок на пороге не должен быть больше, чем при обычном отъезде
    const dif = (a, b) => { let s = 0; for (let e = 0; e < a.length; e += 4) if (Math.abs(a[e] - b[e]) + Math.abs(a[e + 1] - b[e + 1]) + Math.abs(a[e + 2] - b[e + 2]) > 90) s++; return +((s / (W * H)) * 100).toFixed(1); };
    const f = row.slice(0, 8), r = row.slice(8).reverse(); out.push(`${c.id}: граней ${f.map(q => q[0] + 'м ' + (q[1] / 1000).toFixed(1) + 'т' + q[2]).join(', ')} | разница кадров 65→69 ${dif(f[2][3], f[3][3])}% 69→71 ${dif(f[3][3], f[5][3])}% 71→85 ${dif(f[5][3], f[6][3])}% | туда/обратно ${f.map((q, k) => dif(q[3], r[k][3])).join(' ')}%`);
    x.font = '14px sans-serif'; x.fillStyle = '#ff0'; D.forEach((d, k) => x.fillText((k ? '' : c.id + ' ') + d + ' м', k * W + 4, 14)); ext[pre + '_' + c.id] = S.toDataURL('image/jpeg', 0.86);
    for (const o of g.GAR.g.scene.children) if (o.uuid in B) o.visible = B[o.uuid];
    VS.splice(VS.indexOf(v), 1); g.GAR.g.scene.remove(v.root); v.dispose?.(); window.requestAnimationFrame = raf; await w(30);
  }
  return { ok: !bad, out, ext };
})();
