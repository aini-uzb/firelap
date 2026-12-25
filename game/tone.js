// Личный цвет игрока: краска его машины, приведённая к виду, который читается на тёмной панели.
// Ставит на страницу --car (сам цвет) и --car-ink (цвет текста поверх него). Правила: docs/ui-2026.md
const TAR = [0x14, 0x19, 0x1b],
  CHALK = '#eef2f0',
  INK = '#0d1113';
const lin = v => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
  gam = v => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)));
const lum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
export const contrast = (a, b) => {
  const x = lum(a),
    y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
// светлота меняется в OKLab: оттенок при осветлении не уплывает
const toLab = c => {
  const [r, g, b] = c.map(lin),
    l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};
// если такой яркий цвет экран показать не может, убавляем насыщенность, а не оттенок
const fromLab = ([L, a, b]) => {
  for (let k = 1; k > 0.05; k -= 0.04) {
    const c = rgbOf(L, a * k, b * k);
    if (c.every(v => v > -0.004 && v < 1.004)) return c.map(gam);
  }
  return rgbOf(L, 0, 0).map(gam);
};
const rgbOf = (L, a, b) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
};
const css = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
// чистый счёт, без страницы: [цвет, цвет текста на нём]
export function toneOf(hex) {
  const c = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  let [L, a, b] = toLab(c);
  const ch = Math.hypot(a, b);
  // белая, серая и чёрная машина своего цвета не имеют
  if (ch < 0.035) return [CHALK, INK];
  let q = c;
  const L0 = L;
  for (let i = 0; i < 60 && contrast(q, TAR) < 3.9; i++) {
    L += 0.015;
    // вместе со светом добавляем цвета, иначе тёмно-синяя превращается в серую, а красная в розовую
    const k = Math.max((L / L0) * 0.94, Math.min(2.2, 0.13 / ch));
    q = fromLab([L, a * k, b * k]);
  }
  const ink = contrast(q, [13, 17, 19]) >= contrast(q, [255, 255, 255]) ? INK : '#ffffff';
  return [css(q), ink];
}
export function carTone(hex) {
  const [c, i] = toneOf(hex >>> 0),
    s = document.documentElement.style;
  s.setProperty('--car', c);
  s.setProperty('--car-ink', i);
  return c;
}
