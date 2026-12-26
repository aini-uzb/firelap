// Клавиши: каждое действие переназначается, занятая клавиша меняется местами, в гонке слушается новая, а прежняя молчит
(async () => {
  const { g, $, w, say, bad, is, yes, run, get, vis, cut, end } = (await import('./check/qa_lib.js')).qa();
  const KB = g.KY;
  const P = g.P, ev = (t, c) => (document.activeElement && document.activeElement !== document.body ? document.activeElement : document.body).dispatchEvent(new KeyboardEvent(t, { code: c, key: c, bubbles: true, cancelable: true })),
    K = c => (ev('keydown', c), ev('keyup', c)), D = c => ev('keydown', c), U = c => ev('keyup', c), M = c => snap('key:' + c);
  const q = k => document.querySelector(`#sets [data-k="${k}"]`), line = () => document.querySelector('.x-kbtop .x-text')?.textContent || '';
  window.__noin = 1; window.__auto = 0; g.OPT.kc = 0; g.OPT.tr = 0;
  const page = () => { g.UI2.openSets(); [...document.querySelectorAll('#sets .x-wing.l .x-key')].find(b => b.textContent.includes('Клавиши')).click(); };
  const bind = async (k, c) => { q(k).click(); await w(5); K(c); await w(5); };
  KB.reset(); g.tabTo('home'); page(); await w(500); cut('страница клавиш', $('sets')); await snap('check/shots/keys_1.png'); say('раздел «Клавиши» открыт: ' + document.querySelectorAll('.x-kbr').length + ' действий');
  yes('кнопка сброса спит, пока всё обычное', document.querySelector('.x-reset').disabled);
  q('fire0').click(); await w(200); await snap('check/shots/keys_2.png'); is('ждёт клавишу', [q('fire0').textContent, KB.wait], ['Жми', true]); K('Escape'); is('Esc: без перемен, окно на месте', [q('fire0').textContent, KB.wait, $('sets').hidden], ['E', false, false]);
  await bind('fire0', 'KeyQ'); is('Q занята: поменялись', [KB.keys('fire'), KB.keys('swap')], [['KeyQ', 'ControlRight'], ['KeyE']]); say(line()); await snap('check/shots/keys_3.png');
  await bind('fire0', 'KeyE'); is('вернул назад', [KB.keys('fire'), KB.keys('swap')], [['KeyE', 'ControlRight'], ['KeyQ']]);
  await bind('perk1', 'KeyR'); is('пустая ячейка забирает клавишу', [KB.keys('perk'), KB.keys('reset')], [['KeyV', 'KeyR'], []]); yes('сказано, что клавиши больше нет', /больше нет/.test(line()), line()); is('пустое действие видно', q('reset0').textContent, 'Нет');
  q('perk1').click(); K('Delete'); is('Delete убирает', KB.keys('perk'), ['KeyV']); await bind('reset0', 'KeyR'); is('R снова своя', KB.keys('reset'), ['KeyR']);
  await bind('gas0', 'ArrowUp'); is('внутри строки меняются местами', KB.keys('gas'), ['ArrowUp', 'KeyW']);
  q('gas0').click(); dispatchEvent(new WheelEvent('wheel', { deltaY: 100, cancelable: true })); yes('колесо на газ не ставится', !KB.keys('gas').includes('WheelDown') && /не подойд/.test(line()), line()); is('ожидание снято', KB.wait, false);
  q('cam1').click(); dispatchEvent(new WheelEvent('wheel', { deltaY: 100, cancelable: true })); is('колесо на вид ставится', KB.keys('cam'), ['KeyC', 'WheelDown']);
  { q('fire1').click(); await w(80); const b = q('fire1'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' })); is('левая кнопка мыши: выстрел', KB.keys('fire'), ['KeyE', 'Mouse0']); }
  q('drop0').click(); await w(80); q('swap0').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' })); is('щелчок по другой кнопке не назначает мышь', [KB.keys('drop'), KB.wait, q('drop0').textContent], [['KeyZ'], false, 'Z']);
  // всё подряд на новые клавиши
  const NEW = { gas: 'KeyI', brk: 'KeyK', lf: 'KeyJ', rt: 'KeyL', hb: 'KeyU', nos: 'KeyO', fire: 'Numpad1', back: 'Numpad2', swap: 'Numpad3', drop: 'Numpad4', perk: 'Numpad5', look: 'Numpad6', cam: 'Numpad7', reset: 'Numpad8', pause: 'Numpad9', photo: 'Numpad0', mute: 'NumpadAdd', s1: 'KeyT', s2: 'KeyY', s3: 'KeyG', s4: 'KeyH', s5: 'Comma', s6: 'Period' };
  KB.reset(); g.UI2.closeSets(); page(); for (const [a, c] of Object.entries(NEW)) { q(a + '1')?.classList.contains('none') || (q(a + '1').click(), K('Delete')); await bind(a + '0', c); if (String(KB.keys(a)) != c) bad(a + ' не назначилось: ' + KB.keys(a)); }
  is('назначены все действия', KB.ALL.length, Object.keys(NEW).length); await w(200); await snap('check/shots/keys_4.png'); is('сохранено', Object.keys(get('keys').k).length, KB.ALL.length); g.UI2.closeSets();
  // в гонке
  g.OPT.mode = 0; g.setCur(null); g.start(); run(14, () => g.st == 'race'); g.riv.forEach(c => { c.arm = []; c.fcd = 999; c.place(-400, 0); });
  const at = (s, v) => { P.wr = null; P.dmg = 0; P.ghost = 0; P.place(s, 0); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.speed = v; P.om.fill(v / 0.362); P.gear = Math.max(2, Math.ceil(v / 13)); };
  at(1500, 5); D('KeyW'); run(1.2); const v0 = P.speed; U('KeyW'); yes('старый газ молчит', v0 < 8, v0); at(1500, 5); D('KeyI'); run(1.5); const v1 = P.speed; U('KeyI'); yes('новый газ везёт', v1 > 10, v1);
  at(1500, 40); D('KeyK'); run(1.2); yes('новый тормоз', P.speed < 30, P.speed); U('KeyK'); at(1500, 25); D('KeyJ'); run(0.15); yes('влево', g.I.st > 0.5, g.I.st); U('KeyJ'); D('KeyL'); run(0.15); yes('вправо', g.I.st < -0.5, g.I.st); U('KeyL');
  at(1500, 34); D('KeyI'); D('KeyU'); D('KeyJ'); run(0.5); yes('занос', !!P.ds); U('KeyU'); U('KeyJ'); U('KeyI'); run(1); at(1500, 30); P.nos = 1; D('KeyO'); run(0.3); yes('нитро', P.nosOn); U('KeyO'); run(0.6); await w(400); P.nos = 1; K('KeyO'); K('KeyO'); run(0.2); is('двойное нитро', P.nosM, 2); run(3); await w(400);
  at(1500, 30); P.arm = [5, 1]; K('KeyE'); run(0.1); is('старый выстрел молчит', P.arm, [5, 1]); K('Numpad1'); run(0.1); is('новый выстрел', P.arm, [1]); P.arm = [1, 5]; K('Numpad2'); run(0.1); is('назад', P.arm, [5]); P.arm = [1, 5, 2]; K('Numpad3'); is('слоты', P.arm, [5, 2, 1]); K('Numpad4'); is('убрать', P.arm, [2, 1]); P.arm = [];
  D('Numpad6'); run(0.1); is('взгляд назад', document.body.classList.contains('lb'), true); U('Numpad6'); run(0.1); is('и обратно', document.body.classList.contains('lb'), false); const c0 = get('cam', 0); K('Numpad7'); is('вид', get('cam'), (c0 + 1) % 4);
  P.place(1500, 5); P.x += 6; K('Numpad8'); yes('возврат', $('msg').textContent.includes('Возврат'), $('msg').textContent); K('Numpad9'); is('пауза', [g.UX.pausedNow(), vis('over')], [true, true]); await w(300); K('Numpad9'); is('снова в гонку', g.UX.pausedNow(), false); K('Numpad0'); await w(100); is('фото', !!g.UI2.ph.on, true); K('Numpad0'); await w(100); is('фото закрыто', !!g.UI2.ph.on, false); const m0 = g.snd.on; K('NumpadAdd'); is('звук', g.snd.on, !m0); K('NumpadAdd');
  K('Escape'); is('Esc всегда пауза', g.UX.pausedNow(), true); page(); q('gas0').click(); K('KeyI'); is('на паузе настройки работают, машина стоит', [KB.keys('gas'), g.UX.pausedNow()], [['KeyI'], true]); g.UI2.closeSets(); K('Escape');
  // настоящие нажатия, не из страницы
  await M('Escape'); await w(100); is('настоящий Esc', g.UX.pausedNow(), true); $('tomenu').click(); await w(900);
  g.TUT.open(); await w(400); await snap('check/shots/keys_5.png'); cut('как играть с новыми клавишами', $('how')); g.TUT.close(); page(); document.querySelector('.x-reset').click(); await w(100); yes('всё вернулось', KB.same(), JSON.stringify(get('keys'))); [...document.querySelectorAll('.x-kbtop .x-opt')][1].click(); await w(300); await snap('check/shots/keys_6.png'); cut('геймпад', $('sets')); [...document.querySelectorAll('.x-kbtop .x-opt')][0].click(); g.UI2.closeSets(); KB.reset();
  return end();
})()
