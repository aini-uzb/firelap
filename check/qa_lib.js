// Общее для сценариев qa_*.js: const { g, w, run, is, bad, say, end } = (await import('./check/qa_lib.js')).qa();
export const qa = () => {
  const g = window.__g, out = [], S = { ok: true }, $ = i => document.getElementById(i), w = t => new Promise(q => setTimeout(q, t));
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', localStorage.getItem('pk_tutd') || '1');
  const h = $('how'); if (h) h.hidden = true;
  const say = t => out.push(t), bad = t => { S.ok = false; out.push('ПЛОХО: ' + t); };
  const J = JSON.stringify, is = (n, a, b) => (J(a) === J(b) ? out.push('верно: ' + n) : bad(`${n}: ${J(a)} вместо ${J(b)}`)), yes = (n, a, t = '') => (a ? out.push('верно: ' + n) : bad(n + (t !== '' ? ': ' + (typeof t == 'string' ? t : J(t)) : '')));
  addEventListener('beforeunload', () => window.__bye || console.error('Страницу перезагрузили посреди сценария, карта ' + g.OPT.map + ', ступень ' + g.OPT.stage + '. Последнее: ' + out.slice(-8).join(' / ')));
  const errs = []; addEventListener('error', e => errs.push(e.message + ' ' + (e.error?.stack || '').split('\n').slice(1, 4).join(' < '))); addEventListener('unhandledrejection', e => errs.push('' + (e.reason?.stack || e.reason)));
  // seconds of world time; stops early when until() is true
  const run = (s, until, dt = 1 / 60) => { const n = Math.round(s / dt); for (let i = 0; i < n; i++) { g.advance(dt); if (until?.()) return (i + 1) * dt; } return s; };
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem('pk_' + k)) ?? d; } catch { return d; } }, put = (k, v) => localStorage.setItem('pk_' + k, J(v));
  const vis = e => { e = typeof e == 'string' ? $(e) : e; return !!e && !e.hidden && !!e.getClientRects().length && getComputedStyle(e).visibility != 'hidden'; };
  const till = async (f, s = 5) => { for (let i = 0; i < s * 20; i++) { if (f()) return true; await w(50); } return false; };
  // что вылезло за край, обрезано или не по-русски
  const cut = (n, root = document.body) => {
    const B = [];
    for (const e of root.querySelectorAll('*')) {
      if (e.closest('#load,#touch,#credit') || !e.offsetParent || !e.childNodes.length || ![...e.childNodes].some(q => q.nodeType == 3 && q.data.trim())) continue;
      const cs = getComputedStyle(e); if (cs.visibility == 'hidden' || cs.opacity < 0.05) continue;
      const c = e.closest('.x-card'); if (c && c.style.opacity < 0.9) continue;
      const r = e.getBoundingClientRect(); if (!r.width) continue;
      const sc = e.closest('.x-list,.x-rows,.x-chips') || (c && c.getAttribute('aria-pressed') != 'true'); // лента карточек листается, крайние уходят за край нарочно
      if (!sc && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) B.push('за краем: ' + e.textContent.slice(0, 40));
      if (e.scrollWidth > e.clientWidth + 2 && cs.overflowX != 'visible') B.push('обрезано: ' + e.textContent.slice(0, 40));
      if (/undefined|NaN|null|\[object/.test(e.textContent)) B.push('мусор: ' + e.textContent.slice(0, 60));
    }
    // соседние надписи не должны налезать друг на друга
    const R = new Map(), rg = document.createRange(); const MC = document.createElement('canvas').getContext('2d'); /* у крупного шрифта поля строки больше самих букв, меряем буквы */ for (const e of root.querySelectorAll('*')) { if (e.closest('#load,#touch,#credit,.x-card,.x-task,#hud') || !e.offsetParent) continue; for (const q of e.childNodes) if (q.nodeType == 3 && q.data.trim()) { const c = getComputedStyle(e); if (c.visibility == 'hidden' || c.opacity < 0.05) continue; rg.selectNodeContents(q); let r = rg.getBoundingClientRect(); if (r.width > 1) { MC.font = c.font; const m = MC.measureText(q.data.trim()); r = { left: r.left, right: r.right, top: r.top + Math.max(0, m.fontBoundingBoxAscent - m.actualBoundingBoxAscent), bottom: r.bottom - Math.max(0, m.fontBoundingBoxDescent - m.actualBoundingBoxDescent) }; r.height = r.bottom - r.top; const p = e.parentElement; (R.get(p) || R.set(p, []).get(p)).push([r, q.data.trim().slice(0, 24)]); } } }
    for (const L of R.values()) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const [a, s] = L[i], [b, t] = L[j], x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (x > 4 && y > 0.5 * Math.min(a.height, b.height)) B.push(`налезает: «${s}» на «${t}»`); }
    B.length ? bad(n + ': ' + [...new Set(B)].join(' | ')) : say(n + ': чисто');
  };
  const end = () => { if (errs.length) bad('ошибки страницы: ' + [...new Set(errs)].join(' ; ')); return { ok: S.ok, out }; };
  // окна меню долетели до места: на занятом компьютере это дольше обычного
  const still = async () => { for (let i = 0; i < 60; i++) { if (!document.getAnimations().some(a => a.playState == 'running' && isFinite(a.effect?.getComputedTiming().endTime))) return; await w(100); } };
  return { g, $, w, out, say, bad, is, yes, run, get, put, vis, till, cut, still, end, errs, args: (window.__args || '').split(';') };
};
