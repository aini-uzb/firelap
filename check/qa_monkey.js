// Обезьяна: жмёт клавиши и кнопки, меняет окна, режимы и машины как попало. Ищет ошибки, застывшую игру, NaN и минус на счету. args: зерно;шагов;1 = со всеми сценами
(async () => {
  const { g, $, w, say, bad, run, vis, end, errs, args } = (await import('./check/qa_lib.js')).qa();
  let s = +args[0] || 1; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647), pick = L => L[(R() * L.length) | 0], N = +args[1] || 1200, P = g.P, log = [], T0 = performance.now();
  if (args[2] != '1') window.__noin = 1; g.OPT.laps = 1; g.CASH = 30000; g.UX.spend(0);
  const K = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyN', 'KeyE', 'KeyX', 'KeyB', 'KeyQ', 'KeyZ', 'KeyR', 'KeyC', 'KeyF', 'KeyP', 'KeyM', 'Escape', 'Enter', 'Digit1', 'Tab', 'ControlRight'], down = new Set();
  const ev = (t, c) => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent(t, { code: c, key: c, bubbles: true, cancelable: true }));
  const NOT = /Выход|Выйти|Скачать|Загруз|Скопир|Создать комнату|Войти|Снимок|Лес|Город$|Низкая|Средняя|Высокая|Ультра|Сбросить|Отправить/, top = () => ['ask', 'how', 'sets', 'over', 'photo'].map($).find(e => vis(e)) || (g.st == 'menu' ? $('menu') : null);
  const A = {
    key: () => { const c = pick(K); if (down.has(c)) { ev('keyup', c); down.delete(c); return '-' + c; } ev('keydown', c); if (R() < 0.5) { ev('keyup', c); return c; } down.add(c); return '+' + c; },
    btn: () => { const t = top(); if (!t) return ''; const L = [...t.querySelectorAll('button')].filter(b => !b.disabled && vis(b) && !NOT.test(b.textContent) && b.id != 'xexit'); if (!L.length) return ''; const b = pick(L); b.click(); return 'кнопка «' + b.textContent.trim().slice(0, 22) + '»'; },
    tab: () => { if (g.st != 'menu') return ''; const t = pick(['home', 'way', 'mode', 'net', 'car', 'shop', 'task']); g.tabTo(t); return 'окно ' + t; },
    go: () => { if (g.st != 'menu' || g.SC.on) return ''; g.OPT.mode = (R() * 8) | 0; g.OPT.lvl = (R() * 4) | 0; g.OPT.tod = (R() * 4) | 0; g.headUI(); $('xgo').click(); return 'старт ' + g.MODES[g.OPT.mode].n; },
    arm: () => { if (g.st != 'race') return ''; const k = (R() * 15) | 0; P.arm = [k, (R() * 15) | 0]; g.riv.forEach(c => { if (R() < 0.3) c.arm = [(R() * 15) | 0]; }); g.fireArm(R() < 0.4 ? 1 : 0); return 'заряд ' + k; },
    crash: () => { if (g.st != 'race' || R() < 0.7) return ''; R() < 0.5 ? g.crashMe(0, 0, 1, 'Кимура', (R() * 15) | 0) : g.riv.length && g.wreckCar(pick(g.riv), 5, [3, 2, 1], 1, 1); return 'авария'; },
    jump: () => { if (g.st != 'race' || P.wr || R() < 0.6) return ''; const q = R() * g.trk.L; P.place(q, R() * 12 - 6); P.lapN = 1; P.vx = Math.sin(P.yaw) * 60 * R(); P.vz = Math.cos(P.yaw) * 60 * R(); return 'на ' + Math.round(q); },
    line: () => { if (g.st != 'race' || R() < 0.85) return ''; if (g.M.time) g.RUN.left = 0.1; else { P.wr || P.place(g.trk.L - 20, 0); P.lapN = 1; P.vx = Math.sin(P.yaw) * 50; P.vz = Math.cos(P.yaw) * 50; } return 'к черте'; },
    kill: () => { if (g.st != 'race' || !g.riv[0] || R() < 0.6) return ''; const c = pick(g.riv); if (!c.wr && !c.out) { c.dmg = 1; g.wreckCar(c, 5, [3, 2, 1], 1, 1); g.killOf(c, 1); } return 'сбил'; },
    blur: () => { if (R() < 0.8) return ''; dispatchEvent(new Event('blur')); down.clear(); return 'окно потеряно'; },
    size: () => { if (R() < 0.8) return ''; dispatchEvent(new Event('resize')); return 'размер'; },
    set: () => { const k = pick(['obs', 'arm', 'kc', 'pk', 'dmg', 'sens', 'tc', 'line', 'vib', 'tr', 'rv']); g.OPT[k] = k == 'rv' ? pick([1, 3, 5, 7]) : (R() * 3) | 0; g.UX.apply(k); return k + '=' + g.OPT[k]; },
  };
  const W = ['key', 'key', 'key', 'key', 'key', 'btn', 'btn', 'tab', 'go', 'go', 'arm', 'arm', 'crash', 'jump', 'line', 'kill', 'blur', 'size', 'set']; let froze = 0, races = 0, fins = 0, was = g.st, n = 0, B = 0;
  const wrong = t => { if (B++ < 6) bad(`шаг ${n}: ${t}. До этого: ${log.slice(-9).join(', ')}`); };
  // первый кадр, где у машины игрока появилось не число: какие поля и что было кадром раньше
  let ok = {}, caught = 0;
  const trap = () => {
    if (caught) return false;
    const q = {}, badF = [];
    for (const k in P) { const v = P[k]; if (typeof v == 'number') { q[k] = v; if (v !== v) badF.push(k); } else if (v && (Array.isArray(v) || ArrayBuffer.isView(v)) && v.length < 9 && [...v].some(e => typeof e == 'number' && e !== e)) badF.push(k + '[]'); }
    if (badF.length && Object.keys(ok).length) { caught = 1; bad(`шаг ${n}: не число в ${badF.join(',')}; состояние ${g.st}, режим ${g.M.id}, кувырок ${!!P.wr}; кадром раньше ${JSON.stringify(ok, (k, v) => (typeof v == 'number' ? +v.toFixed(4) : v))}`); }
    ok = q; return false;
  };
  for (n = 0; n < N && performance.now() - T0 < 190000; n++) {
    let d = ''; try { d = A[pick(W)](); } catch (e) { wrong('ошибка ' + (e.stack || e).split('\n').slice(0, 3).join(' ')); } if (d) log.push(d);
    const t = g.U.time.value; try { run(0.05 + R() * 0.9, trap, pick([1 / 144, 1 / 60, 1 / 30, 1 / 20])); } catch (e) { wrong('ошибка в кадре ' + (e.stack || e).split('\n').slice(0, 3).join(' ')); }
    if (n % 12 == 0) { try { g.draw(); } catch (e) { wrong('ошибка рисования ' + e.message); } } if (n % 5 == 0 || g.SC.on) await w(g.SC.on ? 60 : 4);
    if (errs.length) { wrong('ошибка страницы ' + errs.splice(0).join(' ; ')); }
    if (!Number.isFinite(P.x + P.z + P.yaw + P.vx + P.dist + P.nos + P.dmg)) { wrong('NaN у игрока'); break; } if (g.riv.some(c => !Number.isFinite(c.x + c.z + c.v))) { wrong('NaN у соперника'); break; } if (!Number.isFinite(g.CASH) || g.CASH < 0) { wrong('счёт ' + g.CASH); break; }
    await null; // классы открытых окон ставятся сразу после нажатия, но не в той же строке
    const stop = g.UX.pausedNow() && !g.UI2.ph.on; if (stop && !vis('over') && !vis('sets') && !vis('book')) wrong('на паузе без окна паузы'); if (!stop && g.st == 'race' && vis('over') && !g.UI2.ph.on) wrong('окно паузы поверх идущей гонки');
    if (g.st == 'menu' && (vis('hud') || vis('over'))) wrong('в меню висят приборы или итоги'); if (g.st != 'menu' && vis('menu') && !g.SC.on) wrong('меню поверх гонки');
    froze = g.st != 'menu' && !g.UX.pausedNow() && !g.UI2.ph.on && g.U.time.value === t ? froze + 1 : 0; if (froze > 25) { wrong('мир стоит без паузы'); froze = 0; }
    if (g.st != was) { if (g.st == 'grid') races++; if (g.st == 'finish') fins++; was = g.st; }
    if (g.st == 'finish' && R() < 0.05) { run(4); if (!vis('over') && args[2] != '1') wrong(`итогов нет: пауза ${g.UX.pausedNow()}, фото ${!!g.UI2.ph.on}, настройки ${vis('sets')}, сцена «${g.SC.on}», режим ${g.M.id}, стало ${g.st}`); }
  }
  say(`зерно ${args[0] || 1}: шагов ${n}, заездов ${races}, финишей ${fins}, на счету ${g.CASH}, геометрий ${g.r.info.memory.geometries}, элементов ${document.querySelectorAll('*').length}`);
  return end();
})();
