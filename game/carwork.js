// Отдельный поток: читает файл новой машины (assets/cars/<код>.glb) и раскладывает его на готовые куски чисел.
// Соперникам нужны только дальние ступени, поэтому ближнюю для них не достаём и картинки берём вдвое мельче
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 },
  TA = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
self.onmessage = async ({ data: { id, url, lod } }) => {
  try {
    const q = await fetch(url);
    if (!q.ok) throw Error(url + ' ' + q.status);
    const b = await q.arrayBuffer(),
      v = new DataView(b),
      n = v.getUint32(12, true),
      j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n))),
      B = 28 + n,
      out = [],
      T = [];
    for (const o of j.nodes) {
      const l = +o.name[1];
      if (l < lod) continue;
      const p = j.meshes[o.mesh].primitives[0],
        a = {};
      for (const k of [...Object.keys(p.attributes), '']) {
        const c = j.accessors[k ? p.attributes[k] : p.indices],
          w = j.bufferViews[c.bufferView],
          F = TA[c.componentType],
          s = B + w.byteOffset,
          d = new F(b.slice(s, s + w.byteLength));
        T.push(d.buffer);
        a[k || 'index'] = { d, z: NC[c.type], st: w.byteStride ? w.byteStride / F.BYTES_PER_ELEMENT : 0, u: !!c.normalized };
      }
      out.push({ name: o.name, lod: l, p: o.translation, s: o.scale[0], a });
    }
    const img = {};
    for (const m of j.images || []) {
      if (m.name == 'small' ? !lod : lod) continue;
      const w = j.bufferViews[m.bufferView];
      const x = await createImageBitmap(new Blob([new Uint8Array(b, B + w.byteOffset, w.byteLength)], { type: m.mimeType }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      img[m.name] = x;
      T.push(x);
    }
    self.postMessage({ id, out, img }, T);
  } catch (e) {
    self.postMessage({ id, e: String(e.message || e) });
  }
};
