// Старт заезда. Гонку заводят только главная кнопка экрана и кнопка испытания дня: одно нажатие, один заезд.
// Карточки и переключатели лишь меняют выбор. Трасса выбирается отдельно от открытой карты (OPT.dmap): сцена сменится вместе со стартом
import { trackOf, hasTrack } from './tracks.js';
import { CAREER } from './modes.js';

// что входит в один набор условий: он целиком едет на другую карту через перезапуск игры
const KEYS = ['mode', 'tod', 'wet', 'laps', 'rv', 'lvl', 'pk', 'tr', 'obs', 'arm', 'dmg', 'fair'];

export function initFlow(g, K) {
  const { OPT, CARS } = g,
    F = { busy: 0 };
  if (!hasTrack(OPT.dmap)) OPT.dmap = OPT.map | 0;

  F.track = () => trackOf(K.tab() == 'way' ? CAREER[OPT.stage].map | 0 : OPT.dmap);
  // почему перед стартом игре надо перезапуститься: другая карта или другая графика. Пусто, если не надо
  F.why = () => {
    const t = F.track();
    return t.id != OPT.map ? 'Загрузка карты, до минуты' : g.gfx() ? 'Новая графика: перезапуск, до минуты' : '';
  };
  F.take = () => {
    const s = { map: OPT.dmap, car: CARS[OPT.car].id };
    for (const k of KEYS) if (OPT[k] !== undefined) s[k] = OPT[k];
    return s;
  };
  F.put = s => {
    if (!s) return;
    for (const k of KEYS) if (s[k] !== undefined) OPT[k] = s[k];
    OPT.dmap = hasTrack(s.map) ? s.map : OPT.map | 0;
    const i = CARS.findIndex(c => c.id == s.car && !c.off);
    if (i >= 0 && i != OPT.car && g.has(i)) g.pick(i);
    g.save();
    for (const k of ['tod', 'rv']) g.apply(k);
  };
  F.go = () => {
    if (F.busy || !g.has(g.want())) return;
    F.busy = 1;
    g.save();
    const it = { stage: K.tab() == 'way' ? OPT.stage : null, set: F.take() };
    F.why() ? g.travel(it, F.track().id) : g.launch(it);
  };
  F.done = () => (F.busy = 0);
  return F;
}
