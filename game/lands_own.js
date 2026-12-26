// Новые самостоятельные локации: рельеф, путь, участки. Только числа, как в lands.js. Постройки: tash.js и другие.
export function own({ LES, noise, ridge, cl, ss, mix, bump, poly, pit, mid }) {
  const lands = {};
  // ломаная со скруглёнными углами: канал идёт ровно вдоль дороги, как она поворачивает
  const round = P => {
    const o = [];
    P.forEach((v, i) => {
      const p = P[i - 1],
        q = P[i + 1];
      if (!p || !q || !v[2]) return o.push([v[0], v[1]]);
      const un = (a, b) => {
          const l = Math.hypot(a[0] - b[0], a[1] - b[1]);
          return [(a[0] - b[0]) / l, (a[1] - b[1]) / l];
        },
        A = un(p, v),
        B = un(q, v),
        th = Math.acos(cl(A[0] * B[0] + A[1] * B[1], -1, 1)),
        t = v[2] / Math.tan(th / 2),
        ml = Math.hypot(A[0] + B[0], A[1] + B[1]),
        k = v[2] / Math.sin(th / 2),
        c = [v[0] + ((A[0] + B[0]) / ml) * k, v[1] + ((A[1] + B[1]) / ml) * k],
        a0 = Math.atan2(v[1] + A[1] * t - c[1], v[0] + A[0] * t - c[0]),
        a1 = Math.atan2(v[1] + B[1] * t - c[1], v[0] + B[0] * t - c[0]),
        d = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0));
      for (let j = 0; j <= 14; j++) o.push([c[0] + Math.cos(a0 + (d * j) / 14) * v[2], c[1] + Math.sin(a0 + (d * j) / 14) * v[2]]);
    });
    return o;
  };
  // ---------- «Ташкент · Свет кольца»: старт под эстакадой, бульвар с чинарами, набережная канала в два уровня, тоннель под парком, стеклянный квартал, длинная дуга к финишу
  const CANAL = round([
    [700, 1607],
    [1377, 926],
    [1828, 464, 258],
    [1715, -4, 72],
    [2189, -226],
    [3300, -783],
  ]);
  lands.tash = {
    ...LES,
    id: 'tash',
    own: 'tash', // чьи постройки
    set: 'urb', // чьи поверхности земли: газоны, плитка, бетон
    look: 'tash',
    lay: { soil: 'pave', need: 'leaf', mrok: 'crok' },
    sea: 10,
    canal: CANAL,
    lamp: [34, 1], // фонари вдоль дороги: шаг и сила пятен света ночью
    // город стоит на ровном: лёгкие волны, терраса у стеклянного квартала
    flat: (x, z) => 17 + 2.6 * noise(x / 520 + 2, z / 520) + 0.7 * noise(x / 120, z / 120 + 4) + 7 * ss(-900, -1350, z) * ss(1500, 1200, x),
    nat(x, z) {
      let h = this.flat(x, z) + 0.25 * noise(x / 26, z / 26);
      // парк на холме, под ним тоннель
      h += bump(x, z, 2055, -665, 235, 27, 1.5) * (0.9 + 0.2 * noise(x / 60, z / 60 + 2));
      // канал: ровное дно, стенки почти отвесные, дальше ступень набережной
      const c = poly(x, z, this.canal);
      h = mix(h, Math.min(h, this.sea + 2.2), ss(23, 19.5, c));
      h = mix(h, this.sea - 2.4, ss(13.6, 11.4, c));
      // за городом поля, потом предгорья и снежные горы
      const e = Math.max(Math.abs(x - this.mid[0]) / 2240, Math.abs(z - this.mid[1]) / 2400);
      return h + ss(1, 1.9, e) * (40 + ridge(x, z, 1 / 1100, 3) * 520 * ss(-0.2, 0.9, (x - this.mid[0]) / 2400 + 0.5));
    },
    road(x, z) {
      return this.flat(x, z);
    },
    apron: (s, L, z) => pit(s, L) + (z.id == 'alley' || z.id == 'modern' ? mid(s, z, 40) : z.id == 'canal' ? mid(s, z, 5) : 0),
    cut: z => [z.up || 0.7, 0.45],
    lakes: [],
    bridges: [],
    tunnels: [{ a: [5, 130], b: [6, -140] }],
    show: 330,
    forks: [
      { a: [0, -300], b: [0, 300], c: 38, i: 290, o: 260, h: 5, n: 'Верхний путь' },
      { a: [4, -240], b: [4, 560], c: -36, i: 230, o: 270, h: -4.6, n: 'Нижняя набережная' },
    ],
    zones: [
      [[12, 120], 'start', { t: [0, 1, 2, 0], den: 0.2, f: 'guard', like: 'start' }],
      [[0, 0], 'alley', { t: [0, 1, 0, 2], den: 0.05, f: 'conc', k: 0.6, like: 'village' }],
      [[2, 0], 'canal', { t: [2, 0, 3], den: 0.12, f: 'conc', k: 0.6, like: 'shore' }],
      [[4, 610], 'park', { t: [0, 1, 2, 4], den: 0.75, f: 'guard', up: 1.2, like: 'camp' }],
      [[6, 40], 'modern', { t: [0, 2, 3], den: 0.04, f: 'conc', k: 0.5, like: 'village' }],
      [[10, 90], 'ring', { t: [0, 1, 2, 3], den: 0.3, f: 'guard', like: 'farm' }],
    ],
    size: [4480, 4800],
    mid: [980, -430],
    pts: [
      [0, 860, 135],
      [820, 1000, 220],
      [1330, 880, 200],
      [1760, 440, 190],
      [1640, -40, 140],
      [2160, -300, 150],
      [1960, -1000, 170],
      [1080, -1180, 110],
      [860, -1560, 100],
      [420, -1420, 105],
      [180, -1840, 120],
      [-260, -1700, 160],
      [0, -1250, 260],
    ],
  };
  return { lands, order: ['tash'] };
}
