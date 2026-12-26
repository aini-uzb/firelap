// Что копится в памяти: много коротких заездов подряд, байты по видам. args: "сколько заездов;сколько секунд каждый"
(async () => {
  const { g, w, say, end, args, run } = (await import('./check/qa_lib.js')).qa(), { Cargo } = await import('./cargo.js'); const N = +(args[0] || 24), S = +(args[1] || 8);
  window.__noin = 1; window.__auto = 0.95; g.OPT.laps = 1;
  const MB = n => Math.round(n / 1048576), geo = (G, set) => { for (const a of [...Object.values(G.attributes || {}), G.index]) { const b = (a?.data || a)?.array?.buffer; if (b) set.add(b); } }, sum = s => { let n = 0; for (const b of s) n += b.byteLength; return MB(n); };
  for (let i = 0; i <= N; i++) {
    g.OPT.mode = i % 8; g.OPT.tod = i % 4; g.UX.pick(g.CARS.indexOf(g.UX.LIVE[i % 6])); if (args[2]) { g.MENU.flow.go(); for (let k = 0; k < 400 && g.st != 'grid' && g.st != 'race'; k++) { await w(50); g.advance(1 / 60); } } else g.start(); run(S, () => g.st == 'finish'); g.draw(); await w(120); if (args[2]) { dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); await w(150); document.getElementById('tomenu')?.click(); await w(300); }
    if (i % 4) continue; const m = await snap('gc'), A = new Set(), B = new Set(), C = new Set();
    g.scene.traverse(o => o.geometry && geo(o.geometry, A)); for (const p of Cargo.all.values()) for (const q of [...p.list.map(q => q[0]), ...[...p.kit.values()].flat().map(q => q[1]), ...p.wheel.flat(2).map(q => q[0])]) geo(q.geometry, B); for (const v of g.GAR.rv.values()) v.root.traverse(o => o.geometry && geo(o.geometry, C));
    let au = 0; const seen = new Set(), ab = b => { if (b?.getChannelData && !seen.has(b)) seen.add(b), (au += b.length * b.numberOfChannels * 4); }; for (const b of Object.values(g.snd?.b || {})) ab(b); let en = 0; for (const e of Object.values(g.snd?.eb || {})) for (const b of [...e.on, ...e.off]) en += b.length * b.numberOfChannels * 4;
    say(`заезд ${i} ${g.st}, соперники ${g.riv.map(c => g.CARS[g.GAR.g.RV?.[c.vi]?.[0]]?.id ?? '?').join(' ')}: скрипты ${m[0]}, файлы ${m[1]} | сцена ${sum(A)}, посылки ${sum(B)} (${Cargo.all.size}), соперники ${sum(C)} (${g.GAR.rv.size}), звуки ${MB(au)}, моторы ${MB(en)} (${Object.keys(g.snd?.eb || {}).length}) | сеток ${g.r.info.memory.geometries}`);
  }
  return end();
})();
