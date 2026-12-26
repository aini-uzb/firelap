// Рисунки на всех машинах. На каждую машину лист: строка это рисунок (первая без рисунка), в строке левый борт, правый борт, сверху, 3/4 спереди, 3/4 сзади.
// args: "коды через пробел или all;рисунки 0,1,2… или all;номер на бортах;краска hex;цвет рисунка hex;стиль json;приставка файла;bad: проверка, что проверка ловит брак"
// Сама находит: «пусто» (рисунка не видно), «чужое» (рисунок не на краске), «двойник» (два разных рисунка одинаковы), «край» (регуляторы увели рисунок с машины).
// Листы check/shots/<приставка>_<код>.jpg
(async () => {
  const g = __g, T = await import('three'), UI = await import('game://play/ui2.js'), LV = await import('game://play/livery.js');
  const ag = (window.__args || '').split(';'), [ids, pat, num, col, lc, sty, pre, bad] = ['all', 'all', '63', '1c4f9c', 'f2efe6', '', 'lv', ''].map((d, i) => ag[i] || d);
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); window.__noin = 1; document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  const wait = ms => new Promise(q => setTimeout(q, ms)), W = 384, H = 176, r = g.r, scene = g.scene, L = pat == 'all' ? UI.LIV.map((_, i) => i).slice(1) : pat.split(',').map(Number), ST = sty ? JSON.parse(sty) : {}, out = [], res = {};
  g.OPT.tod = 0; g.OPT.wet = 0; g.todSet(); g.OPT.have = g.CARS.filter(c => c.pr).map(c => c.id);
  const A = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: 4 }), B = new T.WebGLRenderTarget(W, H, { depthBuffer: false }), oc = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 30), pc = new T.PerspectiveCamera(26, W / H, 0.1, 60);
  const fin = new T.ShaderMaterial({ vertexShader: 'varying vec2 v;void main(){v=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;uniform sampler2D t;uniform float e;void main(){vec4 c=texture2D(t,v);float a=clamp(c.a,0.,1.);vec3 q=c.rgb*e;if(e>0.){float m=max(q.r,max(q.g,q.b));q*=1./(1.+m*.62);q=pow(clamp(q*1.18,0.,1.),vec3(1./2.2));}else q=c.rgb;gl_FragColor=vec4(mix(vec3(.34,.36,.39)*step(.001,e),q,a),1.);}', uniforms: { t: { value: A.texture }, e: { value: 1 } }, depthTest: false, depthWrite: false, blending: T.NoBlending });
  const q2 = new T.Scene(), pl = new T.Mesh(new T.PlaneGeometry(2, 2), fin); pl.frustumCulled = false; q2.add(pl); const o2 = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const white = new T.MeshBasicMaterial({ color: 0xffffff }), black = new T.MeshBasicMaterial({ color: 0x000000, side: T.DoubleSide });
  const shoot = (cam, flat) => {
    const k = r.getClearAlpha(), cc = r.getClearColor(new T.Color()); cam.layers.mask = g.cam.layers.mask; cam.updateMatrixWorld(); g.U?.cam?.value.copy(cam.position);
    r.shadowMap.needsUpdate = false; r.setRenderTarget(A); r.setClearColor(0, 0); r.clear(); r.render(scene, cam); r.setClearColor(cc, k); fin.uniforms.e.value = flat ? 0 : g.post.fin.uniforms.exp0.value * 1.05;
    r.setRenderTarget(B); r.render(q2, o2); r.setRenderTarget(null); const b = new Uint8Array(W * H * 4); r.readRenderTargetPixels(B, 0, 0, W, H, b); return b;
  };
  const all = g.CARS.map((c, i) => [c, i]).filter(([c]) => !c.off && (ids == 'all' || ids.split(' ').includes(c.id)));
  for (const [c, i] of all) {
    if (!(await g.need(i))) { out.push('ПЛОХО: не загрузилась ' + c.id); continue; }
    delete g.OPT.cols[c.id]; g.OPT.sty[c.id] = { num: num || null, col: parseInt(col, 16), lc: parseInt(lc, 16), ...ST }; g.pickCar(i); await wait(60);
    const v = g.pv; g.UX.restyle(); v.mz.value = 9; for (let k = 0; k < 12; k++) { g.advance(1 / 60); } g.draw(); // тень и общая сетка
    const G = v.g, len = G.L[0] - G.L[1], hid = [], R = v.root; for (const o of scene.children) if (o !== R && !o.isLight && o.visible) { o.visible = false; hid.push(o); }
    R.updateMatrixWorld(true); v.uB.value.copy(v.body.matrixWorld).invert(); const at = (x, y, z) => v.body.localToWorld(new T.Vector3(x, y, z)), up = new T.Vector3(0, 1, 0).transformDirection(v.body.matrixWorld), fw = new T.Vector3(0, 0, 1).transformDirection(v.body.matrixWorld), mz = (G.L[0] + G.L[1]) / 2, hw = Math.max(len / 2 * 1.06, (G.H + 0.3) / 2 * W / H), hh = hw * H / W;
    const cams = [1, -1, 0, 2, 3].map(s => {
      if (s > 1) { const a = s == 2 ? 0.72 : Math.PI - 0.62; pc.position.copy(at(Math.sin(a) * len * 1.32, G.H + 0.95, mz + Math.cos(a) * len * 1.32)); pc.up.copy(up); pc.lookAt(at(0, G.H * 0.42, mz)); return pc.clone(); }
      oc.left = -hw; oc.right = hw; oc.top = hh; oc.bottom = -hh; oc.updateProjectionMatrix();
      if (s) { oc.position.copy(at(s * 8, G.H / 2, mz)); oc.up.copy(up); oc.lookAt(at(0, G.H / 2, mz)); } else { oc.position.copy(at(0, 9, mz)); oc.up.set(1, 0, 0).transformDirection(v.body.matrixWorld); oc.lookAt(at(0, 0, mz)); }
      return oc.clone();
    });
    v.bare?.(1); // заводская раскраска снята: сравниваем свою окраску с рисунком и без
    // где краска: всё остальное чёрное, стекло глухое
    const was = [], PM = new Set([v.p1, v.p2]); R.traverse(o => { if (o.isMesh) { was.push([o, o.material, o.layers.mask]); if (o.material.transparent) o.layers.mask = 0; /* краску за стеклом видно, это не брак */ o.material = PM.has(o.material) ? white : black; } });
    const paint = cams.map(q => { const b = shoot(q, 1), m = new Uint8Array(W * H); for (let p = 0; p < W * H; p++) m[p] = b[p * 4] > 20 ? 1 : 0; return m; }); for (const [o, m, l] of was) o.material = m, (o.layers.mask = l);
    const S = document.createElement('canvas'), x = S.getContext('2d'); S.width = W * 5; S.height = H * (L.length + 1);
    const put = (b, X, Y) => x.putImageData(new ImageData(new Uint8ClampedArray(b.buffer), W, H), X, Y), base = {}, seen = [], rr = (res[c.id] = {});
    for (const [row, k] of [0, ...L].entries()) {
      v.livery(k, parseInt(lc, 16), { ...UI.DEF, ...ST }); if (bad && row) { if (bad == 'empty') v.livery(0, 0); if (bad == 'glass') v.glM.color.setHex(0xff00ff); }
      const M = [];
      for (let j = 0; j < 5; j++) {
        const b = shoot(cams[j]); put(b, j * W, row * H); if (!row) { base[j] = b; continue; }
        const m = new Uint8Array(W * H); let n = 0, ot = 0, pn = 0; const a = base[j], P = paint[j];
        for (let p = 0; p < W * H; p++) { const d = Math.abs(a[p * 4] - b[p * 4]) + Math.abs(a[p * 4 + 1] - b[p * 4 + 1]) + Math.abs(a[p * 4 + 2] - b[p * 4 + 2]) > 36; if (P[p]) pn++; if (!d) continue; m[p] = 1; n++;
          // край краски: сглаживание захватывает соседнюю точку, это не брак
          const X = p % W; if (!P[p] && !P[p - 1] && !P[p + 1] && !P[p - W] && !P[p + W] && X > 1) ot++; }
        M.push([n / Math.max(1, pn), ot / Math.max(1, pn), m]);
      }
      if (!row) continue;
      const vis = Math.max(...M.map(q => q[0])), oth = Math.max(...M.map(q => q[1])), F = [];
      if (vis < 0.02 && k) F.push('пусто ' + (vis * 100).toFixed(1) + '%'); if (oth > 0.012) F.push('чужое ' + (oth * 100).toFixed(1) + '%');
      for (const [k2, m2] of seen) { let u = 0, s = 0; for (let j = 0; j < 5; j++) for (let p = 0; p < W * H; p += 3) { const a = M[j][2][p], b = m2[j][2][p]; u += a | b; s += a & b; } if (u && s / u > 0.93) F.push('двойник ' + k2); }
      seen.push([k, M]); rr[k] = [M.map(q => +(q[0] * 100).toFixed(1)), +(oth * 100).toFixed(2), F.join(', ')]; if (F.length) out.push(`ПЛОХО: ${c.id} ${k} ${UI.LIV[k]}: ${F.join(', ')}`);
      x.font = '700 15px sans-serif'; x.fillStyle = F.length ? '#ff5a4a' : '#fff'; x.fillText(k + ' ' + UI.LIV[k] + (F.length ? '  ' + F.join(', ') : ''), 6, row * H + 17);
    }
    x.font = '700 18px sans-serif'; x.fillStyle = '#ffd23a'; x.fillText(c.id + '  ' + c.name, 6, 20); if (bad == 'glass') v.glM.color.setHex(0x05090b);
    for (const o of hid) o.visible = true; v.livery(0, 0); v.bare?.(0); S.style.cssText = 'position:fixed;inset:0;z-index:99999'; S.toBlob && (await new Promise(q => { const f = new FileReader(); S.toBlob(b => { f.onload = () => { (window.__lvj ||= {})[c.id] = f.result; q(); }; f.readAsDataURL(b); }, 'image/jpeg', 0.86); }));
    delete g.OPT.sty[c.id]; const o = window.__lvj; window.__lvj = {}; (window.__lvo ||= {})[pre + '_' + c.id] = o[c.id];
  }
  return { ok: !out.some(s => /ПЛОХО/.test(s)), out, res, ext: window.__lvo };
})();
