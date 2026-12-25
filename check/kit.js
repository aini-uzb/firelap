// Каждый вариант обвеса на машине крупно, с нескольких сторон: по строке на вариант.
// args: "номер машины;ключи или набор вида sp5+sl3+sk2;время суток;имя;сколько вариантов на лист;файл с пробными деталями;цвет;виды"
// Пробные детали: check/shots/... .json из tools/blender/kit_real.py, игра при этом не меняется. Листы достаёт python tools/jpg.py имя
(async () => {
  const g = __g, [i, keys, tod, name, per, test, col, vk] = window.__args.split(';'), cv = document.getElementById('gl'), PT = await import('game://play/parts.js'), CR = await import('game://play/car.js');
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1');
  const id = g.CARS[+i].id;
  g.OPT.wet = 0; // без дождя
  g.OPT.tod = +tod; g.todSet(); g.pickCar(+i); const w = t => new Promise(q => setTimeout(q, t)); document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  for (let k = 0; k < 24; k++) { g.draw(); await w(120); } // шейдеры кузова собираются сами по себе, до этого машины на кадре нет
  if (test) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const j = (await (await fetch('game://play/' + test.replace('#', id))).json())[0], b = Uint8Array.from(atob(j.b64), c => c.charCodeAt(0));
    const buf = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), G = await new Promise((a, r) => new GLTFLoader().parse(buf, '', a, r)), K = CR.CarView.kits;
    for (const k of [...K.keys()]) if (k.startsWith(id + '_')) K.delete(k);
    G.scene.traverse(o => { const q = o.isMesh && /^L0_k([A-Z])_([a-z]+\d+)_([a-z]+\d?)(?:_\d+)?$/.exec(o.name); if (!q || q[1] != id) return; const k = q[1] + '_' + q[2], a = o.geometry.attributes; if (a._ao && !a.ao) { a.ao = a._ao; } (K.get(k) || K.set(k, []).get(k)).push([q[3], o]); });
  }
  // угол, высота, даль, вдоль машины, прицел по высоте, угол обзора, вбок
  const V = {
    sp: [[180, 1.0, 3.6, -1.9, 0.85, 34], [98, 1.1, 3.0, -1.9, 0.95, 34], [148, 1.75, 3.0, -1.9, 0.9, 34], [30, 1.9, 3.4, -1.7, 0.95, 36]],
    sl: [[0, 0.5, 3.2, 2.0, 0.35, 38], [78, 0.45, 2.4, 1.85, 0.35, 38], [38, 0.7, 2.6, 1.9, 0.35, 38]],
    sk: [[90, 0.5, 4.0, 0, 0.4, 38], [52, 0.6, 3.0, 0.4, 0.35, 42], [128, 0.6, 3.0, -0.6, 0.35, 42]],
    df: [[180, 0.45, 2.8, -2.1, 0.4, 38], [140, 0.4, 2.6, -2.0, 0.35, 38], [98, 0.3, 2.2, -2.1, 0.35, 38]],
    hd: [[14, 1.7, 3.0, 1.5, 0.7, 38], [72, 1.1, 2.6, 1.4, 0.75, 38], [40, 1.35, 2.4, 1.4, 0.75, 36]],
    rf: [[30, 1.9, 3.0, -0.4, 1.1, 34], [92, 1.45, 2.8, -0.4, 1.1, 34], [150, 1.9, 3.0, -0.4, 1.1, 34]],
    ar: [[90, 0.7, 5.0, 0, 0.5, 44], [35, 0.75, 2.8, 1.35, 0.45, 38], [145, 0.75, 2.8, -1.5, 0.45, 38]],
    ex: [[180, 0.5, 1.9, -2.3, 0.4, 36], [145, 0.6, 1.9, -2.2, 0.4, 36]],
    all: [[142, 1.35, 5.2, 0, 0.55, 38], [38, 1.0, 5.2, 0, 0.5, 38], [90, 0.8, 5.6, 0, 0.55, 40], [180, 0.8, 3.8, -1.6, 0.6, 38]],
  };
  const UI = await import('game://play/ui2.js'), base = { ...UI.DEF, ...UI.KDF[id], ...(col ? { col: parseInt(col, 16) } : {}) }, L = [];
  for (const k of keys.split(',')) {
    if (/\d/.test(k)) { const s = {}; for (const q of k.split('+')) { const m = /^([a-z]+)([\d.]+)$/.exec(q); s[m[1]] = +m[2]; } const v = Object.keys(s).filter(q => V[q]); L.push([vk || (v.length > 1 ? 'all' : v[0]), k, s]); }
    else for (const it of PT.PARTS.find(p => p.key == k).items) if (PT.fits(id, k, it.id)) L.push([vk || k, k + it.id + ' ' + it.name, { [k]: it.id }]);
  }
  const N = +per || 5, W = 480, H = 300, jpg = [];
  for (let a0 = 0; a0 < L.length; a0 += N) {
    const Q = L.slice(a0, a0 + N), c = Math.max(...Q.map(q => V[q[0]].length)), S = document.createElement('canvas'), x = S.getContext('2d'); S.width = W * c; S.height = H * Q.length;
    for (let n = 0; n < Q.length; n++) {
      const [k, t, s] = Q[n]; UI.wear(g.pv, g.CARS[+i], { ...base, ...s }); for (let j = 0; j < 3; j++) { g.draw(); await w(40); }
      for (let j = 0; j < V[k].length; j++) {
        const [an, h, R, dz, ty, fov] = V[k][j], p = g.pv.root.position, a = g.P.yaw + (an * Math.PI) / 180, fx = Math.sin(g.P.yaw) * dz, fz = Math.cos(g.P.yaw) * dz;
        g.cam.position.set(p.x + fx + Math.sin(a) * R, p.y + h, p.z + fz + Math.cos(a) * R); g.cam.lookAt(p.x + fx, p.y + ty, p.z + fz); g.cam.fov = fov; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld();
        g.post.first = true; g.draw(); g.post.first = true; g.draw();
        const w = Math.min(cv.width, (cv.height * W) / H), hh = (w * H) / W; x.drawImage(cv, (cv.width - w) / 2, (cv.height - hh) / 2, w, hh, j * W, n * H, W, H);
      }
      x.font = '700 18px sans-serif'; x.fillStyle = '#000'; x.fillText(id + ' ' + t, 9, n * H + 21); x.fillStyle = '#ffd23a'; x.fillText(id + ' ' + t, 8, n * H + 20);
    }
    jpg.push(S.toDataURL('image/jpeg', 0.85));
  }
  return { ok: true, n: L.length, name, jpg };
})();
