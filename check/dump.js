// Снимок твёрдого мира для сухого стенда tools/phys/world.mjs: ограда, предметы, деревья, стоянки. Стенд гоняет настоящую физику без видеокарты
(async () => {
  const g = __g, T = g.trk, W = g.W, PL = g.PL, r = v => +v.toFixed(4), M = m => m.elements.map(r);
  const S = s => ({ k: s.id || s.k, i: s.i, u0: s.u0, u1: s.u1, g0: s.g0, g1: s.g1, alt: s.alt && S(s.alt), fx: s.fx0 ?? s.fx, m: M(s.m) }), F = W.fence;
  const o = {
    map: T.land?.id || 'город', N: T.N, L: T.L,
    wl: [...T.wl].map(r), wr: [...T.wr].map(r),
    fence: F && { sec: F.sec.map(L => { const a = []; L.forEach((s, n) => a.push([n, S(s)])); return a; }), room: F.room.map(a => [...a].map(r)), wall: F.wall?.map(L => { const a = []; L.forEach((h, n) => a.push([n, r(h.x), r(h.z), +h.ox.toFixed(6), +h.oz.toFixed(6)])); return a; }), cut: (F.cut || []).map(b => b.map(L => L.map(S))) },
    solid: (W.solid || []).map(s => ({ k: s.k, m: M(s.m), a: s.a, b: s.b, h: s.h, y0: s.y0, g: s.g ? 1 : 0 })),
    trees: (W.trees || []).map(t => [r(t.x), r(t.y), r(t.z), r(t.s0 || t.s), r(t.r || 0), t.k]),
    props: (PL.PL || []).map(L => L.map(e => [r(e.x), r(e.y), r(e.z), r(e.a), e.ob ? 1 : 0])),
    parked: (PL.parked || []).map(e => [r(e.x), r(e.y), r(e.z), r(e.yaw), e.k]),
    ramps: T.ramps.map(q => ({ s: q.s, d: q.d, w: q.w, L: q.L, t: q.t, i: q.i })),
    P: { fL: g.P.fL, rL: g.P.rL, hw: g.P.hw, nW: g.P.nW },
  };
  return { ok: true, out: [JSON.stringify(o)] };
})();
