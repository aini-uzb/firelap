// Ролики: вступление при первом запуске и по одному на главу карьеры. Сняты самой игрой (check/film.js), собраны tools/film/make.py, лежат в assets/film.
// Пока ролик на экране, мир под ним не рисуется (on). Пропустить можно любой клавишей, мышью и геймпадом
import { el, key, calm } from './glass.js';
export function initFilm(g) {
  const F = { on: false };
  let box = null,
    end = null;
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
      const v = el('video');
      v.src = 'assets/film/' + k + '.webm';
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
      document.body.append(box);
      F.on = true;
      let pad = 0,
        done = 0;
      const poll = setInterval(() => {
        const p = [...(navigator.getGamepads?.() || [])].find(Boolean)?.buttons.some(q => q.pressed);
        if (p && pad === 1) end?.();
        pad = p ? 2 : 1; // кнопку, которой ролик открыли, сначала надо отпустить
      }, 60);
      const dead = setTimeout(() => v.currentTime < 0.05 && end?.(), 4000); // файл не прочитался: не держим чёрный экран
      end = () => {
        if (done) return;
        done = 1;
        end = null;
        clearInterval(poll);
        clearTimeout(dead);
        removeEventListener('keydown', skip, true);
        F.on = false;
        if (o.snd) g.hush(0);
        const e = box;
        box = null;
        e.classList.add('out');
        setTimeout(() => {
          v.pause();
          v.removeAttribute('src');
          v.load();
          e.remove();
        }, 420);
        ok(true);
      };
      addEventListener('keydown', skip, true);
      box.addEventListener('pointerdown', skip);
      v.onended = v.onerror = () => end?.();
      v.play().catch(() => end?.());
    });
  // каждый ролик сам показывается один раз, дальше только по кнопке
  F.once = async (k, o) => {
    if (window.__noin || window.__auto || window.__test) return false; // проверкам ролики ни к чему
    const S = g.store.get('films', []);
    if (S.includes(k)) return false;
    S.push(k);
    g.store.set('films', S);
    return F.play(k, o);
  };
  // глава карьеры: once показывает один раз, иначе по кнопке
  F.chapter = (k, m, once) => F[once ? 'once' : 'play']('map' + k, { cap: 'Глава ' + (k + 1), name: m.n, sub: m.s });
  return F;
}
