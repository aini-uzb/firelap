// Каталог трасс: один на меню, карьеру, комнату, рекорды и настройки. id лежит в сохранении и не меняется, порядок в списке свободный.
// Длина, высоты, трамплины и схема посчитаны из геометрии: tools/tracks.mjs. Новые трассы дописываются в конец
import { DATA } from './tracks_data.js';
import { NEWTRACKS } from './tracks_new.js';
import { glowLine } from './glow.js';

export const TRACKS = [
  { id: 0, n: 'Город', sn: 'Город', s: 'Проспекты, набережная, крыши и дома насквозь', k: 22, tip: 'Крыши и залы режут путь, но въезд в них узкий' },
  { id: 1, n: 'Лес и холмы', sn: 'Лес', s: 'Деревня, озеро, ущелье и каменный мост', k: 23, tip: 'Связки поворотов. Береги нитро до выхода на прямую' },
  { id: 2, n: 'Побережье', sn: 'Море', s: 'Море, пальмы, серпантин и тоннели в скалах', k: 24, tip: 'На спуске с гор тормози заранее' },
  { id: 3, n: 'Красный каньон', sn: 'Каньон', s: 'Красные скалы, кактусы и городок старателей', k: 25, tip: 'Длинные прямые. Держи защиту на открытых местах' },
]
  .map((t, i) => ({ kind: 'full', film: 1, ...t, ...DATA[i] }))
  .concat(NEWTRACKS.filter(t => t.ready).map(t => ({ ...t, k: t.shot, film: t.kind == 'full' ? 1 : 0 }))); // ролик есть у каждой большой карты (assets/film/map<номер>.webm). Новая трасса появляется в меню, когда проверена (tools/tracks_new.mjs)

// карта по номеру; пропала из игры: города хватит всегда
export const trackOf = id => TRACKS.find(t => t.id == id) || TRACKS[0];
export const hasTrack = id => TRACKS.some(t => t.id == id);
export const km = t => (t.len / 1000).toFixed(1).replace('.', ',') + ' км';
export const cutsText = t => (t.cuts.length ? t.cuts.length + '' : 'нет');

// схема трассы на холсте: тот же почерк, что у карты в гонке. Короткие пути жёлтые
export function drawTrack(c, t, pad = 0.09) {
  const x = c.getContext('2d'),
    W = c.width,
    k = (W * (1 - pad * 2)) / 1000,
    P = L => L.split(' ').map(q => q.split(',').map(v => v * k + W * pad)),
    run = (L, z) => x => {
      L.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
      if (z) x.closePath();
    },
    u = W / 19;
  x.clearRect(0, 0, W, W);
  for (const q of t.cuts) glowLine(x, run(P(q)), u, 0.42, [255, 176, 0], '#ffe27a');
  glowLine(x, run(P(t.line), 1), u, 0.78);
  const [a, b] = P(t.start)[0];
  x.fillStyle = '#fff';
  x.beginPath();
  x.arc(a, b, u * 0.55, 0, 7);
  x.fill();
}
