// хранилище браузера в памяти: для сухих проверок сохранений и аккаунтов
export class LS {
  constructor(o = {}, max = Infinity) {
    this.m = new Map(Object.entries(o));
    this.max = max;
  }
  get length() {
    return this.m.size;
  }
  key(i) {
    return [...this.m.keys()][i] ?? null;
  }
  getItem(k) {
    return this.m.get(k) ?? null;
  }
  setItem(k, v) {
    v = String(v);
    let n = k.length + v.length;
    for (const [q, s] of this.m) if (q != k) n += q.length + s.length;
    if (n > this.max) throw new DOMException('нет места', 'QuotaExceededError');
    this.m.set(k, v);
  }
  removeItem(k) {
    this.m.delete(k);
  }
  all() {
    return Object.fromEntries([...this.m].sort());
  }
}
