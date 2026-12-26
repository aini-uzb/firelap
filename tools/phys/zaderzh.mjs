// Задержание в погоне: стою рядом с патрулём, выползаю медленно, еду. Сколько секунд до ареста и бывает ли он на ходу.
//   node --import ./tools/phys/reg.mjs tools/phys/zaderzh.mjs [карты] [уровни]
import { load } from './race.mjs';
const [mapS = '0,2', lvS = '0,1,2,3'] = process.argv.slice(2);
let bad = 0;
for (const m of mapS.split(',').map(Number)) {
  const R = load(m, { up: 8 });
  for (const lv of lvS.split(',').map(Number)) {
    const res = [];
    for (const [nm, thr, brk] of [['стою', 0, 1], ['ползу 5 м/с', 5, 0], ['еду', null, 0]]) {
      R.start({ seed: 1, lvl: lv, arm: 0, tr: 0, mode: 'hunt' });
      const P = R.P, S = R.S, pil = S.pilot;
      S.endMode = () => {};
      let on = 0, slow = 0, t0 = null, at = null;
      S.pilot = (P_, I, pace, off) => {
        pil(P_, I, pace, off);
        if (on && thr != null) { I.br = P_.speed > thr + 0.5 ? 1 : 0; I.th = thr && P_.speed < thr ? 0.4 : 0; if (!thr) { I.th = 0; I.hb = 1; } }
        return I;
      };
      for (let i = 0; i < 60 * 45 && at == null; i++) {
        R.step(1 / 60);
        if (S.RUN) ((S.RUN.lives = 3), (S.RUN.left = 60));
        if (R.t > 10) on = 1;
        if (on && P.speed < 8 && t0 == null) t0 = R.t;
        if (P.wr && on) at = R.t;
      }
      S.pilot = pil;
      res.push(`${nm}: ${at == null ? 'не взяли' : (at - (t0 ?? at)).toFixed(1) + ' с'}`);
      if (nm == 'стою' && at == null) bad++;
    }
    console.log(`карта ${m} ур.${lv}: ${res.join(', ')}`);
  }
}
console.log(bad ? 'ПЛОХО ' + bad : 'ок');
