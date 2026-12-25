// Из чего состоит загрузка: времена этапов, сколько шейдерных программ и чем отличаются похожие. args: "сколько строк"
(async () => {
  const g = __g, r = g.r, by = {}, L = r.info.programs, pr = r.properties, own = new Map();
  const see = (m, w) => { if (!m) return; for (const q of [].concat(m)) { const p = pr.get(q); for (const e of p.programs?.values?.() || []) { const s = own.get(e) || own.set(e, new Set()).get(e); s.add(w + ':' + (q.type || '').replace('Material', '') + '#' + (q.customProgramCacheKey?.() || '').replace(/\s+/g, ' ').slice(0, 24)); } } };
  const go = (root, w) => root.traverse(o => { see(o.material, w); see(o.customDepthMaterial, w + '-тень'); });
  const V = g.views(); go(g.scene, 'сцена'); go(g.W.group, 'город'); V.forEach((v, i) => v && go(v.root, i ? 'соперник' : 'игрок')); if (g.FXL) go(g.FXL.scene, 'эффекты');
  for (const k in g.post) if (g.post[k]?.isMaterial) see(g.post[k], 'обработка');
  const nm = p => { const s = own.get(p); return s ? [...s].slice(0, 4).join(' | ') : 'не в сцене'; };
  // одинаковое начало ключа: одна и та же основа, разные признаки
  const rows = L.map(p => ({ id: p.id, k: p.cacheKey, n: nm(p), t: p.type, u: p.usedTimes }));
  const cnt = {}; for (const e of rows) { const k = e.t + ' ' + (/#(.*?)( \||$)/.exec(e.n)?.[1] ?? '?'); (cnt[k] ||= []).push(e); }
  const diff = E => { if (E.length < 2) return ''; const A = E.map(e => e.k.split(',')); const n = Math.max(...A.map(a => a.length)), D = []; for (let i = 0; i < n; i++) { const s = new Set(A.map(a => (a[i] ?? '').slice(0, 18))); if (s.size > 1) D.push(i + ':' + [...s].slice(0, 6).join('/')); } return D.slice(0, 12).join('  '); };
  return { ok: true, этапы: window.__boot, полоса: window.__ldT, программ: L.length, группы: Object.entries(cnt).sort((a, b) => b[1].length - a[1].length).map(([k, E]) => `${E.length} × ${k} [${[...new Set(E.flatMap(e => e.n.split(' | ').map(q => q.split(':')[0])))].join(',')}] ${diff(E)}`) };
})();
