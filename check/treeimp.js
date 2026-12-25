// Картинки деревьев издалека: каждое дерево карты с четырёх сторон, цвет, наклоны и вырез. args: имя карты (sea, red). Собирает их python -P tools/land/trees.py imp имя
(async () => {
  const T = await import('three'), g = __g, r = g.r, nm = window.__args || 'sea', out = {};
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
  await new Promise(q => setTimeout(q, 150));
  const meta = await (await fetch(`assets/trees_${nm}.json`)).json(), buf = await (await fetch(`assets/trees_${nm}.bin`)).arrayBuffer(), TX = {};
  const tex = async n => (TX[n] ||= await new T.TextureLoader().loadAsync('assets/' + n).then(t => ((t.colorSpace = T.SRGBColorSpace), (t.wrapS = t.wrapT = /^bark/.test(n) ? T.RepeatWrapping : T.ClampToEdgeWrapping), (t.anisotropy = 8), t)));
  const geo = o => {
    const G = new T.BufferGeometry(), p = new Int16Array(buf, ...o.p), n = p.length / 4, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), q = new Int8Array(buf, ...o.n), u = new Int16Array(buf, ...o.u);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = p[i * 4 + k] * o.ps / 32767; N[i * 3 + k] = q[i * 4 + k] / 127; } U[i * 2] = u[i * 2] * o.us / 32767; U[i * 2 + 1] = u[i * 2 + 1] * o.us / 32767; }
    G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setAttribute('uv', new T.BufferAttribute(U, 2)); G.setIndex(new T.BufferAttribute(new Uint16Array(buf, ...o.i), 1));
    return G;
  };
  const mat = (map, tint, leaf, R) => new T.ShaderMaterial({ side: 2, uniforms: { map: { value: map }, c: { value: new T.Vector3(...tint) }, md: { value: 0 }, R: { value: R } },
    vertexShader: 'varying vec2 vU;varying vec3 vN,vP;void main(){vU=uv;vP=position;vN=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D map;uniform vec3 c;uniform float md,R;varying vec2 vU;varying vec3 vN,vP;void main(){vec4 a=texture2D(map,vU);${leaf ? 'if(a.a<.42)discard;' : ''}vec3 k=a.rgb*c;k=mix(k*12.92,1.055*pow(max(k,1e-5),vec3(1./2.4))-.055,step(.0031308,k));vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;${leaf ? 'n=normalize(n*.55+(viewMatrix*vec4(normalize(vP-vec3(0.,R*1.,0.)+vec3(0.,.15*R,0.)),0.)).xyz*.65);' : ''}gl_FragColor=md<.5?vec4(k,1.):md<1.5?vec4(n*.5+.5,1.):vec4(1.);}` });
  const C = 1024, rt = new T.WebGLRenderTarget(C, C, { samples: 4 }), cam = new T.OrthographicCamera(), px = new Uint8Array(C * C * 4), h = C / 2;
  const oc = r.getClearColor(new T.Color()), oa = r.getClearAlpha();
  for (let k = 0; k < meta.length; k++) {
    const m = meta[k], S = new T.Scene(), R = m.R, M = [mat(await tex(`bark_${m.bk}.jpg`), m.bt, 0, R), mat(await tex(`leaf_${m.lt}.webp`), m.tint, 1, R)];
    S.add(new T.Mesh(geo(m.B), M[0]), new T.Mesh(geo(m.L), M[1]));
    Object.assign(cam, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 400 }); cam.updateProjectionMatrix();
    for (const [md, t] of [[0, 'a'], [1, 'n'], [2, 'm']]) {
      const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = h * 4; cv.height = h;
      for (const q of M) q.uniforms.md.value = md;
      for (let v = 0; v < 4; v++) {
        const an = v * Math.PI / 2; cam.position.set(Math.sin(an) * 200, R, Math.cos(an) * 200); cam.up.set(0, 1, 0); cam.lookAt(0, R, 0); cam.updateMatrixWorld();
        r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); const tm = r.toneMapping; r.toneMapping = 0; r.render(S, cam); r.toneMapping = tm;
        r.readRenderTargetPixels(rt, 0, 0, C, C, px); r.setRenderTarget(null);
        const im = x.createImageData(h, h), d = im.data;
        for (let j = 0; j < h; j++) { const y0 = (C - 1 - j * 2) * C * 4, y1 = y0 - C * 4; for (let i = 0; i < h; i++) { const o = (j * h + i) * 4, p = y0 + i * 8, q = y1 + i * 8; for (let e = 0; e < 3; e++) d[o + e] = (px[p + e] + px[p + 4 + e] + px[q + e] + px[q + 4 + e]) / 4; d[o + 3] = 255; } }
        x.putImageData(im, v * h, 0);
      }
      out[t + k] = cv.toDataURL('image/png');
    }
  }
  r.setClearColor(oc, oa);
  window.requestAnimationFrame = raf; // последний снимок ждёт живых кадров
  return { ok: true, кадры: Object.entries(out).map(([k, v]) => k + ' ' + v) };
})();
