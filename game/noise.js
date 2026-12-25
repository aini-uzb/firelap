// Общий шум и случай без графики: им пользуются физика, карты и мастерская карт
export function rng(s) {
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const G2 = (() => {
  const r = rng(77),
    a = new Float32Array(65536);
  for (let i = 0; i < 65536; i++) a[i] = r() * 2 - 1;
  return a;
})();
export function noise(x, y) {
  const X = Math.floor(x),
    Y = Math.floor(y);
  let u = x - X,
    v = y - Y;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const g = (i, j) => G2[(i & 255) + ((j & 255) << 8)],
    a = g(X, Y),
    b = g(X, Y + 1);
  const p = a + (g(X + 1, Y) - a) * u,
    q = b + (g(X + 1, Y + 1) - b) * u;
  return p + (q - p) * v;
}
