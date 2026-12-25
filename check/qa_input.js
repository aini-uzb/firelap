// Управление настоящими нажатиями. args: keys | pad | menu | focus
(async () => {
  const { g, $, w, say, bad, is, yes, run, get, put, vis, till, cut, end, args } = (await import('./check/qa_lib.js')).qa();
  const P = g.P, T = g.trk, K = c => snap('key:' + c), D = c => snap('down:' + c), U = c => snap('up:' + c), feed = () => $('feed').textContent + '|' + $('msg').textContent;
  window.__noin = 1; window.__auto = 0; g.OPT.kc = 0; g.OPT.tr = 0;
  const go = (m = 7) => { g.OPT.mode = m; g.setCur(null); g.start(); run(14, () => g.st == 'race'); }, at = (s, v) => { P.wr = null; P.dmg = 0; P.ghost = 0; P.place(s, 0); P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.speed = v; P.om.fill(v / 0.362); P.gear = Math.max(2, Math.ceil(v / 13)); };
  const what = args[0], paused = () => g.UX.pausedNow();
  if (what == 'keys') {
    go(0); g.riv.forEach(c => { c.arm = []; c.fcd = 999; c.place(-400, 0); });
    for (const [c, n] of [['KeyW', 'W'], ['ArrowUp', 'стрелка вверх']]) { at(1500, 5); await D(c); run(1.5); const v = P.speed; await U(c); yes(n + ' газ', v > 10, v); }
    for (const [c, n] of [['KeyS', 'S'], ['ArrowDown', 'стрелка вниз']]) { at(1500, 40); await D(c); run(1.2); const v = P.speed; run(4); yes(n + ' тормозит', v < 30, v); yes(n + ' потом едет назад', P.speed < -1, P.speed); await U(c); }
    for (const [c, s, n] of [['KeyA', 1, 'A влево'], ['KeyD', -1, 'D вправо'], ['ArrowLeft', 1, 'стрелка влево'], ['ArrowRight', -1, 'стрелка вправо']]) { at(1500, 25); await D(c); run(0.15); yes(n, g.I.st * s > 0.5, g.I.st); await U(c); }
    at(1500, 34); await D('KeyW'); await D('Space'); await D('KeyA'); run(0.5); yes('пробел с рулём: занос', !!P.ds); run(1.2); await U('Space'); await U('KeyA'); await U('KeyW'); run(1);
    for (const c of ['ShiftLeft', 'ShiftRight', 'KeyN']) { at(1500, 30); P.nos = 1; await D(c); run(0.3); yes(c + ': нитро', P.nosOn && P.nosM == 1, [P.nosOn, P.nosM]); await U(c); run(0.6); await w(400); }
    at(1500, 30); P.nos = 1; await K('ShiftLeft'); await K('ShiftLeft'); run(0.2); is('Shift дважды: двойное нитро', P.nosM, 2); run(3); await w(400);
    at(1500, 30); P.arm = [0, 5]; P.mag = 0; for (let i = 0; i < 3; i++) { await K('KeyE'); run(0.3); } is('E трижды: очередь вся вышла', P.arm, [5]); at(1500, 30); P.arm = [5, 1]; await K('ControlRight'); run(0.1); is('правый Ctrl: выстрел', P.arm, [1]);
    at(1500, 30); P.arm = [1, 5]; await K('KeyX'); run(0.1); is('X коротко: назад', P.arm, [5]); at(1500, 30); P.arm = [1, 5]; await D('KeyX'); await w(260); run(0.1); is('X долго: смотрит назад, ещё не стреляет', [document.body.classList.contains('lb'), P.arm.length], [true, 2]); await U('KeyX'); run(0.1); is('X отпустил: выстрел и взгляд вперёд', [document.body.classList.contains('lb'), P.arm.length], [false, 1]);
    await D('KeyB'); run(0.1); is('B: взгляд назад', document.body.classList.contains('lb'), true); await U('KeyB'); run(0.1); is('B отпустил', document.body.classList.contains('lb'), false);
    P.arm = [1, 5, 2]; await K('KeyQ'); is('Q: следующая способность', P.arm, [5, 2, 1]); await K('KeyZ'); is('Z: выбросил первую', P.arm, [2, 1]); P.arm = []; await K('KeyE'); yes('E без способностей: подсказка', feed().includes('Пусто'), feed()); await K('KeyZ'); yes('Z без способностей: подсказка', feed().includes('нечего'), feed());
    P.place(1500, 5); P.x += 6; await K('KeyR'); yes('R: возврат на трассу', Math.abs(P.d) < 3.1 && P.speed >= 0 && $('msg').textContent.includes('Возврат'), [P.d, $('msg').textContent]);
    const c0 = get('cam', 0), C = []; for (let i = 0; i < 4; i++) { await K('KeyC'); run(0.1); C.push(get('cam')); } is('C: четыре вида по кругу', C, [1, 2, 3, 0].map(i => (i + c0) % 4));
    const m0 = g.snd.on; await K('KeyM'); const m1 = g.snd.on; await K('KeyM'); is('M: звук выключен и включён', [m1, g.snd.on], [!m0, m0]);
    await K('KeyF'); await w(100); is('F: фото', [g.UI2.ph.on, vis('photo')], [1, true]); await K('KeyF'); await w(100); is('F ещё раз: обратно в гонку', [!!g.UI2.ph.on, paused()], [false, false]);
    await K('KeyF'); await w(80); await K('Escape'); await w(80); say(`Esc в фото: фото ${!!g.UI2.ph.on}, пауза ${paused()}, окно паузы ${vis('over')}`); yes('Esc в фото не оставляет игру зависшей', !g.UI2.ph.on || vis('photo'), [g.UI2.ph.on, vis('photo')]); if (g.UI2.ph.on) { bad('Esc не закрывает фото'); g.UI2.photo(0); } if (paused()) await K('Escape');
    // фото с паузы: закрыл и снова на паузе, а не в застывшей игре
    await K('Escape'); $('pph').click(); await w(80); is('фото с паузы: окно паузы спрятано', [vis('photo'), vis('over')], [true, false]); await K('Escape'); is('закрыл фото: снова окно паузы', [vis('photo'), vis('over'), paused()], [false, true, true]);
    P.arm = [1, 5]; const px = P.x; await K('KeyE'); await K('KeyR'); await K('KeyZ'); await K('KeyX'); is('на паузе не стреляет и не возвращает машину', [P.arm, P.x], [[1, 5], px]); await K('Escape');
    for (const c of ['Escape', 'KeyP']) { await K(c); is(c + ': пауза', [paused(), vis('over')], [true, true]); await K(c); is(c + ' ещё раз: дальше', [paused(), vis('over')], [false, false]); }
    await K('Digit1'); yes('цифры без друзей ничего не ломают', g.st == 'race'); await K('Tab'); yes('Tab ничего не ломает', g.st == 'race');
    // сразу все клавиши
    for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyX', 'KeyB']) await D(c); run(3); for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'KeyX', 'KeyB']) await U(c); run(1); yes('все клавиши сразу', Number.isFinite(P.x) && g.st == 'race');
    // Esc на огнях
    g.start(); run(2); is('решётка', g.st, 'grid'); await K('Escape'); is('Esc на огнях: пауза', [paused(), vis('over')], [true, true]); await K('Escape'); run(8); is('поехали', g.st, 'race');
  }
  if (what == 'menu') {
    // пауза: стрелки, Enter, пробел; настройки поверх паузы: ползунок стрелками, Esc закрывает по одному
    go(0); await K('Escape'); await w(300); const A = () => document.activeElement?.textContent.trim().slice(0, 20); is('на паузе выбрано «Продолжить»', A(), 'Продолжить'); await K('ArrowDown'); is('вниз: «Заново»', A(), 'Заново'); await K('ArrowDown'); await K('ArrowDown'); is('вниз: «Арсенал»', A(), 'Арсенал'); await K('Enter'); await w(250); is('Enter открыл справочник', vis('book'), true); await K('Escape'); await w(80); is('Esc закрыл только справочник', [vis('book'), vis('over'), paused()], [false, true, true]); $('pbook').focus(); await K('ArrowDown'); is('вниз: «Настройки»', A(), 'Настройки'); await K('Enter'); await w(300); is('Enter открыл настройки', vis('sets'), true);
    document.querySelectorAll('#sets .x-wing.l .x-key[aria-pressed]')[3].click(); await w(200); const r = document.querySelector('#sets input[type=range]'); r.focus(); const v0 = +r.value; await K('ArrowRight'); await w(50); yes('ползунок двигается стрелкой и на паузе', +r.value > v0, [v0, +r.value]);
    const seg = document.querySelectorAll('#sets .x-seg button'); const q = [...seg].find(b => b.getAttribute('aria-pressed') != 'true'); q.focus(); const t = q.textContent; const fps0 = g.OPT.fps; document.querySelectorAll('#sets .x-wing.l .x-key[aria-pressed]')[2].click(); await w(150); const vb = [...document.querySelectorAll('#sets .x-row')].find(d => d.textContent.includes('Вибрация')).querySelectorAll('button')[1]; vb.focus(); await K('Space'); await w(80); is('пробел нажимает выбранную кнопку и на паузе', g.OPT.vib, 0); g.OPT.vib = 1;
    document.activeElement?.blur?.(); await K('KeyP'); is('P под настройками паузу не снимает', [vis('sets'), paused()], [true, true]);
    await K('Escape'); await w(80); is('Esc закрыл только настройки', [vis('sets'), vis('over'), paused()], [false, true, true]); await K('Escape'); is('Esc: снова едем', [vis('over'), paused()], [false, false]);
    // итоги: Esc ведёт в меню, Enter повторяет
    g.OPT.mode = 4; g.start(); run(14, () => g.st == 'race'); g.RUN.left = 0.02; run(5); await w(200); is('итоги', [g.st, vis('over')], ['finish', true]); say('на итогах выбрано: ' + A()); await K('ArrowDown'); say('вниз: ' + A()); await K('Escape'); await w(300); is('Esc на итогах ведёт в меню', g.st, 'menu');
    // меню: Enter на главной запускает гонку
    if (g.st != 'menu') { $('tomenu').click(); await w(200); } g.tabTo('home'); document.activeElement?.blur?.(); await K('Enter'); await w(200); is('Enter на главной: на старт', g.st, 'grid'); await K('Escape'); $('tomenu').click(); await w(200);
    // ввод имени не запускает ничего лишнего
    g.tabTo('net'); await w(200); const nm = document.querySelector('.x-page[data-p=net] input'); nm.focus(); nm.select(); for (const c of ['KeyQ', 'KeyE', 'KeyW']) await K(c); await w(100); is('имя набирается, машина не меняется', nm.value, 'qew'); nm.focus(); nm.value = ''; nm.oninput(); g.tabTo('home');
  }
  if (what == 'focus') {
    go(0); at(1500, 30); await D('KeyW'); await D('KeyX'); await w(260); run(0.2); dispatchEvent(new Event('blur')); run(0.5); await w(50); say(`после потери окна: пауза ${paused()}, газ ${g.I.th}, назад ${document.body.classList.contains('lb')}`); yes('окно потеряно: пауза', paused()); if (!paused()) await K('Escape'); await K('Escape'); run(0.5); is('вернулся: газ не залип, взгляд вперёд', [g.I.th, document.body.classList.contains('lb')], [0, false]); await U('KeyW'); await U('KeyX');
    // размеры окна прямо в гонке
    for (const z of ['1280x720', '2560x1440', '3440x1440', '1024x768', '1920x1080']) { await snap('size:' + z); run(1); await w(300); const [W, H] = z.split('x').map(Number); is(z + ': картинка по размеру окна', [innerWidth, innerHeight, Math.abs(g.cam.aspect - W / H) < 0.01, g.r.domElement.clientWidth, g.st], [W, H, true, W, 'race']); cut('приборы ' + z, $('hud')); await snap(`check/shots/qi_${W}.png`); }
  }
  if (what == 'pad') {
    const G = { connected: true, index: 0, id: 'поддельный', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), vibrationActuator: { playEffect: (t, o) => ((G.vb = (G.vb || 0) + 1), Promise.resolve()) } }; navigator.getGamepads = () => [G, null, null, null];
    const B = (i, v = 1) => ((G.buttons[i].pressed = v > 0.5), (G.buttons[i].value = v)), tap = async i => { B(i); run(0.05); await w(120); B(i, 0); run(0.05); await w(120); };
    g.tabTo('home'); await w(200); const A = () => document.activeElement?.textContent.trim().slice(0, 24); const S = []; for (const i of [13, 13, 15, 12, 14]) { await tap(i); S.push(A()); } say('крестовина по главной: ' + S.join(' > ')); yes('крестовина ходит', new Set(S).size > 2); document.querySelector('.x-key[data-to=way]').focus(); await tap(0); await w(300); is('A открыл карьеру', $('menu').dataset.w, 'way'); await tap(5); await w(300); is('RB: соседняя вкладка, гараж', $('menu').dataset.w, 'car'); const c0 = g.OPT.car; await tap(7); await w(400); yes('RT сменил машину', g.OPT.car != c0); await tap(6); await w(400); is('LT вернул машину', g.OPT.car, c0); await tap(1); await w(300); is('B ведёт назад', $('menu').dataset.w, 'home');
    g.OPT.mode = 0; document.activeElement?.blur?.(); $('xgo').focus(); await tap(0); await w(300); is('A на «Гонка»: на старт', g.st, 'grid'); run(12, () => g.st == 'race'); g.riv.forEach(c => { c.arm = []; c.fcd = 999; });
    at(1500, 10); B(7, 1); run(1.5); yes('RT газ', P.speed > 15, P.speed); B(7, 0); B(6, 1); const v = P.speed; run(0.8); yes('LT тормоз', P.speed < v - 5, [v, P.speed]); B(6, 0); G.axes[0] = -1; run(0.1); yes('стик влево', g.I.st > 0.5, g.I.st); G.axes[0] = 0.05; run(0.1); is('мёртвая зона стика', Math.abs(g.I.st), 0); G.axes[0] = 0;
    at(1500, 34); B(7, 1); B(0, 1); G.axes[0] = -1; run(0.5); yes('A и стик: занос', !!P.ds); B(0, 0); G.axes[0] = 0; run(1.5); P.nos = 1; B(5, 1); run(0.3); yes('RB нитро', P.nosOn); B(5, 0); run(0.5); await w(400); P.nos = 1; await tap(1); say('B один раз: нитро ' + P.nosM); at(1500, 30); P.nos = 1; for (let i = 0; i < 2; i++) { B(5, 1); run(0.05); B(5, 0); run(0.05); } run(0.1); is('RB дважды: двойное', P.nosM, 2); B(7, 0); run(3);
    P.arm = [5, 1]; await tap(2); is('X выстрел', P.arm, [1]); P.arm = [1, 5]; await tap(12); is('вверх: следующая способность', P.arm, [5, 1]); await tap(13); is('вниз: выбросить', P.arm, [1]); P.arm = [1, 5]; await tap(4); is('LB: назад', P.arm.length, 1); const cm = get('cam', 0); await tap(3); is('Y: вид', get('cam'), (cm + 1) % 4); await tap(3); await tap(3); await tap(3); await tap(8); yes('Back: возврат на трассу', $('msg').textContent.includes('Возврат'), $('msg').textContent);
    P.wr = null; P.hit = 0; const vb = G.vb || 0; g.HU.o?.rumble; at(1500, 40); P.arm = [1]; await tap(2); yes('вибрация идёт на геймпад', (G.vb || 0) > vb, G.vb);
    await tap(9); is('Start: пауза', [paused(), vis('over')], [true, true]); await tap(9); is('Start ещё раз: дальше', [paused(), vis('over')], [false, false]); if (!paused()) await tap(9); await tap(1); is('B на паузе: дальше', [paused(), vis('over')], [false, false]); if (paused()) await K('Escape');
    if (!paused()) await tap(9); await tap(13); await tap(13); await tap(13); await tap(13); await tap(0); await w(300); is('настройки с паузы геймпадом', vis('sets'), true); await tap(1); await w(200); is('B закрыл настройки, пауза осталась', [vis('sets'), paused()], [false, true]); await tap(1); await w(100); if (paused()) await K('Escape');
    g.OPT.mode = 4; g.start(); run(2); await tap(9); is('Start на огнях: пауза', paused(), true); if (paused()) await K('Escape'); run(14, () => g.st == 'race'); g.RUN.left = 0.02; run(5); await w(500); is('итоги', vis('over'), true); await tap(1); await w(400); is('B на итогах ведёт в меню', g.st, 'menu');
    // геймпад выдернули посреди гонки
    g.OPT.mode = 7; g.start(); run(14, () => g.st == 'race'); B(7, 1); run(1); G.connected = false; run(1); is('геймпад отключился: газ не залип', g.I.th, 0);
  }
  return end();
})();
