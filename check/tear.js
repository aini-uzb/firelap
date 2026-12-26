// Отрыв бампера: номер и огонь выхлопа уходят вместе с ним, после починки всё на месте. args: "коды|all;снимки 1;приставка"
(async () => {
  const g = __g, [ids = 'all', pic = '', pre = 'tr'] = (window.__args || '').split(';'), T = g.T, out = [], ext = {}, cv = document.getElementById('gl'), w = t => new Promise(q => setTimeout(q, t)); let bad = 0;
  window.__noin = 1; localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); for (const k of ['how', 'over', 'acc']) { const e = document.getElementById(k); if (e) e.hidden = true; }
  const raf = window.requestAnimationFrame, L = g.CARS.map((c, i) => [c, i]).filter(([c]) => !c.off && (ids == 'all' || ids.split(' ').includes(c.id))); g.OPT.have = L.map(([c]) => c.id); g.OPT.tod = 0; g.OPT.wet = 0; g.todSet();
  for (const [c, i] of L) {
    if (!(await g.need(i))) { out.push(c.id + ': НЕ ЗАГРУЗИЛАСЬ'); bad++; continue; }
    g.pickCar(i); window.requestAnimationFrame = () => 0; await w(30); const V = g.pv, G = V.g, on = G.on || '__', tex = V.plate?.[3]; let pl = null; V.root.traverse(o => { if (o.isMesh && o.material.map === tex && tex) pl = o; });
    const under = (o, r) => { for (; o; o = o.parent) if (o === r) return true; return false; }, seen = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; }, S = document.createElement('canvas'), x = S.getContext('2d'); S.width = 1440; S.height = 270;
    const shot = k => { if (!pic) return; const p = V.root.position, q = g.P.yaw + 2.75, R = 5.2; for (let j = 0; j < 2; j++) { g.cam.position.set(p.x + Math.sin(q) * R, p.y + 1.1, p.z + Math.cos(q) * R); g.cam.up.set(0, 1, 0); g.cam.lookAt(p.x - Math.sin(g.P.yaw) * 1.4, p.y + 0.55, p.z - Math.cos(g.P.yaw) * 1.4); g.cam.fov = 32; g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(); g.post.first = true; g.draw(); } const m = Math.min(cv.width / 480, cv.height / 270); x.drawImage(cv, (cv.width - 480 * m) / 2, (cv.height - 270 * m) / 2, 480 * m, 270 * m, k * 480, 0, 480, 270); };
    const fire = () => { V.fire = 1; V.update ? 0 : 0; g.advance(1 / 60); V.fire = 1; return V.flame.visible; }, P0 = V.pn[on[0]], P1 = V.pn[on[1]], er = [];
    if (tex && !pl) er.push('номера нет на машине'); if (pl && P0 && !under(pl, P0.g)) er.push('номер не на своей панели');
    shot(0); if (V.pn.u) g.tearP(V, g.P, 'u'); if (on[0] == 't' && V.pn.t) g.tearP(V, g.P, 't');
    if (pl && P0 && 'ut'.includes(on[0]) && seen(pl) && under(pl, V.root)) er.push('номер висит в воздухе'); for (let k = 0; k < 24; k++) { g.advance(1 / 60); if (k % 6 == 0) g.draw(); } shot(1);
    V.repair(); for (const q of g.loose || []) q.o && q.o.parent?.remove(q.o); if (pl && !(seen(pl) && under(pl, V.root))) er.push('после починки номера нет'); shot(2);
    out.push(`${c.id}: номер на «${on[0]}», трубы на «${on[1]}» ${er.length ? 'ПЛОХО: ' + er.join(', ') : 'ok'}`); if (er.length) bad++; if (pic) ext[pre + '_' + c.id] = S.toDataURL('image/jpeg', 0.86); window.requestAnimationFrame = raf; await w(10);
  }
  return { ok: !bad, bad, out, ext };
})();
