// Где на самом деле видна стена дома у края дороги: луч наружу на высоте борта, сравнение с тем, где держит физика. args: шаг в точках;сколько точек
(async () => {
  const g = __g, T = g.trk, G = T.gr, THREE = g.T || g.THREE, SO = g.SO, [st, max] = (window.__args || '7;900').split(';').map(Number);
  localStorage.setItem('pk_tut1', '1'); window.__noin = 1; await new Promise(q => setTimeout(q, 200)); const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
  const LT = G.lots.filter(l => !l.inner).map(l => ({ l, P: G.cor(l.x, l.z, l.w, l.d, l.ry) }));
  const wallAt = (i, q) => { const ox = T.x[i], oz = T.z[i], dx = T.tz[i] * q, dz = -T.tx[i] * q; let b = 1e9, L = null; for (const { l, P } of LT) { if (Math.abs(l.x - ox) + Math.abs(l.z - oz) > 120) continue; for (let k = 0; k < 4; k++) { const p = P[k], r = P[(k + 1) % 4], ex = r[0] - p[0], ez = r[1] - p[1], D = dx * ez - dz * ex; if (Math.abs(D) < 1e-6) continue; const t = ((p[0] - ox) * ez - (p[1] - oz) * ex) / D, u = ((p[0] - ox) * dz - (p[1] - oz) * dx) / D; if (t > 0 && u >= 0 && u <= 1 && t < b) (b = t), (L = l); } } return [b, L]; };
  g.scene.updateMatrixWorld(true); const M = []; const ext = new THREE.Vector3();
  g.scene.traverse(o => { if (!o.isMesh || !o.visible || !o.geometry?.attributes?.position || o.material?.transparent && o.material.opacity < 0.1) return; let q = o, v = 1; while (q) { if (!q.visible) v = 0; q = q.parent; } if (!v) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (!o.isInstancedMesh) M.push(o); });
  const rc = new THREE.Raycaster(); rc.layers.enableAll(); const R = [], big = {}, by = {}; let n = 0; const t0 = performance.now();
  for (const sd of [0, 1]) for (let i = 0; i < T.N && n < max && performance.now() - t0 < 1e5; i += st) {
    if (SO.E.S[sd][i >> 1]) continue; const s = i * T.ds; if ((s > G.TA - 4 && s < G.TB + 4) || G.inGal(s, 2)) continue; const q = sd ? -1 : 1, [t, l] = wallAt(i, q); if (t > 40) continue; n++;
    const W = G.wl[i], o = new THREE.Vector3(), d = new THREE.Vector3(T.tz[i] * q, 0, -T.tx[i] * q); let best = 9, who = '';
    for (const h of [0.45, 0.9]) { o.set(T.x[i] + d.x * (W - 0.25), T.gy(T.x[i] + d.x * (W - 0.25), T.z[i] + d.z * (W - 0.25)) + h, T.z[i] + d.z * (W - 0.25)); rc.set(o, d); rc.near = 0; rc.far = 4; for (const m of M) { const H = []; try { m.raycast(rc, H); } catch (e) { continue; } for (const k of H) if (k.distance < best) (best = k.distance), (who = (m.name || m.material?.name || m.geometry.type) + '/' + (m.isInstancedMesh ? 'inst' : 'mesh') + '/' + (m.material?.customProgramCacheKey?.() + '').slice(0, 14)); } }
    const a = best - 0.25; R.push([i, sd, +(t - W).toFixed(2), +a.toFixed(2), l.shop ? 'лавка' : 'дом' + l.st, who]); if (n % 4 == 0) await new Promise(q => setTimeout(q, 0));
  }
  const H = {}; for (const r of R) { const k = r[4] + ' ' + (r[3] > 3 ? 'не видно' : (r[2] - r[3]).toFixed(1)); H[k] = (H[k] || 0) + 1; }
  window.requestAnimationFrame = raf; return { ok: true, n, ms: Math.round(performance.now() - t0), meshes: M.length, H, R: R.slice(0, 60).map(r => r.join(' ')) };
})();
