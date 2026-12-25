// Отдельный поток: читает файлы и разбирает их, пока основной строит город. Модели всех машин занимают 41 МБ, их разбор останавливал полосу загрузки
const raw = async (id, p) => {
  const q = await fetch('assets/' + p);
  if (!q.ok) throw Error(p + ' ' + q.status);
  const rd = q.body.getReader(),
    c = [];
  let n = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    c.push(value);
    n += value.length;
    self.postMessage({ p, n });
  }
  return new Blob(c);
};
const bytes = async j => {
  const s = atob(j.b64),
    o = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
  return j.gz ? new Response(new Blob([o]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : o.buffer;
};
self.onmessage = async ({ data: { id, p, how } }) => {
  try {
    const b = await raw(id, p);
    let v,
      t = [];
    if (how == 'img') t = [(v = await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))];
    else if (how == 'raw') v = [{}, (t = [await b.arrayBuffer()])[0]]; // голые числа: деревья карт 3 и 4
    else {
      v = JSON.parse(await b.text());
      // упакованная двоичная часть: сама она отдельно, описание отдельно
      if (how == 'bin') {
        const d = await bytes(v[0]);
        delete v[0].b64;
        v = [v[0], d];
        t = [d];
      }
    }
    self.postMessage({ id, v }, t);
  } catch (e) {
    self.postMessage({ id, e: String(e.message || e) });
  }
};
