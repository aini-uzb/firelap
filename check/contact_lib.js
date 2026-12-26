// Встречи снарядов на пустой дороге: настоящие Arms и настоящая трасса, а машины и отклики игры подставные. Один и тот же файл гоняют
// check/contact.js (в игре) и tools/phys/contact.mjs (без окна). Случаи B01…B28 из contact-cases.json и свои
// Прямая ровная дорога в три километра: на ней видно само правило, а не поворот. slope: уклон вдоль дороги, box: где стоит стена дома
export function straight(slope = 0) {
  const N = 3000,
    A = v => new Float64Array(N).fill(v),
    z = A(0).map((_, i) => i),
    t = Math.hypot(1, slope);
  return { N, ds: 1, L: N, x: A(0), y: z.map(v => v * slope), z, tx: A(0), ty: A(slope / t), tz: A(1), bank: A(0), wl: A(40), wr: A(40), k: A(0), lk: A(0), line: A(0), v: A(0), ramps: [], dia: [], gy: (x, q) => q * slope, haz: [], push: (x, q) => (Math.abs(x) > 40 ? [1, 0, 1] : null) };
}
export function arena({ sim, Arms, trk, scene, fx }) {
  const { frame } = sim,
    S0 = 500;
  // stop: чем кончилось. cars: [{ s, d, yaw 1 вперёд -1 навстречу, v, sh, ghost, alt }]
  const mk = (cars, o = {}) => {
    const log = { hit: [], block: [], mine: 0, miss: 0, stop: [], wave: 0, told: [], hole: 0, ice: 0 },
      C = cars.map((q, i) => {
        const c = { nm: 'abcdefgh'[i], me: q.me ? 1 : 0, arm: [], f: {}, alt: q.alt || 0, sh: q.sh || 0, ghost: q.ghost || 0, dmg: 0, vx: 0, vz: 0, speed: 0, v: 0, fcd: 99, dir: q.yaw ?? 1, isNet: q.net ? 1 : 0, hw: 1 };
        c.at = (s, d) => {
          frame(trk, (((s % trk.L) + trk.L) % trk.L), c.f);
          c.s = c.f.s;
          c.dist = s;
          c.d = d;
          c.x = c.f.x + c.f.tz * d;
          c.z = c.f.z - c.f.tx * d;
          c.yaw = Math.atan2(c.f.tx, c.f.tz) + (c.dir < 0 ? Math.PI : 0);
          c.vx = Math.sin(c.yaw) * c.v;
          c.vz = Math.cos(c.yaw) * c.v;
          c.speed = c.v;
        };
        c.v = q.v || 0;
        c.at(S0 + (q.s || 0), q.d || 0);
        return c;
      }),
      hk = {
        fx: fx || { mat: () => null, scene: { add() {} } },
        cars: () => C,
        y: c => trk.gy(c.x, c.z) + (c.alt || 0),
        lvl: () => 2,
        gap: () => 9,
        cool: () => 9,
        back: () => 0,
        shot() {},
        pop() {},
        took() {},
        hit: (c, k, by, p) => log.hit.push({ c, k: p.vk ?? k, by, dm: p.dm || 1, t: A.t }),
        wave: (c, by) => log.wave++,
        block: (c, k) => log.block.push({ c, k }),
        mine: () => log.mine++,
        miss: () => log.miss++,
        stop: e => log.stop.push(e),
        ice: () => log.ice++,
        strike() {},
        holeOn() {},
        holePull() {},
        holeCars() {},
        holeHit: () => log.hole++,
        holeEnd() {},
        ...o.hk,
      };
    const A = new Arms(scene || { add() {} }, trk, {}, hk);
    A.items = A.road = [];
    A.im.visible = false;
    let seed = o.seed || 7;
    A.err = () => 0; // меткость соперников здесь ни при чём: проверяем встречи, а не прицел
    A.R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    A.reset(true);
    cars.forEach((q, i) => (C[i].sh = q.sh || 0));
    const dt = 1 / (o.fps || 60),
      W = {
        A,
        C,
        log,
        dt,
        hk,
        step(f) {
          for (const c of C) if (c.v && !c.held) c.at(c.dist + c.dir * c.v * dt, c.d);
          for (const c of C) if (c.ghost > 0) c.ghost = Math.max(0, c.ghost - dt);
          if (o.rev) for (const k of ['shots', 'walls', 'mines', 'waves', 'drg', 'beams']) A[k].reverse();
          if (o.rev) C.reverse();
          A.update(dt, C.find(c => c.me) || C[0], true);
          if (o.rev) C.reverse();
          f?.(W);
        },
        run(t, f) {
          for (let i = 0; i < Math.round(t / dt); i++) W.step(f);
          return W;
        },
        // снаряд без цели: летит вдоль дороги по своей полосе
        shot(c, k, x = {}) {
          let p;
          A.cast(c, () => (p = A.launch(c, k, x.tg || null, x.back || 0, x.vis || 0)));
          p.win = true;
          return Object.assign(p, { l: 9, ...x.o });
        },
        // раскрытая сетка на s, d
        net(c, s, d = 0, hp = 3) {
          A.cast(c, () => A.use(c, 14, 1, null));
          const w = A.walls.at(-1),
            f = frame(trk, S0 + s, {});
          return Object.assign(w, { x: f.x + f.tz * d, z: f.z - f.tx * d, tx: f.tx, tz: f.tz, s: S0 + s, d, y: trk.gy(f.x + f.tz * d, f.z - f.tx * d), t: 1, hp, g: [0, 0] });
        },
        hits: c => log.hit.filter(h => !c || h.c === c).length,
      };
    return W;
  };
  return { mk, S0 };
}

export function cases(env, slope = 0) {
  const trk = straight(slope),
    { mk, S0 } = arena({ ...env, trk }),
    out = [],
    { sim } = env,
    FPS = [30, 60, 144];
  // один случай: f(o) возвращает [верно?, подпись исхода]. Гоняем при трёх частотах и в прямом и обратном порядке списков: исход обязан совпасть
  const test = (id, name, f) => {
    const R = [];
    for (const fps of FPS)
      for (const rev of [0, 1]) {
        let r;
        try {
          r = f({ fps, rev });
        } catch (e) {
          r = [false, 'ошибка ' + (e.stack || e).split('\n').slice(0, 3).join(' < ')];
        }
        R.push([fps, rev, ...r]);
      }
    const bad = R.filter(r => !r[2]),
      same = new Set(R.map(r => r[3])).size == 1;
    out.push({ id, name, ok: !bad.length && same, n: R.length, good: R.length - bad.length, same, sig: same ? R[0][3] : R.map(r => `${r[0]}${r[1] ? 'об' : ''}: ${r[3]}`).join(' / ') });
  };
  const two = [{ s: 0 }, { s: 130, yaw: -1 }],
    sig = (W, ...x) => [`сетки ${W.A.walls.filter(w => w.hp > 0).map(w => w.hp).join() || 'нет'}, летит ${W.A.shots.map(p => p.hp).join() || 'ничего'}, ударов ${W.log.hit.length}, встреч ${W.log.stop.length}`, ...x].join(', ');
  test('B01', 'Ракета 1 против ракеты 1: гаснут обе', o => {
    const W = mk(two, o);
    W.shot(W.C[0], 0);
    W.shot(W.C[1], 0);
    W.run(1.5);
    return [!W.A.shots.length && !W.log.hit.length && W.log.stop.length == 1 && !W.log.miss, sig(W)];
  });
  test('B02', 'Ядро 3 против ракеты 1: ядро летит дальше с 2 и бьёт прежней силой', o => {
    const W = mk(two, o),
      p = W.shot(W.C[0], 1);
    W.shot(W.C[1], 0);
    let hp = 0;
    W.run(2.5, () => W.log.stop.length && !hp && (hp = p.hp));
    return [hp == 2 && W.hits(W.C[1]) == 1 && W.log.hit[0].k == 1 && W.log.hit[0].dm == 1 && !W.hits(W.C[0]), sig(W, 'осталось ' + hp)];
  });
  test('B03', 'Ядро 3 против ядра 3: гаснут оба, взрыва нет', o => {
    const W = mk(two, o);
    W.shot(W.C[0], 1);
    W.shot(W.C[1], 1);
    W.run(2.5);
    return [!W.A.shots.length && !W.log.hit.length && !W.log.miss && W.log.stop.length == 1, sig(W, 'взрывов ' + W.log.miss)];
  });
  const behind = (o, k, hp, n = 1, gap = 0.13) => {
    const W = mk([{ s: 0 }, { s: 130 }], o),
      w = W.net(W.C[1], 118, 0, hp);
    for (let i = 0; i < n; i++) {
      W.shot(W.C[0], k);
      W.run(gap);
    }
    W.run(2.6);
    return [W, w];
  };
  test('B04', 'Сетка 3 против ядра 3: погашены оба, у цели 0', o => {
    const [W, w] = behind(o, 1, 3);
    return [!W.A.shots.length && !W.log.hit.length && w.hp == 0 && !W.log.miss, sig(W)];
  });
  test('B05', 'Сетка 2 против ядра 3: сетка снята, ядро 1 попадает', o => {
    const [W, w] = behind(o, 1, 2);
    return [w.hp == 0 && W.hits(W.C[1]) == 1 && W.log.stop[0].k == 2, sig(W)];
  });
  test('B06', 'Сетка 3 против четырёх ракет: три погашены, четвёртая проходит', o => {
    const [W, w] = behind(o, 0, 3, 4);
    return [w.hp == 0 && W.log.stop.length == 3 && W.hits(W.C[1]) == 1, sig(W)];
  });
  test('B07', 'Рой 6 против сетки 3: три погашены, три попадают', o => {
    const W = mk([{ s: 0 }, { s: 130 }], o),
      w = W.net(W.C[1], 118);
    W.A.cast(W.C[0], () => W.A.use(W.C[0], 11, 0, W.C[1]));
    W.run(3);
    return [w.hp == 0 && W.log.stop.length == 3 && W.hits(W.C[1]) == 3, sig(W)];
  });
  test('B08', 'Две ракеты разом на последнюю нить: гаснет меньший номер', o => {
    const W = mk([{ s: 0, d: -2 }, { s: 0, d: 2 }, { s: 130 }], o),
      w = W.net(W.C[2], 60, 0, 1),
      p = W.shot(W.C[0], 0),
      q = W.shot(W.C[1], 0),
      mid = [p, q].map(e => ((e.x -= 0), e.id));
    // ставим ровно на одно расстояние от полотна
    const n = e => (e.x - w.x) * w.tx + (e.z - w.z) * w.tz,
      df = n(p) - n(q);
    q.x += w.tx * df;
    q.z += w.tz * df;
    q.h = p.h;
    q.v = p.v;
    let who = 0;
    W.run(0.6, () => W.log.stop.length && !who && (who = W.log.stop[0].a.id));
    return [who == Math.min(...mid) && W.log.stop.length == 1 && w.hp == 0, 'погашен номер ' + (who == mid[0] ? 1 : 2) + ', встреч ' + W.log.stop.length];
  });
  test('B09', 'Своя ракета и своя машина сквозь свою сетку', o => {
    const W = mk([{ s: 0, v: 40 }, { s: 200 }], o),
      w = W.net(W.C[0], 30);
    W.shot(W.C[0], 0);
    W.shot(W.C[0], 1);
    W.run(2.4);
    return [w.hp == 3 && !W.log.stop.length && !W.hits(W.C[0]) && W.hits(W.C[1]) == 2, sig(W)];
  });
  test('B10', 'Кузов в сетку после двух ракет: одна ловушка', o => {
    const W = mk([{ s: 0 }, { s: 60 }], o),
      w = W.net(W.C[1], 50);
    W.shot(W.C[0], 0);
    W.run(0.13);
    W.shot(W.C[0], 0);
    W.run(1);
    const hp = w.hp;
    W.C[0].v = 45;
    W.run(2.5);
    return [hp == 1 && w.hp == 0 && W.hits(W.C[0]) == 1 && W.log.hit[0].k == 14, sig(W, 'до машины нитей ' + hp)];
  });
  test('B11', 'Ракета этажом выше при том же месте в плане', o => {
    const W = mk([{ s: 0 }, { s: 160 }], o),
      w = W.net(W.C[1], 60),
      p = W.shot(W.C[0], 0, { o: { up: 6 } });
    p.y += 6;
    const q = W.shot(W.C[0], 0); // а эта по земле
    W.run(0.6);
    return [w.hp == 2 && W.log.stop.length == 1 && W.log.stop[0].a === q && !p.dead, sig(W)];
  });
  test('B12а', 'Ракета над полотном на полметра', o => {
    const W = mk([{ s: 0 }, { s: 160 }], o),
      w = W.net(W.C[1], 60),
      p = W.shot(W.C[0], 0, { o: { up: 2.75 } });
    p.y += 2.75;
    W.run(0.6);
    return [w.hp == 3 && !W.log.stop.length, sig(W)];
  });
  test('B12б', 'Мимо края: полметра сбоку нет, вплотную к колу есть', o => {
    const R = [];
    for (const e of [0.6, 0.1]) {
      const W = mk([{ s: 0, d: -3 }, { s: 160 }], o),
        w = W.net(W.C[1], 60, -3 + 6.8 + e);
      W.shot(W.C[0], 0);
      W.run(0.55);
      R.push(w.hp);
    }
    return [R[0] == 3 && R[1] == 2, 'нитей ' + R.join(' и ')];
  });
  test('B13', 'Сверхбыстрая ракета, 900 м/с: весь пролёт за один шаг', o => {
    const W = mk([{ s: 0 }, { s: 200 }], o),
      w = W.net(W.C[1], 60),
      p = W.shot(W.C[0], 0);
    p.v = 900;
    W.run(0.2);
    return [w.hp == 2 && p.dead == 1 && !W.log.hit.length, sig(W)];
  });
  test('B14', 'Засчитан первый контакт: машина перед сеткой и сетка перед машиной', o => {
    const R = [];
    for (const [n, c] of [
      [70, 60],
      [50, 60],
    ]) {
      const W = mk([{ s: 0 }, { s: c }, { s: 250 }], o),
        w = W.net(W.C[2], n);
      W.shot(W.C[0], 0);
      W.run(0.8);
      R.push(w.hp + '/' + W.hits(W.C[1]));
    }
    return [R[0] == '3/1' && R[1] == '2/0', 'нитей/ударов ' + R.join(' и ')];
  });
  test('B14в', 'Стена дома раньше сетки', o => {
    const W = mk([{ s: 0 }, { s: 200 }], o),
      w = W.net(W.C[1], 60),
      p = W.shot(W.C[0], 0),
      f = sim.frame(trk, S0 + 3, {});
    p.h = Math.atan2(f.tz, -f.tx) + 0; // прямо в сторону домов
    const R = 60;
    Object.assign(w, { x: p.x + Math.sin(p.h) * R, z: p.z + Math.cos(p.h) * R, tx: Math.sin(p.h), tz: Math.cos(p.h) });
    p.v = 2000;
    W.run(0.1);
    return [w.hp == 3 && W.log.miss == 1, sig(W, 'о стену ' + W.log.miss)];
  });
  test('B15', 'Луч: три такта в сетку, с четвёртого урон', o => {
    const W = mk([{ s: 0 }, { s: 60 }], o),
      w = W.net(W.C[1], 45);
    W.A.cast(W.C[0], () => W.A.use(W.C[0], 13, 0, null));
    const b = W.A.beams[0];
    b.t = 0;
    W.run(2);
    const T = W.log.hit.map(h => (h.t - 0).toFixed(1));
    return [w.hp == 0 && W.log.stop.length == 3 && W.hits(W.C[1]) == 3 && W.log.hit[0].t > 0.58, sig(W, 'первый урон на ' + T[0] + ' с')];
  });
  test('B16', 'Волна и ядро 3: снимает 2 один раз', o => {
    const W = mk([{ s: 0 }, { s: 60 }], o),
      p = W.shot(W.C[0], 1);
    W.run(0.18);
    p.v = 60;
    W.A.cast(W.C[1], () => W.A.use(W.C[1], 6, 0, null));
    W.run(0.6);
    return [p.hp == 1 && W.log.stop.length == 1 && W.log.stop[0].k == 2, 'осталось ' + p.hp + ', встреч ' + W.log.stop.length];
  });
  test('B17', 'Ракета погашена фронтом волны, машина за ней цела', o => {
    const W = mk([{ s: 0 }, { s: 60 }], o);
    W.shot(W.C[0], 0);
    W.run(0.12);
    W.A.cast(W.C[1], () => W.A.use(W.C[1], 6, 0, null));
    W.run(1);
    return [!W.A.shots.length && !W.log.hit.length && W.log.stop.length == 1, sig(W)];
  });
  test('B18', 'Мина в полёте и последняя нить: расход 1, взрыва нет', o => {
    const W = mk([{ s: 0 }, { s: 34 }], o),
      w = W.net(W.C[1], 26, 0, 1);
    W.A.cast(W.C[0], () => W.A.use(W.C[0], 4, 0, W.C[1]));
    W.run(1.6);
    return [w.hp == 0 && !W.A.mines.length && !W.log.mine && !W.log.hit.length && W.log.stop.length == 1, sig(W, 'мин ' + W.A.mines.length + ', взрывов ' + W.log.mine)];
  });
  test('B19', 'Лежащая мина: чужой выстрел подрывает один раз, хозяину не вредит', o => {
    const W = mk([{ s: 0 }, { s: 60 }], o);
    W.A.cast(W.C[1], () => W.A.use(W.C[1], 4, 1, null));
    W.run(1);
    const m = W.A.mines[0];
    W.C[1].at(m.s, m.d ?? 0); // хозяин стоит прямо на ней
    W.run(0.3);
    const own = W.log.hit.length;
    W.shot(W.C[1], 0, { o: {} }); // своя ракета её не трогает
    W.run(0.1);
    const left = W.A.mines.length;
    W.C[1].at(S0 + 160, 0);
    W.shot(W.C[0], 0);
    W.run(0.5);
    return [!own && left == 1 && W.log.mine == 1 && !W.A.mines.length && !W.log.hit.length, `хозяину ${own}, после своей ракеты мин ${left}, взрывов ${W.log.mine}, ударов ${W.log.hit.length}`];
  });
  test('B20', 'Сквозь Фантом: призрак цел и после конца фантома, ракета бьёт следующего', o => {
    const W = mk([{ s: 0 }, { s: 60, ghost: 0.355 }, { s: 130 }], o); // фантом гаснет, когда ракета внутри кузова
    W.shot(W.C[0], 0);
    W.run(1.5);
    return [!W.hits(W.C[1]) && W.hits(W.C[2]) == 1, sig(W)];
  });
  // комната: два клиента, у каждого своя копия мира. Весть приходит через 80 мс и дважды
  test('B22', 'Весть по сети дважды: один расход, у обоих одно и то же', o => {
    const mail = [],
      mkc = me => {
        const W = mk(
          [
            { s: 0, me: me == 0, net: me != 0 },
            { s: 130, me: me == 1, net: me != 1 },
          ],
          { ...o, hk: { room: () => true, peer: c => 'p' + c.nm, clash: e => mail.push([me, 0.08, e]) } },
        );
        return W;
      },
      Q = [mkc(0), mkc(1)],
      n = [0, 0];
    // хозяин b ставит сетку (выстрел 1), a бьёт ракетами (выстрелы 1…4)
    Q.forEach((W, me) => {
      W.net(W.C[1], 118);
      W.A.walls[0].ct.n = 1;
      W.A.walls[0].vis = me != 1;
    });
    for (let i = 0; i < 4; i++) {
      Q.forEach((W, me) => (W.shot(W.C[0], 0, { vis: me != 0 }).ct.n = i + 1));
      Q.forEach(W => W.run(0.13));
    }
    for (let t = 0; t < 1.5; t += 1 / o.fps) {
      for (const W of Q) W.step();
      for (const m of [...mail])
        if ((m[1] -= 1 / o.fps) <= 0) {
          mail.splice(mail.indexOf(m), 1);
          const W = Q[1 - m[0]];
          for (let i = 0; i < 2; i++) n[1 - m[0]] += W.A.told(...m[2]) ? 1 : 0;
        }
    }
    const S = Q.map(W => `нитей ${W.A.walls[0]?.hp ?? 0}, погашено ${W.A.gone.size}`);
    return [S[0] == S[1] && Q[0].hits(Q[0].C[1]) == 1 && Q.every(W => W.log.stop.length == 3), S.join(' | ') + `, ударов ${Q[0].log.hit.length}, показано ${Q.map(W => W.log.stop.length)}`];
  });
  test('B22б', 'Весть раньше самого снаряда и поздняя весть', o => {
    const W = mk([{ s: 0, net: 1 }, { s: 130, me: 1 }], { ...o, hk: { room: () => true, peer: c => 'p' + c.nm, clash() {} } }),
      w = W.net(W.C[1], 118);
    w.ct.n = 1;
    const a = W.A.told('pa.9.0', 'pb.1.0', 1, 0, 0, 0), // снаряда ещё нет
      b = W.A.told('pa.9.0', 'pb.1.0', 1, 0, 0, 0),
      p = W.shot(W.C[0], 0, { vis: 1 });
    p.ct.n = 9;
    W.step();
    return [a && !b && w.hp == 2 && !W.A.shots.length && W.A.spent('pa.9.0'), `нитей ${w.hp}, снарядов ${W.A.shots.length}, погашен ${W.A.spent('pa.9.0')}`];
  });
  test('B23', 'Снаряд, потерявший цель (348 TB), сам её не находит', o => {
    const W = mk([{ s: 0 }, { s: 130, d: 3, v: 40 }], o),
      p = W.shot(W.C[0], 2, { tg: W.C[1] });
    W.run(0.25);
    W.A.drop1(p, 1);
    let tg = 0;
    W.run(2, () => p.tg && tg++);
    return [!tg && !W.log.hit.length && !W.A.shots.length, sig(W)];
  });
  test('B21', 'Съеденный снаряд (R32) исчезает один раз', o => {
    const W = mk([{ s: 0 }, { s: 130 }], o),
      w = W.net(W.C[1], 118),
      p = W.shot(W.C[0], 1, { tg: W.C[1] });
    W.run(0.2);
    let n = 0;
    for (let i = 0; i < 2; i++) for (const q of [...W.A.shots]) if (q.tg === W.C[1] && !q.dead) (n++, W.A.drop1(q, 2));
    W.run(1.5);
    return [n == 1 && w.hp == 3 && !W.log.hit.length && p.dead == 1, `съедено ${n}, нитей ${w.hp}, ударов ${W.log.hit.length}`];
  });
  test('B24', 'Сетка раскрылась, когда ракета уже прошла плоскость, и когда ещё нет', o => {
    const R = [];
    for (const lag of [0.004, -0.02]) {
      const W = mk([{ s: 0 }, { s: 200 }], o),
        w = W.net(W.C[1], 60),
        p = W.shot(W.C[0], 0);
      // когда ракета дойдёт до полотна
      const D = (w.x - p.x) * w.tx + (w.z - p.z) * w.tz;
      w.t = -(D / p.v + lag); // раскрытие позже на 4 мс (ракета в 0,6 м за полотном) или раньше на 20 мс
      W.run(0.7);
      R.push(w.hp);
    }
    return [R[0] == 3 && R[1] == 2, 'нитей ' + R.join(' и ')];
  });
  test('B24б', 'Сетка уже гаснет (истекла): не ловит', o => {
    const W = mk([{ s: 0 }, { s: 200 }], o),
      w = W.net(W.C[1], 60),
      p = W.shot(W.C[0], 0),
      D = (w.x - p.x) * w.tx + (w.z - p.z) * w.tz;
    w.L = w.t + D / p.v - 0.02;
    W.run(0.7);
    return [!W.log.stop.length && !p.dead, sig(W)];
  });
  test('B25', 'Точное попадание в щит: ни урона, ни контроля', o => {
    const W = mk([{ s: 0 }, { s: 60, sh: 6 }], o);
    for (const k of [0, 1, 2]) W.shot(W.C[0], k);
    W.run(1.6);
    return [!W.log.hit.length && W.log.block.length == 3 && W.C[1].sh > 0, `ударов ${W.log.hit.length}, щит принял ${W.log.block.length}`];
  });
  test('B26', 'Сетка и кузов в один миг: сперва сетка', o => {
    const W = mk([{ s: 0 }, { s: 60 }], o),
      w = W.net(W.C[1], 60),
      p = W.shot(W.C[0], 0);
    // тот самый миг: путь кончается в кузове ровно там, где начинается полотно
    const n = -(0.3 + 0.35) + 1e-6;
    p.o = [w.x + w.tx * (n - 2), w.y + 1, w.z + w.tz * (n - 2)];
    [p.x, p.y, p.z] = [w.x + w.tx * n, w.y + 1, w.z + w.tz * n];
    p.ce = 1;
    p.hx = W.C[1];
    p.id = 999; // большой номер порядок не меняет
    if (o.rev) W.A.shots.reverse();
    W.A.meet(W.dt, W.C);
    return [w.hp == 2 && !W.log.hit.length && p.dead == 1, sig(W)];
  });
  test('B28', 'Телепорт за сетку: по воображаемой линии контактов нет', o => {
    const W = mk([{ s: 0, v: 40 }, { s: 200 }], o),
      w = W.net(W.C[1], 60);
    W.run(0.5);
    W.C[0].at(S0 + 110, 0);
    W.run(0.3);
    return [w.hp == 3 && !W.log.hit.length, sig(W)];
  });
  test('Д1', 'Дракон 3: две ракеты гасит и летит, ядро гасит его', o => {
    const R = [];
    for (const k of [0, 1]) {
      const W = mk([{ s: 0 }, { s: 150, yaw: -1 }], o);
      W.A.cast(W.C[0], () => W.A.use(W.C[0], 15, 0, null));
      const d = W.A.drg[0];
      W.run(0.1);
      if (k) W.shot(W.C[1], 1);
      else
        for (let i = 0; i < 2; i++) {
          W.shot(W.C[1], 0);
          W.run(0.1);
        }
      W.run(2.5);
      R.push(`${W.log.stop.length} встреч, осталось ${d.hp}, ударов ${W.log.hit.length}`);
    }
    return [R[0] == '2 встреч, осталось 1, ударов 1' && R[1] == '1 встреч, осталось 0, ударов 0', R.join(' и ')];
  });
  test('Д2', 'Дракон 3 против сетки 3: оба погашены', o => {
    const W = mk([{ s: 0 }, { s: 130 }], o),
      w = W.net(W.C[1], 118);
    W.A.cast(W.C[0], () => W.A.use(W.C[0], 15, 0, null));
    const d = W.A.drg[0];
    W.run(3);
    return [w.hp == 0 && d.hp == 0 && !W.log.hit.length && W.log.stop.length == 1, sig(W)];
  });
  test('Л1', 'Легенда: ядро ракетой до 2, потом о сетку с 2 нитями', o => {
    const W = mk([{ s: 0 }, { s: 160 }], o),
      w = W.net(W.C[1], 150, 0, 2),
      p = W.shot(W.C[0], 1);
    W.C[1].dir = 1;
    W.shot(W.C[1], 0, { back: 1 });
    W.run(3);
    return [w.hp == 0 && p.dead == 1 && !W.log.hit.length && W.log.stop.map(e => e.k).join() == '1,2', sig(W, 'снято ' + W.log.stop.map(e => e.k).join(' и '))];
  });
  test('К1', 'Комета рвёт полотно и не глохнет', o => {
    const W = mk([{ s: 0, v: 50 }, { s: 300 }], o),
      w = W.net(W.C[1], 40);
    Object.assign(W.C[0], { com: 5, comD: new Set() });
    W.run(1.2);
    return [w.hp == 0 && !W.log.hit.length, sig(W)];
  });
  test('М1', 'Лежащая чужая мина и волна: один подрыв', o => {
    const W = mk([{ s: 0 }, { s: 40 }], o);
    W.A.cast(W.C[0], () => W.A.use(W.C[0], 4, 1, null));
    W.run(1);
    W.A.mines.forEach(m => Object.assign(m, { x: W.C[1].x + 8, z: W.C[1].z, y: W.hk.y(W.C[1]) + 0.3 }));
    W.A.cast(W.C[1], () => W.A.use(W.C[1], 6, 0, null));
    W.run(1);
    return [W.log.mine == 1 && !W.A.mines.length && !W.log.hit.length, `взрывов ${W.log.mine}`];
  });
  return out;
}

// Все шестнадцать умений вперёд и назад против каждой защиты: сколько урона дошло до цели (доли здоровья), что погашено, что принял щит.
// Стрелок и цель едут 30 м/с. Вперёд: цель в 60 м впереди. Назад: цель в 35 м сзади, у обеих задач один и тот же снаряд, что и в игре
export const DG = { 0: 0.21, 1: 0.84, 2: 0.08, 4: 0.7, 7: 0.13, 8: 0.6, 13: 0.21, 14: 0.08, 11: 0.21, 12: 0.84, 15: 0.84 };
export const GUARD = ['ничего', 'сетка', 'волна', 'щит', 'фантом'];
export function table(env, fps = 60, rev = 0, only = null) {
  const trk = straight(),
    { mk } = arena({ ...env, trk }),
    rows = [];
  for (let k = 0; k < 16; k++)
    for (const back of [0, 1]) {
      if (only && !only.includes(k)) continue;
      const row = { k, back, cell: [] };
      for (let g = 0; g < 5; g++) {
        const W = mk([{ s: 0, v: 30 }, { s: back ? -35 : 60, v: 30, sh: g == 3 ? 9 : 0, ghost: g == 4 ? 9 : 0 }], { fps, rev }),
          [a, b] = W.C;
        W.run(0.1);
        if (g == 1) W.net(b, b.s - 500 + (back ? 16 : -7));
        a.arm = [k];
        if (k == 3) a.dmg = 0.6;
        if (k == 3) W.A.give(a, 3);
        else W.A.fire(a, back, k < 3 || k == 11 ? b : null, 0);
        let done = 0;
        W.run(k == 7 || k == 8 || k == 10 ? 6 : 4, () => {
          if (g != 2 || done) return;
          const near = [...W.A.shots, ...W.A.drg, ...W.A.mines.filter(m => m.fl)].some(p => p.c === a && Math.hypot(p.x - b.x, p.z - b.z) < 20);
          if (near) (done = 1), W.A.cast(b, () => W.A.use(b, 6, 0, null));
        });
        const H = W.log.hit.filter(h => h.c === b),
          dmg = H.reduce((s, h) => s + (DG[h.k] ?? 0) * (h.k == 4 ? 1 : h.k == 14 || h.k == 7 ? 1 : h.dm), 0) + W.log.hole * 0.6 + (W.log.wave && k == 6 ? 0.2 : 0) + W.log.ice * 0.08;
        row.cell.push({ dmg: +dmg.toFixed(2), hit: H.length + W.log.hole + W.log.ice, stop: W.log.stop.reduce((s, e) => s + (e.a.c === a || e.b.c === a ? e.k : 0), 0), block: W.log.block.length, own: W.log.hit.filter(h => h.c === a).length, heal: k == 3 ? +(0.6 - a.dmg).toFixed(2) : 0 });
      }
      rows.push(row);
    }
  return rows;
}
// Предупреждение на размеченных эпизодах. У каждого снаряда заранее известно, чем кончится: want 1 ударит, 0 не ударит, 2 летел в тебя, но защита поднята
// уже после предупреждения. Ответ датчика сверяется с тем, что случилось на самом деле: попадание, уклонение, защита, ложное, пропуск.
// ms: сколько секунд до удара горело предупреждение; after: сколько горело после того, как снаряда не стало
export function episodes(env, fps = 60) {
  const trk = straight(),
    { mk } = arena({ ...env, trk }),
    rows = [];
  const ep = (name, want, cars, fire, o = {}) => {
    const got = new Map(), // снаряд → что с ним стало
      key = p => p.qj || p,
      seen = new Map(), // угроза → [первый миг, последний, сколько всего, номер способности]
      hk = {
        hit: (c, k, by, p) => c.me && got.set(p.kd != null || p.hp != null ? key(p) : 'k' + (p.vk ?? k), ['попал', W.A.t]),
        wave: c => c.me && got.set('k6', ['попал', W.A.t]),
        block: (c, k) => c.me && got.set('b' + k + '_' + got.size, ['щит', W.A.t]),
        stop: e => { for (const q of [e.a, e.b]) if (q.hp <= 0) got.set(key(q), ['погашен', W.A.t]); },
      },
      W = mk(cars, { fps, hk }),
      P = W.C[0],
      dt = 1 / fps;
    P.me = 1;
    W.run(0.15);
    const all = new Map(), // угроза → когда появилась
      take = () => { for (const L of [W.A.shots, W.A.drg, W.A.beams, W.A.waves, W.A.mines, W.A.walls]) for (const q of L) if (q.c !== P && !all.has(key(q))) all.set(key(q), W.A.t); };
    fire(W, P, ...W.C.slice(1));
    let t = 0;
    W.run(o.t || 4, () => {
      t += dt;
      take();
      o.then?.(W, P, t, seen);
      for (const q of W.A.threats) {
        const a = seen.get(q.j) || seen.set(q.j, { a: W.A.t, b: 0, n: 0, k: q.k }).get(q.j);
        a.b = W.A.t;
        a.n += dt;
      }
    });
    const L = [...all.keys()].filter(q => !(q.hp === 3 && q.tx != null) || o.trap);
    for (const [i, q] of L.entries()) {
      const k = q.tx != null ? 14 : q.R != null ? 6 : q.len != null && q.wl != null ? 13 : q.kd == 1 ? 15 : q.kd == 2 ? 4 : (q.vk ?? q.o?.vk ?? q.k),
        s = seen.get(q),
        g = got.get(q) || got.get('k' + k),
        w = Array.isArray(want) ? want[i] : want,
        hit = g?.[0] == 'попал',
        end = g ? g[1] : null;
      rows.push({ name, i, k, want: w, hit: hit ? 1 : 0, end: g?.[0] || 'мимо', warned: s ? 1 : 0, lead: s && hit ? end - s.a : 0, burn: s ? s.n : 0, after: s && end != null ? Math.max(0, s.b - end) : 0, fly: hit ? end - all.get(q) : 0 });
    }
  };
  const V = [30, 55],
    shotAt = (k, x) => (W, P, a) => void (W.p = W.shot(a, k, { tg: P, o: { fr: 1, win: true, ...x } }));
  // ---- ударит: снаряды сзади и спереди, на разных дальностях, скоростях и полосах
  for (const v of V)
    for (const k of [0, 1, 2]) {
      for (const D of [45, 90, 150, 220]) ep(`${['ракета', 'ядро', 'разряд'][k]} сзади ${D} м на ${v}`, 1, [{ v }, { s: -D, v, d: D % 4 }], shotAt(k));
      for (const D of [40, 90, 150]) ep(`${['ракета', 'ядро', 'разряд'][k]} назад с ${D} м впереди на ${v}`, 1, [{ v }, { s: D, v, d: 2 }], (W, P, a) => void W.shot(a, k, { tg: P, back: 1, o: { fr: 0, win: true } }));
    }
  for (const v of V) for (const D of [60, 120]) {
    ep(`дракон сзади ${D} м на ${v}`, 1, [{ v }, { s: -D, v }], (W, P, a) => ((a.arm = [15]), W.A.fire(a, 0, P)));
    ep(`рой сзади ${D} м на ${v}`, 1, [{ v }, { s: -D, v }], (W, P, a) => ((a.arm = [11]), W.A.fire(a, 0, P)));
    ep(`рой сзади ${D} м на ${v}, свежая сетка: три погаснут, три ударят`, 9, [{ v }, { s: -D, v }], (W, P, a) => (W.net(P, -9), (a.arm = [11]), W.A.fire(a, 0, P)));
    ep(`ядро сзади ${D} м на ${v}, у сетки две нити: ядро пройдёт`, 1, [{ v }, { s: -D, v }], (W, P, a) => (W.net(P, -9, 0, 2), shotAt(1)(W, P, a)));
    ep(`луч сзади ${D / 3} м на ${v}`, 1, [{ v }, { s: -D / 3, v }], (W, P, a) => ((a.arm = [13]), W.A.fire(a, 0, P)), { t: 2.2 });
    ep(`мина под колёсами ${D} м на ${v}`, 1, [{ v }, { s: D * 1.2, v: 0 }], (W, P, a) => ((a.arm = [4]), W.A.fire(a, 1, null)), { t: 5 });
    ep(`чужая сетка впереди ${D} м на ${v}`, 1, [{ v }, { s: D * 1.2, v: 0, d: 0 }], (W, P, a) => ((a.arm = [14]), W.A.fire(a, 1, null)), { t: 5, trap: 1 });
    ep(`волна в ${D / 10} м на ${v}`, 1, [{ v }, { s: -D / 10, v, d: 3 }], (W, P, a) => ((a.arm = [6]), W.A.fire(a, 0, null)), { t: 1.5 });
  }
  // ---- не ударит
  for (const v of V) for (const D of [60, 120, 200]) {
    for (const k of [0, 1, 2]) {
      const n = ['ракета', 'ядро', 'разряд'][k];
      ep(`${n} сзади ${D} м на ${v} в целую сетку`, 0, [{ v }, { s: -D, v }], (W, P, a) => (W.net(P, -9), shotAt(k)(W, P, a)));
      ep(`${n} сзади ${D} м на ${v} в свежий щит`, 0, [{ v, sh: 6 }, { s: -D, v }], shotAt(k));
      ep(`${n} сзади ${D} м на ${v} в фантом`, 0, [{ v, ghost: 5 }, { s: -D, v }], shotAt(k));
      ep(`${n} сзади ${D} м на ${v} в соседа за 9 м сбоку`, 0, [{ v, d: -5 }, { s: -D, v, d: 5 }, { v, s: 6, d: 5 }], (W, P, a, b) => shotAt(k, { tg: b })(W, P, a));
    }
    ep(`ракета вперёд, ты сзади в ${D} м на ${v}`, 0, [{ v }, { s: D, v }], (W, P, a) => W.shot(a, 0, {}));
    ep(`ракета сзади ${D} м на ${v}, ты на мосту выше на 7 м`, 0, [{ v, alt: 7 }, { s: -D, v }], (W, P, a) => W.shot(a, 0, { o: { win: true } }));
    ep(`дракон сзади ${D} м на ${v} в целую сетку`, 0, [{ v }, { s: -D, v }], (W, P, a) => (W.net(P, -9), (a.arm = [15]), W.A.fire(a, 0, P)));
    ep(`мина в стороне ${D} м на ${v}`, 0, [{ v, d: -4 }, { s: D, v: 0, d: 4 }], (W, P, a) => ((a.arm = [4]), W.A.fire(a, 1, null)), { t: 5 });
    ep(`чужая сетка на мосту над тобой ${D} м на ${v}`, 0, [{ v }, { s: D, v: 0, alt: 7 }], (W, P, a) => ((a.arm = [14]), W.A.fire(a, 1, null), (W.A.walls.at(-1).y += 7)), { t: 5, trap: 1 });
  }
  // ---- сначала предупреждение, потом защита: сигнал обязан погаснуть
  for (const v of V) for (const D of [110, 180]) for (const k of [0, 1, 2]) {
    const n = ['ракета', 'ядро', 'разряд'][k], one = f => { let ok = 0; return { then: (W, P, t, seen) => { if (!ok && seen.size && t > 0.3) (ok = 1), f(W, P); } }; };
    ep(`${n} сзади ${D} м на ${v}: предупредил, поставил сетку`, 2, [{ v }, { s: -D, v }], shotAt(k), one((W, P) => { P.arm = [14]; W.A.fire(P, 1); }));
    ep(`${n} сзади ${D} м на ${v}: предупредил, включил щит`, 2, [{ v }, { s: -D, v }], shotAt(k), one((W, P) => { P.arm = [5]; W.A.fire(P, 0); }));
    ep(`${n} сзади ${D} м на ${v}: предупредил, включил фантом`, 2, [{ v }, { s: -D, v }], shotAt(k), one((W, P) => { P.arm = [9]; W.A.fire(P, 0); }));
  }
  return rows;
}
// Сводка по эпизодам: { ok, lines }
export function warnSum(R) {
  const n = f => R.filter(f).length,
    want = r => (r.want == 9 ? r.hit : r.want), // рой в сетку: кому из шести повезёт, решают нити
    NM = { 0: 'ракета', 1: 'ядро', 2: 'разряд', 4: 'мина', 6: 'волна', 11: 'рой', 13: 'луч', 14: 'сетка', 15: 'дракон' },
    A = R.filter(r => want(r) === 1),
    B = R.filter(r => want(r) === 0),
    C = R.filter(r => want(r) === 2),
    mark = R.filter(r => (want(r) === 1) != (r.hit === 1)),
    miss = A.filter(r => r.hit && !r.warned),
    fl = B.filter(r => r.warned),
    late = R.filter(r => r.after > 0.05),
    sw = new Map();
  for (const r of R) if (r.want == 9) sw.set(r.name, (sw.get(r.name) || 0) + r.hit);
  const swBad = [...sw].filter(([, k]) => k != 3),
    med = L => L.sort((a, b) => a - b)[L.length >> 1] ?? 0,
    lines = [
      `эпизодов ${R.length}: опасных ${A.length}, безопасных ${B.length}, с поздней защитой ${C.length}; разметка разошлась с исходом у ${mark.length}`,
      `предупреждение → попадание ${A.length - miss.length} из ${A.length}; пропусков ${miss.length} из ${A.length}; ложных ${fl.length} из ${B.length}; предупреждение → защита ${C.filter(r => r.warned && !r.hit).length} из ${C.length}, дольше 0,05 с после защиты горело ${late.length}`,
      `рой в целую сетку: ${sw.size} залпов, по три прошло и по три погасло в ${sw.size - swBad.length}`,
      ...Object.keys(NM).map(k => `${NM[k]}: опасных ${n(r => r.k == k && want(r) === 1)}, предупредил о ${n(r => r.k == k && r.hit && r.warned)}, обычно за ${med(R.filter(r => r.k == k && r.hit).map(r => r.lead)).toFixed(2)} с при полёте ${med(R.filter(r => r.k == k && r.hit).map(r => r.fly)).toFixed(2)} с; безопасных ${n(r => r.k == k && want(r) === 0)}, ложных ${n(r => r.k == k && want(r) === 0 && r.warned)}`),
      ...[...mark.map(r => ['разметка', r]), ...miss.map(r => ['пропуск', r]), ...fl.map(r => ['ложное', r]), ...late.map(r => ['горит после', r])].map(([t, r]) => `${t}: ${r.name}, номер ${r.i}, ${r.end}, горело ${r.burn.toFixed(2)} с`),
    ];
  return { ok: !mark.length && !miss.length && !fl.length && !late.length && !swBad.length && A.length >= 100 && B.length >= 100, lines };
}
// Личные умения машин, из которых вылетают снаряды, поднимаются щиты и сетки. Каждое включаем настоящим perk.js и смотрим: что оно делает с ракетой,
// ядром и разрядом, летящими сзади, и что случится с его собственным снарядом, если у цели стоит сетка или щит. env ещё с { PERK, Perks }
export function perks(env, fps = 60) {
  const trk = straight(),
    { mk } = arena({ ...env, trk }),
    { PERK, Perks } = env;
  const bench = (id, guard, incoming) => {
    const p = PERK[id],
      back = p.arm?.[1] || 0,
      my = p.arm && incoming == null, // проверяем его собственный снаряд
      far = { 6: back ? -10 : 10, 7: 95, 10: -24, 13: back ? -24 : 60, 14: -45 }[p.arm?.[0]] ?? 60,
      W = mk([{ v: 45 }, { s: my ? far : -70, v: 45, sh: guard == 'щит' ? 9 : 0 }], { fps }),
      A = W.A,
      [me, foe] = W.C;
    me.me = 1;
    Object.assign(me, { nos: 0, dmg: 0.5, gripK: 1, ram: 1, tough: 1, air: 0, va: 0, om: [0, 0, 0, 0], ds: 0, pkC: 0 });
    const none = () => {},
      K = new Perks({
        cars: () => W.C, idOf: () => id, lvl: () => 2, steer: () => 1, armed: () => true, gap: () => 40, near: none, straight: none, side: none, threat: none, full: none, fx: none, kick: none, flame: none, hover: none, smoke: none,
        spin: () => true,
        shield: (c, t) => (c.sh = Math.max(c.sh || 0, t)),
        ghost: (c, t) => (c.ghost = Math.max(c.ghost || 0, t)),
        cast: (c, k, b) => A.cast(c, () => (k < 3 ? A.volley(c, k, foe, b) : k == 7 ? A.storm(c, b) : A.use(c, k, b, null))),
        jam: (c, eat) => { let n = 0; for (const q of [...A.shots]) if (q.tg === c && !q.dead) n++, A.drop1(q, eat ? 2 : 1); return n; },
      });
    K.reset();
    me.pkC = 0;
    foe.pk = null;
    if (guard == 'сетка') W.net(foe, foe.s - 500 + (back ? 18 : -8));
    const o0 = [0, 1, 2].includes(incoming) ? W.shot(foe, incoming, { tg: me, o: { fr: 1, win: true } }) : null;
    let on = 0;
    me.held = 1;
    let vx = me.vx;
    W.run(my ? 5 : 2.5, () => {
      if (!on && (o0 ? Math.hypot(o0.x - me.x, o0.z - me.z) < 16 : 1)) (on = 1), K.go(me), (vx = me.vx);
      K.step(W.dt, false);
      // машина на прямой: вперёд с постоянной скоростью, вбок и вверх как толкнуло умение
      if (on && me.pkS) me.lat = (me.vx - vx) * 0.9 + me.pkS[1];
      if (me.air > 0) {
        me.alt += me.va * W.dt;
        me.va -= 9.8 * W.dt;
        if (me.alt <= 0) me.alt = me.air = me.va = 0;
      }
      const v = [me.vx, me.vz];
      me.at(me.dist + 45 * W.dt, me.d + (me.lat || 0) * W.dt);
      if (me.pkS) [me.vx, me.vz] = v;
    });
    const H = W.log.hit;
    return { o0, dmg: H.filter(h => h.c === me && h.by === foe).reduce((s, h) => s + (DG[h.k] ?? 0) * h.dm, 0), out: H.filter(h => h.c === foe).reduce((s, h) => s + (DG[h.k] ?? 0) * ([4, 7, 14].includes(h.k) ? 1 : h.dm), 0) + (W.log.wave ? 0.2 : 0) + W.log.ice * 0.08, net: W.log.stop.reduce((s, e) => s + e.k, 0), blk: W.log.block.length, by: H.filter(h => h.c === foe).length + W.log.wave + W.log.ice, me, nos: me.nos };
  };
  const V = { 2: 'разряд', 6: 'волна', 7: 'гроза', 10: 'масло', 13: 'луч', 14: 'сетка', 15: 'дракон' },
    HP_ = { 2: 'сила 1', 6: 'снимает 2', 13: '1 нить за 0,2 с', 14: '3 нити', 15: 'сила 3', 7: 'зона, не снаряд', 10: 'зона, не снаряд' },
    f = v => (v ? (v * 100).toFixed(0) + ' %' : '0');
  return Object.entries(PERK).map(([id, p]) => {
    const kind = p.arm ? V[p.arm[0]] + (p.arm[1] ? ' назад' : ' вперёд') : p.sh ? 'щит' : p.gh ? 'фаза' : p.flare != null ? (p.eat ? 'съедает снаряды' : 'обманка') : p.hop ? 'прыжок' : p.side ? 'шаг вбок' : p.smk ? 'дым' : p.blind ? 'слепит прицел' : 'движение',
      val = [p.arm && HP_[p.arm[0]], p.sh && `щит ${p.sh} с`, p.gh && `сквозь всё ${p.gh} с`, p.hop && `прыжок ${p.hop} м/с`, p.side && `вбок ${p.side} м/с`, p.flare != null && `нитро ${p.flare * 100} % за снаряд`, p.smk && `дым ${p.smk} с`, p.blind && `${p.blind} с не стреляют`, p.ram && `таран ${p.ram} с`, p.grip && `держак x${p.grip[0]} ${p.grip[1]} с`, p.off && `по траве ${p.off} с`, p.dr && `занос ${p.dr} с`, p.mag && `магнит ${p.mag} с`, p.spin && 'разворот', p.dash && `рывок ${p.dash[0]} м/с² ${p.dash[1]} с`, p.heal && `здоровье +${p.heal * 100} %`, p.nos && `нитро +${Math.round(p.nos * 100)} %`].filter(Boolean).join(', '),
      inc = [0, 1, 2].map(k => { const r = bench(id, '', k); return r.dmg ? f(r.dmg) : r.blk ? '0, щит' : r.me.hopT > 0 || p.hop ? '0, под днищем' : p.gh ? '0, насквозь' : p.flare != null ? (p.eat ? '0, съеден' : '0, потерял цель') : '0, мимо'; }),
      out = p.arm ? ['', 'сетка', 'щит'].map(q => { const r = bench(id, q, null); return `${f(r.out)}${r.net ? `, снято ${r.net}` : ''}${r.blk ? ', щит' : ''}`; }) : ['', '', ''],
      net = [p.arm && `a: ${p.arm[0]}, назад ${p.arm[1]}; встречи cl`, p.sh && 'a: 5, 1 + срок', p.gh && 'a: 9, 1 + срок', p.flare != null && `jm: ${p.eat ? 2 : 1}, имена снарядов`, p.smk && 'jm: 3, срок', p.hop && 'высота в снимке хода s'].filter(Boolean).join('; ') || 'снимок хода s';
    return { id, name: p.n, kind, phase: p.gh ? `все, ${p.gh} с` : p.arm && [2, 13, 15].includes(p.arm[0]) ? 'свои сетки насквозь' : p.arm?.[0] == 14 ? 'свои снаряды насквозь' : 'нет', val, rocket: inc[0], core: inc[1], bolt: inc[2], open: out[0], vsNet: out[1], vsShield: out[2], net };
  });
}
// ровная прямая на настоящей карте: 160 м назад и 420 вперёд без трамплинов, поворотов и крыш над дорогой
export function flatAt(T, from = 600) {
  const W = i => ((i % T.N) + T.N) % T.N;
  for (const lim of [1.6e-3, 3e-3, 5e-3])
    for (let s = from; s < T.L - 700; s += 10) {
      let ok = !T.ramps.some(r => r.s > s - 160 && r.s < s + 420);
      for (let q = -120; q < 320 && ok; q += 10) {
        const i = W(Math.round((s + q) / T.ds));
        ok = Math.abs(T.k[i]) < lim && !(T.gr?.ceil && T.gr.ceil(T.x[i], T.z[i]) < 15);
      }
      if (ok) return s;
    }
  return 1500;
}
// Комната без сети: два отдельных мира, хозяин (машина 0) и гость (машина 1), у каждого свои часы и частота кадров. Выстрелы, встречи и удары ходят вестями
// с задержкой, каждая весть приходит дважды. В конце у обоих должно быть одно и то же: какие снаряды погашены, сколько нитей осталось, сколько дошло
export function room(env, warn) {
  const trk = straight(),
    { mk } = arena({ ...env, trk }),
    rows = [];
  // dd: на сколько метров вбок друг виден у нас не там, где он у себя
  const world = (cars, fps, i, dd = 0) => {
    const w = { i, mail: [], got: [], out: null },
      idx = c => w.W.C.indexOf(c),
      n = { a: 0 };
    w.W = mk(cars.map((q, j) => ({ ...q, me: j == i, net: j != i, d: (q.d || 0) + (j != i ? dd : 0) })), {
      fps,
      hk: {
        room: () => true,
        peer: c => 'pq'[idx(c)],
        who: c => (c ? idx(c) : -1),
        whom: j => (j < 0 ? null : w.W.C[j]),
        sent: (c, k, back, z) => (idx(c) == i ? (w.out(['arm', k, +(+back || 0).toFixed(1), z, ++n.a]), n.a) : 0),
        clash: e => w.out(['met', ...e]),
        sprung: k => w.out(['sp', k]),
        wave: c => idx(c) == i && w.got.push(6), // волну решает тот, кого она задела
        hit: (c, k, by, p) => {
          if (idx(c) == i) w.got.push(p.vk ?? k);
          else if (k < 3) w.out(['kick', p.vk ?? k, p.ct ? w.W.A.key(p) : '']);
        },
      },
    });
    return w;
  };
  const read = (w, e) => {
    const A = w.W.A,
      me = w.W.C[w.i],
      him = w.W.C[1 - w.i];
    if (e[0] == 'arm') A.remote(him, e[1], e[2], e[3], e[4]);
    else if (e[0] == 'met') A.told(...e.slice(1));
    else if (e[0] == 'sp') A.sprung?.(e[1], him);
    else if (!(me.ghost > 0 || me.sh > 0) && !(e[2] && A.spent(e[2]))) w.got.push(e[1]);
  };
  // weave: хозяин виляет, а гость видит его с задержкой и дорисовывает вперёд, как в игре. see: что хозяину показал датчик
  const play = (cars, script, lag, fps, dd, weave, see) => {
    const X = [world(cars, fps[0], 0, dd), world(cars, fps[1], 1, dd)];
    let now = 0;
    const side = t => weave[0] * Math.sin(weave[1] * t + weave[2]);
    X.forEach((w, i) => (w.out = e => X[1 - i].mail.push([now + lag * (0.8 + 0.4 * ((w.sn = ((w.sn || 0) + 1) % 5) / 4)), e, 1 + (e[0] == 'met')])));
    const at = [0, 0],
      did = new Set();
    for (; now < 6; now += 1 / 720)
      for (const w of X) {
        if (at[w.i] > now) continue;
        at[w.i] += w.W.dt;
        for (const m of w.mail.filter(m => m[0] <= now).sort((a, b) => a[0] - b[0])) {
          for (let q = 0; q < m[2]; q++) read(w, m[1]);
          w.mail.splice(w.mail.indexOf(m), 1);
        }
        if (weave) w.W.C[0].d = w.i ? side(now - lag) + (side(now - lag + 0.01) - side(now - lag)) * lag * 100 : side(now);
        script.forEach(([t, who, f], j) => who == w.i && t <= now && !did.has(j) && (did.add(j), f(w.W.A, w.W.C[who], w.W.C[1 - who])));
        w.W.step();
        if (see && !w.i) see(w, now);
      }
    const nets = w => w.W.A.walls.filter(q => q.hp > 0).map(q => w.W.A.key(q) + ':' + q.hp).sort().join();
    const mines = w => w.W.A.mines.map(q => w.W.A.key(q)).sort().join();
    return { nets: X.map(nets), mines: X.map(mines), dead: X.map(w => [...w.W.A.gone].sort().join(' ')), got: X.map(w => w.got.length), left: X.map(w => w.W.A.shots.length) };
  };
  const arm = (k, b) => (A, c, o) => ((c.arm = [k]), (c.sct = 0), (c.mag = k ? 0 : 1), A.fire(c, b, k < 3 || k == 11 ? o : null)),
    back = [{ s: 0, v: 40 }, { s: -90, v: 40 }],
    S = [
      ['Рой гостя в Сетку хозяина: три погасли, три дошли', back, [[0.1, 0, arm(14, 1)], [0.7, 1, arm(11, 0)]], r => r.got[0] == 3],
      ['ракета, потом ядро: ракета сняла нить, ядро две и дошло', back, [[0.1, 0, arm(14, 1)], [0.7, 1, arm(0, 0)], [1.6, 1, arm(1, 0)]], r => r.got[0] == 1],
      ['ядро в целую Сетку: погасло, Сетки нет', back, [[0.1, 0, arm(14, 1)], [0.7, 1, arm(1, 0)]], r => !r.got[0] && !r.nets[0]],
      ['дракон в целую Сетку: погас', back, [[0.1, 0, arm(14, 1)], [0.7, 1, arm(15, 0)]], r => !r.got[0] && !r.nets[0]],
      ['Луч гостя в Сетку: три такта из шести', [{ s: 0, v: 40 }, { s: -60, v: 40 }], [[0.3, 0, arm(14, 1)], [0.75, 1, arm(13, 0)]], r => r.got[0] == 3],
      ['Рой в Щит: ни одного', back, [[0.4, 0, arm(5, 0)], [0.7, 1, arm(11, 0)]], r => !r.got[0]],
      ['ядро навстречу ядру: гаснут оба', [{ s: 0, v: 30 }, { s: -190, v: 30 }], [[0.3, 0, arm(1, 1)], [0.3, 1, arm(1, 0)]], r => !r.got[0] && !r.got[1]],
      // друг виден на другом экране сбоку от своего настоящего места: решает его собственная машина
      ['гость въехал в Сетку хозяина у самого края', [{ s: 0, v: 40, d: 0 }, { s: -60, v: 45, d: 6.4 }], [[0.1, 0, arm(14, 1)]], r => !r.nets[0] && r.got[1] == 1, 2],
      ['гость объехал Сетку хозяина, хотя у того казалось, что задел', [{ s: 0, v: 40, d: 0 }, { s: -60, v: 45, d: 8.6 }], [[0.1, 0, arm(14, 1)]], r => !!r.nets[0] && !r.got[1], -2],
      ['гость въехал в мину хозяина', [{ s: 0, v: 40, d: 0 }, { s: -60, v: 45, d: 1 }], [[0.1, 0, arm(4, 1)]], r => !r.mines[0] && r.got[1] == 1, 2.5],
      ['гость объехал мину хозяина, хотя у того казалось, что задел', [{ s: 0, v: 40, d: 0 }, { s: -60, v: 45, d: 3.2 }], [[0.1, 0, arm(4, 1)]], r => !!r.mines[0] && !r.got[1], -2.5],
    ];
  // тот же датчик, когда стреляет друг: удар решает его машина, а предупреждает твоя
  if (warn) {
    const N = { 0: 'Очередь', 1: 'Таран', 2: 'Разряд', 11: 'Рой', 15: 'Дракон', 13: 'Луч', 6: 'Волна', 12: 'Комета' };
    for (const k of [0, 1, 2, 11, 15, 13, 6, 12])
      for (const D of k == 13 ? [30, 55] : k == 6 ? [6, 12] : k == 12 ? [30, 60] : [45, 90, 150])
        for (const lag of [0.04, 0.12, 0.25])
          for (const [i, wv] of [[0, 1, 0], [3.5, 1.3, 0.5], [4.5, 1.8, 2]].entries()) {
            const seen = [], live = new Map();
            let w0, n0 = 0;
            play([{ s: 0, v: 45 }, { s: k == 12 ? -D - 21 : -D, v: k == 12 ? 75 : 45 }], [[0.7, 1, arm(k, 0)]], lag, [[60, 60], [30, 144], [144, 30]][i], 0, wv, (w, now) => {
              w0 = w;
              for (const q of w.W.A.threats) {
                const a = live.get(q.j) || live.set(q.j, { a: now, b: 0 }).get(q.j);
                a.b = now;
              }
              for (; n0 < w.got.length; n0++) seen.push({ t: now, lead: Math.max(0, ...[...live.values()].map(a => (now - a.b < lag + 0.35 ? now - a.a : 0))) });
            });
            const shots = k == 11 ? 6 : 1;
            rows.push({ name: N[k], D, lag, i, hits: seen.length, shots, late: seen.filter(q => q.lead < 0.12).length, lead: seen[0]?.lead ?? 0, al: live.size, none: !seen.length && live.size ? 1 : 0 });
          }
    return rows;
  }
  for (const [name, cars, script, good, dd] of S)
    for (const lag of [0.04, 0.12, 0.25])
      for (const fps of [[60, 60], [30, 144], [144, 30]]) {
        const r = play(cars, script, lag, fps, dd),
          same = r.nets[0] == r.nets[1] && r.dead[0] == r.dead[1] && r.mines[0] == r.mines[1];
        rows.push({ name, lag, fps, same, good: good(r), r });
      }
  return rows;
}
// Можно ли перехватить: слушаемся AR.canStop(c, p) буквально. Сказал «пора» и чем: стреляем. Обещал погасить (left 0): снаряд не должен дойти
export function answers(env, fps = 60) {
  const trk = straight(),
    { mk } = arena({ ...env, trk }),
    rows = [];
  for (const k of [0, 1, 2, 15])
    for (const D of [70, 130, 200])
      for (const front of [0, 1])
        for (const j of [14, 6, 0, 1, 11, 15, 5, 9]) {
          const W = mk([{ v: 45 }, { s: front ? D : -D, v: 45 }], { fps }),
            A = W.A,
            [c, foe] = W.C;
          W.run(0.1);
          c.arm = [j];
          foe.arm = [k];
          if (k == 15) A.fire(foe, front, c);
          else W.shot(foe, k, { tg: c, back: front, o: { win: true } });
          const p = A.shots[0] || A.drg[0];
          foe.arm = []; // обещание касается этого снаряда: ответного залпа здесь нет
          let said = null;
          W.run(4, () => {
            if (said || p.dead || !(p.hp > 0)) return;
            const q = A.canStop(c, p)[0];
            if (!q?.now) return;
            said = q;
            c.sct = 0;
            c.mag = 1;
            A.fire(c, q.back, q.by == 'выстрел' ? foe : undefined, q.j);
          });
          const hit = W.log.hit.filter(h => h.c === c).length;
          rows.push({ k, D, front, j, said: !!said, by: said?.by || '', left: said?.left ?? null, hit });
        }
  return rows;
}
