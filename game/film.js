// Ролики: вступление при первом запуске и по одному на главу карьеры. Сняты самой игрой (check/film.js), собраны tools/film/make.py, лежат в assets/film.
// Пока ролик на экране, мир под ним не рисуется (up). Пропустить можно любой клавишей, мышью и геймпадом
import { el, key, calm } from './glass.js';
export function initFilm(g) {
  const F = { on: false, up: false }; // on ролик запущен, up уже закрыл экран
  let box = null,
    end = null,
    pre = null;
  // новое вступление увидит и тот, кто уже смотрел старое
  const id = k => (k == 'intro' ? 'intro29' : k);
  const video = k => {
    const v = el('video');
    v.preload = 'auto';
    v.src = 'assets/film/' + k + '.webm';
    return v;
  };
  // вступление начинаем читать ещё под экраном загрузки
  F.ready = k => {
    if (!calm && !window.__noin && !window.__auto && !window.__test && !g.store.get('films', []).includes(id(k))) pre = { k, v: video(k) };
  };
  const skip = e => {
    if (e.type == 'keydown' && /^(F\d+|Shift|Control|Alt|Meta)/.test(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    end?.();
  };
  // k имя файла, o: { cap строка над названием, name крупно, sub ниже, snd со звуком }
  // g: store, vol() громкость, hush(да/нет) приглушить музыку меню
  F.play = (k, o = {}) =>
    new Promise(ok => {
      if (F.on || calm) return ok(false);
      const v = pre?.k == k ? pre.v : video(k);
      pre = null;
      v.muted = !o.snd; // у вступления своя дорожка: музыка и голос
      if (o.snd) (v.volume = Math.min(1, Math.max(0, g.vol())), g.hush(1));
      v.playsInline = true;
      box = el('div', '');
      box.id = 'film';
      const t = el('div', 'fl-t');
      if (o.cap) t.append(el('span', '', o.cap));
      if (o.name) t.append(el('b', '', o.name));
      if (o.sub) t.append(el('p', '', o.sub));
      const b = key('Пропустить', () => end?.(), 'sm');
      box.append(v, el('i', 'fl-a'), el('i', 'fl-b'), t, b);
      // чёрного экрана не держим: показываем, когда первый кадр готов, а не прочитался файл за восемь секунд, идём дальше
      F.on = true;
      let pad = 0,
        done = 0,
        shown = 0;
      const show = () => {
        if (shown || done) return;
        shown = F.up = 1;
        document.body.append(box);
        v.play().catch(() => end?.());
      };
      v.onloadeddata = show;
      if (v.readyState >= 2) queueMicrotask(show);
      const poll = setInterval(() => {
        const p = [...(navigator.getGamepads?.() || [])].find(Boolean)?.buttons.some(q => q.pressed);
        if (p && pad === 1) end?.();
        pad = p ? 2 : 1; // кнопку, которой ролик открыли, сначала надо отпустить
      }, 60);
      const dead = setTimeout(() => v.currentTime < 0.05 && end?.(), 8000);
      end = () => {
        if (done) return;
        done = 1;
        end = null;
        clearInterval(poll);
        clearTimeout(dead);
        removeEventListener('keydown', skip, true);
        F.on = F.up = false;
        if (o.snd) g.hush(0);
        const e = box;
        box = null;
        g.bad = v.error?.message || (shown ? '' : 'не успел');
        e.classList.add('out');
        setTimeout(() => {
          v.pause();
          v.removeAttribute('src');
          v.load();
          e.remove();
        }, 420);
        ok(!!shown);
      };
      addEventListener('keydown', skip, true);
      box.addEventListener('pointerdown', skip);
      v.onended = v.onerror = () => end?.();
      if (v.error) end();
    });
  // друг начал гонку: ролик закрывается сам
  F.stop = () => end?.();
  // каждый ролик сам показывается один раз, дальше только по кнопке
  F.once = async (k, o) => {
    if (window.__noin || window.__auto || window.__test) return false; // проверкам ролики ни к чему
    const S = g.store.get('films', []);
    if (S.includes(id(k))) return false;
    const ok = await F.play(k, o);
    if (ok) g.store.set('films', [...g.store.get('films', []), id(k)]); // не успел загрузиться: покажем в следующий раз
    return ok;
  };
  // глава карьеры: once показывает один раз, иначе по кнопке
  F.chapter = (k, m, once) => F[once ? 'once' : 'play']('map' + m.id, { cap: 'Глава ' + (k + 1), name: m.n, sub: m.s });
  return F;
}
