// Экран гонки во всех состояниях и размерах: не налезает ли что-нибудь друг на друга, на свою машину и на дорогу впереди, нет ли обрезанных надписей.
// args: "приставка;размеры;состояния (пусто: все);размеры, в которых снимать кадры;машина". Размер с «*1.3» это крупный интерфейс.
// Мир идёт только по нашей команде. Состояния: список имён в ST ниже. Итог: число пересечений, обрезков, наездов на машину и на дорогу.
(async () => {
  const g = __g, [p, sz, only, shot, car] = (window.__args || 'ha;').split(';'), $ = i => document.getElementById(i), w = t => new Promise(q => setTimeout(q, t)), out = [], bad = [];
  const args_ = !!only && 1, SZ = (sz || '1920x1080,1280x720,2560x1080,1920x1080*1.3').split(','), CAP = (shot ?? '1920x1080').split(','), ON = (only || '').split(',').filter(Boolean);
  localStorage.setItem('pk_tut1', '1'); localStorage.setItem('pk_tutd', '1'); document.querySelectorAll('#how').forEach(e => (e.hidden = true));
  window.__noin = 1; window.__auto = 0.95;
  const raf = window.requestAnimationFrame.bind(window); let held = null; window.requestAnimationFrame = f => { held = f; return 0; };
  await w(300); const T0 = performance.now();
  const step = (n, f) => { for (let i = 0; i < n; i++) { f?.(i); g.advance(1 / 60); } };
  const draw = async n => { for (let i = 0; i < n; i++) { g.draw(); await new Promise(raf); } };
  // ---------- что стоит на экране: [имя, рамка, вид]
  const RG = document.createRange(), seen = e => { for (let q = e; q && q != document.body; q = q.parentElement) { const c = getComputedStyle(q); if (q.hidden || c.display == 'none' || c.visibility == 'hidden' || +c.opacity < 0.06) return false; } return true; };
  // рамка по самим буквам и рисункам, пустые поля не считаются
  const tight = e => {
    const R = []; const go = q => { if (q.nodeType == 3) { if (!q.data.trim()) return; RG.selectNodeContents(q); for (const r of RG.getClientRects()) { const f = parseFloat(getComputedStyle(q.parentElement).fontSize), lh = r.height, k = Math.max(0, (lh - f * 0.86) / 2); R.push([r.left, r.top + k, r.right, r.bottom - k]); } return; } if (q.nodeType != 1 || !seen(q)) return; const c = getComputedStyle(q), r = q.getBoundingClientRect(); if (r.width && (/CANVAS|IMG|svg|KBD/i.test(q.tagName) || c.backgroundImage != 'none' || !/, 0\)$|transparent/.test(c.backgroundColor))) R.push([r.left, r.top, r.right, r.bottom]); for (const z of q.childNodes) go(z); };
    go(e); if (!R.length) return null; return [Math.min(...R.map(r => r[0])), Math.min(...R.map(r => r[1])), Math.max(...R.map(r => r[2])), Math.max(...R.map(r => r[3]))];
  };
  const round = (e, k) => { const r = e.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, a = (r.width / 2) * k, b = (r.height / 2) * k; return [x - a, y - b, x + a, y + b]; };
  const DOM = [['место', '.vz-pos'], ['список', '.vz-li'], ['время', '.vz-ti'], ['поворот', '#turn'], ['сообщение', '#msg'], ['задание', '#toast'], ['лента', '#feed > *', 1], ['изюминка', '.vz-pk'], ['взгляд назад', '.vz-back'], ['имя над соперником', '.vz-tag:not(.vz-inf)', 1], ['имя цели', '.vz-inf'], ['кто попал', '.vz-who', 1], ['имя друга', '#names > *', 1], ['огни', '#lamps'], ['название заезда', '#lower'], ['место на черте', '#plc'], ['тебя сбил', '#dead > *', 1], ['ты сбил', '#kcT > *', 1], ['обучение', '#tut'], ['режим', '.vz-bar', 1], ['здоровье босса', '.vz-boss']];
  const boxes = () => {
    const L = [];
    for (const [n, q, many] of DOM) for (const e of many ? document.querySelectorAll(q) : [document.querySelector(q)]) { if (!e || !seen(e)) continue; const r = tight(e); if (r && r[2] - r[0] > 2) L.push([n + (many ? ' «' + e.textContent.slice(0, 16) + '»' : ''), r, 'б']); }
    const m = document.querySelector('.vz-map'), s = document.querySelector('.vz-gas'); if (m && seen(m)) L.push(['карта', round(m, 0.82), 'б']); if (s && seen(s)) { const r = round(s, 0.92), t = tight(s.querySelector('b')); L.push(['скорость', [Math.min(r[0], t[0]), Math.min(r[1], t[1]), Math.max(r[2], t[2]), Math.max(r[3], t[3])], 'б']); }
    const G = g.HU.gl, A = G.buf.array; let ti = 0, tu = 0;
    if (seen($('hud'))) for (let i = 0; i < G.n; i++) {
      const o = i * 20, [x, y, a, b] = A.subarray(o, o + 4), k = A[o + 8], al = A[o + 7]; if (al < 0.06) continue;
      if (k == 0) L.push(['плитка ' + ++ti, [x - a / 1.62, y - b / 1.62, x + a / 1.62, y + b / 1.62], 'г']);
      if (k == 2 && al > 0.12) L.push(['пустое место', [x - a / 1.3, y - b / 1.3, x + a / 1.3, y + b / 1.3], 'г']);
      if (k == 3) L.push(['полоса ' + (tu++ ? 'здоровья' : 'нитро'), [x - a + 1.6 * b, y - 0.45 * b, x + a - 1.6 * b, y + 0.45 * b], 'г']);
    }
    return L;
  };
  // своя машина на экране: восемь углов кузова
  const V = new g.T.Vector3(), mine = () => {
    const v = g.pv, P = g.P; if (P.wr || g.KC || g.st == 'menu' || !v.root.visible || g.HU.g.camI) return null; const G = v.g, hw = Math.max(...G.hubs.map(h => Math.abs(h[0]))) + 0.13; v.root.updateMatrixWorld(true); g.cam.updateMatrixWorld(true); let r = [1e9, 1e9, -1e9, -1e9];
    // то, что видно: бампер на высоте ладони от земли и колёса, которые стоят на земле. Пустая земля под свесом бампера машиной не считается
    const Z = G.hubs.map(h => h[1]), z0 = Math.max(...Z) + 0.12, z1 = Math.min(...Z) - 0.12, C = []; for (const x of [-hw, hw]) { for (const z of [G.L[0], G.L[1]]) C.push([x, 0.2, z], [x, G.H * 0.6, z]); C.push([x, 0, z0], [x, 0, z1]); }
    for (const [x, y, z] of C) { V.set(x, y, z).applyMatrix4(v.root.matrixWorld).project(g.cam); if (V.z > 1) return null; const X = (V.x * 0.5 + 0.5) * innerWidth, Y = (0.5 - V.y * 0.5) * innerHeight; r = [Math.min(r[0], X), Math.min(r[1], Y), Math.max(r[2], X), Math.max(r[3], Y)]; }
    return r;
  };
  const over = (a, b, m = 1) => { const x = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), y = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); return x > m && y > m ? x * y : 0; };
  let N = { pair: 0, car: 0, road: 0, cut: 0, st: 0 };
  const SKIP = [/^имя.*\|имя цели/, /^имя над.*\|имя над/];
  const look = n => {
    N.st++; const L = boxes(), W = innerWidth, H = innerHeight, me = mine(), E = [];
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { if (/тебя сбил|ты сбил/.test(L[i][0]) && /тебя сбил|ты сбил/.test(L[j][0])) { if (over(L[i][1], L[j][1], 3)) { N.pair++; E.push(`налезает ${L[i][0]} + ${L[j][0]}`); } continue; } if (SKIP.some(q => q.test(L[i][0] + '|' + L[j][0]))) continue; if (over(L[i][1], L[j][1])) { N.pair++; E.push(`налезает ${L[i][0]} + ${L[j][0]}`); } }
    for (const [a, r] of L) {
      if (me && !/имя|кто попал/.test(a) && over(r, me, 3)) { N.car++; E.push('на машине ' + a + ' ' + Math.round((over(r, me) / ((r[2] - r[0]) * (r[3] - r[1]))) * 100) + '%'); }
      if (!/имя|кто попал|огни|сбил|название|на черте|обучение/.test(a) && over(r, [W * 0.3, H * 0.25, W * 0.7, H * 0.7], 3)) { N.road++; E.push('на дороге впереди ' + a); }
      if (!/имя/.test(a) && (r[0] < -1 || r[1] < -1 || r[2] > W + 1 || r[3] > H + 1)) { N.cut++; E.push('за краем ' + a); }
    }
    for (const e of document.querySelectorAll('#hud *, #dead *, #kcT *, #lower *, #tut *, #plc *')) if (e.childNodes.length && [...e.childNodes].some(q => q.nodeType == 3 && q.data.trim()) && seen(e) && !e.closest('.vz-tag') && getComputedStyle(e).overflowX != 'visible' && e.scrollWidth > e.clientWidth + 1) { N.cut++; E.push('обрезано «' + e.textContent.slice(0, 24) + '»'); }
    if (E.length) bad.push(n + ': ' + [...new Set(E)].join('; ')); return { L, me };
  };
  let size = ''; const done = () => document.getAnimations().forEach(a => { try { if (isFinite(a.effect?.getComputedTiming().endTime) && a.playState == 'running') a.finish(); } catch {} });
  const see = async (n, keep) => { if (!keep) done(); step(1); done(); const r = look(size + ' ' + n); if (CAP.includes(size)) { await draw(2); await w(30); await snap(`check/shots/${p}_${size.replace(/[x*.]\w+/g, q => q.replace('*', 'k').replace('.', ''))}_${n}.jpg`); } return r; };
  // ---------- расстановка
  const S = 1500, calmR = () => g.riv.forEach(c => { c.arm = []; c.fcd = 99; c.rgT = 99; });
  const FAR = [[45, -3], [90, 3], [-30, 2], [140, 0], [200, 2], [260, -2], [330, 0]];
  const set = (P_ = {}, R = FAR, n = 45) => {
    const P = g.P; if (g.KC) step(60 * 4); P.wr = null; P.ghost = 0; P.sh = P.emp = P.fan = P.icy = 0; P.place(S, 1); P.vx = Math.sin(P.yaw) * 45; P.vz = Math.cos(P.yaw) * 45; P.gear = 4; P.nosOn = false;
    Object.assign(P, { dmg: 0.2, nos: 0.6, arm: [1, 7, 0], mag: 2 }, P_); g.AR.shots.length = g.AR.q.length = g.AR.mines.length = 0;
    g.riv.forEach((c, i) => { const [a, d] = R[i] || [400 + i * 30, 0]; c.wr = null; c.out = c.hid = 0; c.ghost = c.sh = c.emp = 0; c.place(S + a, d); c.v = 45; c.dmg = [0.35, 0.1, 0, 0.6, 0, 0, 0][i] || 0; c.arm = []; c.fcd = 99; c.rgT = 99; });
    g.HU.arcs.length = 0; $('feed').replaceChildren(); $('msg').style.opacity = 0; $('toast').classList.remove('on'); g.HU.clear?.(); step(n, calmR);
  };
  const hit = (c, k, dm) => { const P = g.P, a = Math.atan2(P.x - c.x, P.z - c.z); g.AR.hk.hit(P, k > 9 ? 0 : k, c, { x: P.x, y: 0.7, z: P.z, h: a, k, vk: k > 9 ? k : undefined, dm }); };
  const race = (m = 0, cur = null, laps = 2) => { g.setCur(cur); g.OPT.mode = cur == null ? m : 0; g.OPT.laps = laps; g.OPT.tod = 2; g.OPT.wet = 0; g.start(); if (cur == null) g.setCur(null); g.todSet(); step(60 * 9, calmR); };
  const kill = (c, k = 0) => { c.dmg = 0.95; g.AR.hk.hit(c, k > 9 ? 0 : k, g.P, { x: c.x, y: 0.7, z: c.z, h: g.P.yaw, k, vk: k > 9 ? k : undefined }); };
  const SCENE = f => { window.__noin = 0; window.__auto = 0; const v = f(); return v; };
  const ST = {
    async pusto() { set({ arm: [] }); await see('01_pusto'); },
    async polno() { set({ arm: [0, 5, 12], mag: 3 }); await see('02_polno'); },
    async nitro() { set({ arm: [7, 13], nos: 0.9 }); step(24, () => { g.P.nosOn = true; g.P.nosM = 1; g.P.nos = 0.7; }); await see('03_nitro'); set({ arm: [2], nos: 1 }); step(18, () => { g.P.nosOn = true; g.P.nosM = 2; g.P.nos = 0.5; }); await see('03_nitro2'); g.P.nosOn = false; },
    async schit() { set({ arm: [1, 5], sh: 5 }); g.P.sh = 5; step(10); await see('04_schit'); },
    async udar() { set(); const c = g.riv[2]; c.place(g.P.dist - 18, 5); c.v = 45; step(4); hit(c, 1, 0.3); step(9); await see('05_udar', 1); set(); hit(g.riv[0], 2); step(12); await see('05_zagloh', 1); },
    async letit() { set(); const c = g.riv[2]; c.place(g.P.dist - 120, 2); c.v = 45; c.arm = [1]; g.AR.fire(c, 0, g.P); step(30); await see('06_letit'); },
    async pricel() { set({ arm: [0, 5] }, [[16, 3], [34, -4], [-12, 2]]); step(20, calmR); await see('07_blizko'); },
    async malo() { set({ dmg: 0.78, arm: [3], nos: 0.05 }); step(9); await see('08_malo'); },
    async mesto() { set({ arm: [1] }, [[-8, -4], [30, 3], [60, 0]]); step(8); await see('09_obgon', 1); },
    async nazad() { set({ arm: [1, 4, 6] }, [[60, 0], [-24, -1]]); g.key.KeyB = 1; step(40); await see('10_nazad'); g.key.KeyB = 0; step(8); },
    async tolpa() {
      set({ arm: [0, 7, 11], mag: 3 }, [[16, 3], [34, -4], [-12, 2]]); g.OPT.kc = 0; g.HU.kill(g.riv[4], g.riv[5], 1); g.HU.kill(g.riv[5], g.riv[6], 8); step(3); kill(g.riv[1], 12); step(3); hit(g.riv[2], 2); g.stat('jump', 0.01); step(4); await see('11_tolpa', 1); g.OPT.kc = 1; step(60 * 4, calmR);
    },
    async dlinno() { const NM = g.riv.map(c => c.name); g.riv[0].name = 'Александр_Шт'; g.riv[2].name = 'Абдурахмон М'; /* длиннее двенадцати букв имя не бывает */ set({ arm: [1] }, [[26, -2], [60, 3], [-20, 2]]); hit(g.riv[2], 0); step(30); await see('12_dlinno', 1); g.crashMe(0, 0, 0, g.riv[2].name, 6); step(40); await see('12_dlinno_smert'); step(60 * 5); g.riv.forEach((c, i) => (c.name = NM[i])); },
    async smert() { set(); g.crashMe(0, 0, 0, g.riv[1].name, 1); step(6); await see('13_tebya0', 1); step(50); await see('13_tebya'); step(60 * 5); set(); g.crashMe(3, 0, 0); step(40); await see('14_avariya'); step(60 * 5); },
    async sbil() { set({ arm: [1, 7] }, [[55, 1]]); kill(g.riv[0], 1); step(50); await see('15_sbil'); step(60 * 7, calmR); set({ arm: [1, 7] }, [[30, 0]]); g.OPT.kc = 0; kill(g.riv[0], 13); step(10); await see('16_sbil_bez_pokaza', 1); g.OPT.kc = 1; step(60 * 4, calmR); },
    async krug() { set(); g.P.place(g.trk.L - 20, 0); g.P.lapN = 1; g.P.vx = Math.sin(g.P.yaw) * 45; g.P.vz = Math.cos(g.P.yaw) * 45; g.riv.forEach((c, i) => c.place(g.trk.L + 30 - i * 25, ((i % 3) - 1) * 3)); step(40, calmR); await see('17_posledniy', 1); },
    async start() { await SCENE(async () => { g.setCur(null); g.OPT.mode = 0; g.OPT.laps = 2; g.start(); step(95); await see('18_nazvanie'); step(60 * 3); while (document.getElementById('lamps').hidden && g.st == 'grid') step(5); step(110); await see('19_ogni'); for (let i = 0; i < 900 && g.st == 'grid'; i++) g.advance(1 / 60); step(8); await see('20_poehali', 1); }); window.__noin = 1; window.__auto = 0.95; },
    async finish() {
      await SCENE(async () => { g.P.arm = []; g.P.lapN = 2; g.P.wr = null; g.P.place(2 * g.trk.L - 6, 0); g.P.lapN = 2; g.P.dist = 2 * g.trk.L - 6; g.P.vx = Math.sin(g.P.yaw) * 45; g.P.vz = Math.cos(g.P.yaw) * 45; g.riv.forEach((c, i) => c.place(2 * g.trk.L - 30 - i * 40, 2)); for (let i = 0; i < 300 && g.st != 'finish'; i++) g.advance(1 / 60); step(70); await see('21_cherta', 1); step(60 * 7); await w(500); await see('22_itogi'); });
      window.__noin = 1; window.__auto = 0.95;
    },
    async pauza() { race(0); set(); dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); await w(300); await see('23_pauza'); $('pbook')?.click(); await w(400); await see('24_arsenal'); dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); await w(100); if (!$('over').hidden) dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); await w(100); step(5); },
    async rezhimy() { for (let m = 1; m < g.MODES.length; m++) { race(m); const id = g.MODES[m].id; if (id == 'stunt') { g.RUN.score = 12450; g.RUN.mult = 5; } if (id == 'elim') g.RUN.out = 4.2; if (id == 'gates') { g.RUN.gate = 12; g.RUN.left = 4.6; } if (id == 'hunt') step(60 * 14, () => (g.P.ghost = 1)); g.P.arm = [1, 5]; step(40); await see('3' + m + '_' + id); } },
    async boss() { const i = g.CAREER.findIndex(c => c.boss && (c.map | 0) == g.OPT.map); if (i < 0) return; race(0, i); g.riv[0].place(g.P.dist + 30, 2); g.P.arm = [1, 5]; step(40, calmR); await see('40_boss'); g.setCur(null); },
    // чистые кадры без приборов: подложка для макета (check/hudmock.html), и портреты машин
    async fony() {
      const D = g.HU.draw, H = $('hud'); g.HU.draw = () => {}; const no = document.createElement('style'); no.textContent = '#hud,#names{opacity:0!important}'; document.head.append(no);
      for (const [n, tod, v, wet] of [['noch0', 2, 0, 0], ['den0', 0, 0, 0], ['noch1', 2, 42, 1], ['den1', 0, 42, 0], ['den2', 0, 80, 0], ['zakat1', 1, 30, 0]]) { g.OPT.tod = tod; g.OPT.wet = wet; g.wetSet?.(); g.todSet(); set({ arm: [], dmg: 0 }, [[22, 3.4], [60, -3], [90, 2], [-20, 0], [130, -2], [160, 2], [200, 0]]); g.P.vx = Math.sin(g.P.yaw) * v; g.P.vz = Math.cos(g.P.yaw) * v; step(v ? 30 : 4, () => { calmR(); if (v) { g.P.vx = Math.sin(g.P.yaw) * v; g.P.vz = Math.cos(g.P.yaw) * v; } }); if (!v) { g.P.vx = g.P.vz = 0; window.__auto = 0; step(90, () => { calmR(); g.P.vx = g.P.vz = 0; }); window.__auto = 0.95; } g.SK?.flush?.(); await draw(4); await w(60); await snap(`check/shots/fon_${n}_${g.OPT.map}.jpg`); const r = mine(); out.push(`фон ${n}: машина ${r?.map((q, i) => (q / (i % 2 ? innerHeight : innerWidth)).toFixed(3))}`); }
      g.HU.draw = D; no.remove(); g.OPT.wet = 0; g.wetSet?.(); g.OPT.tod = 2; g.todSet();
      let k = 0; for (const c of [g.P, ...g.riv]) { const e = g.HU.g.face(c); if (!e) continue; window.__raw = e.toDataURL('image/png').split(',')[1]; await snap('file:shots/lico_' + k++ + '.png'); }
      out.push('портретов ' + k);
    },
    // куда на экране ездит своя машина: по секундам автопилота с нитро, в прыжке и в заносе
    async razmah() {
      for (const c of [0, 23, 41]) { if (!g.CARS[c] || g.CARS[c].off) continue; if (g.need) await g.need(c); g.pickCar(c); race(0); const Q = []; for (let i = 0; i < 60 * 40; i++) { calmR(); if (i % 300 < 90) { g.P.nosOn = true; g.P.nosM = i % 600 < 300 ? 2 : 1; g.P.nos = 0.6; } g.advance(1 / 60); const r = mine(); if (r) Q.push([r[0] / innerWidth, r[2] / innerWidth, r[3] / innerHeight, r[1] / innerHeight]); }
        const q = (k, f) => { const a = Q.map(r => r[k]).sort((x, y) => x - y); return +a[Math.min(a.length - 1, Math.floor(a.length * f))].toFixed(3); }; out.push(`${size} машина ${g.CARS[c].id}: левый край ${q(0, 0.01)} / ${q(0, 0.5)}, правый ${q(1, 0.5)} / ${q(1, 0.99)}, низ ${q(2, 0.5)} / ${q(2, 0.95)} / ${q(2, 0.99)}, верх ${q(3, 0.5)}`); }
      g.pickCar(+(car || 0));
    },
  };
  g.pickCar(+(car || 0));
  for (const z of SZ) {
    size = z; const [a, k] = z.split('*'); document.documentElement.style.fontSize = ''; await snap('size:' + a); if (k) { document.documentElement.style.fontSize = parseFloat(getComputedStyle(document.documentElement).fontSize) * +k + 'px'; } dispatchEvent(new Event('resize')); g.HU.size();
    race(0); for (let i = 0; i < 40; i++) g.draw(); await w(200);
    for (const n of ON.length ? ON : Object.keys(ST).filter(q => (z == SZ[0] && !args_) || !/razmah|fony/.test(q))) { try { await ST[n](); } catch (e) { bad.push(z + ' ' + n + ': ОШИБКА ' + e.message + ' ' + (e.stack || '').split('\n')[1]); } if (g.st != 'race') race(0); }
    out.push(`${z}: ${((performance.now() - T0) / 1000).toFixed(0)} с`);
  }
  document.documentElement.style.fontSize = '';
  window.requestAnimationFrame = raf; if (held) raf(held);
  return { ok: !(N.pair + N.car + N.road + N.cut), итог: `кадров проверено ${N.st}: пересечений ${N.pair}, на своей машине ${N.car}, на дороге впереди ${N.road}, обрезано или за краем ${N.cut}`, out, bad };
})();
