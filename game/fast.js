// Ускорение: картинка та же, но движок не делает одну и ту же работу дважды за кадр
import * as T from 'three';
// встроенная гипотенуза на каждый вызов выделяет память и считает в десять раз дольше, а вызовов за кадр тысячи. Для метров на карте точность та же
{
  const slow = Math.hypot;
  Math.hypot = (a, b = 0, c, d) => (c === undefined ? Math.sqrt(a * a + b * b) : d === undefined ? Math.sqrt(a * a + b * b + c * c) : slow(a, b, c, d));
}
const up = T.Object3D.prototype.updateMatrixWorld;

// Неподвижный город: каждый кадр обходим только то, что в нём движется
export function still(root) {
  let dyn = null;
  const find = o => {
    for (const c of o.children) c.matrixAutoUpdate ? dyn.push(c) : find(c);
  };
  root.addEventListener('childadded', () => (dyn = null));
  root.updateMatrixWorld = function (f) {
    if (f || !dyn) {
      up.call(this, f);
      dyn = [];
      find(root);
    } else for (const o of dyn) o.updateMatrixWorld(false);
  };
}
// Машина: спрятанное не считается, а деталь, прикрученная к кузову без сдвига, просто берёт место кузова
function part(o, w) {
  if (!o.visible || o._sk) return;
  if (o.updateMatrixWorld !== up) return o.updateMatrixWorld(true);
  const p = o.position,
    q = o.quaternion,
    s = o.scale;
  if (o.matrixAutoUpdate && !p.x && !p.y && !p.z && !q.x && !q.y && !q.z && s.x === 1 && s.y === 1 && s.z === 1) {
    if (!o._id) {
      o.updateMatrix();
      o._id = 1;
    }
    o.matrixWorld.copy(w);
  } else {
    if (o.matrixAutoUpdate) o.updateMatrix();
    o._id = 0;
    o.matrixWorld.multiplyMatrices(w, o.matrix);
  }
  o.matrixWorldNeedsUpdate = false;
  const c = o.children;
  for (let i = 0; i < c.length; i++) part(c[i], o.matrixWorld);
}
export function hidden(root) {
  root.updateMatrixWorld = function (f) {
    if (f) return up.call(this, f);
    if (!this.visible) return;
    this.updateMatrix();
    if (this.parent) this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
    else this.matrixWorld.copy(this.matrix);
    this.matrixWorldNeedsUpdate = false;
    const c = this.children;
    for (let i = 0; i < c.length; i++) part(c[i], this.matrixWorld);
  };
}
// Один материал на обычных и повторяющихся предметах заставляет движок каждый кадр подбирать программу заново.
// Даём каждому виду предметов свою копию; копии повторяют цвет и свечение исходного материала (sync)
const pairs = [];
const kind = o => (o.isInstancedMesh ? (o.instanceColor ? 'c' : 'i') : 'm') + (o.geometry.attributes.color?.itemSize === 4 ? 4 : '');
export function split(root) {
  const use = new Map(),
    dep = {};
  root.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    // стекло с двух сторон движок рисует дважды и оба раза заново подбирает программу; плоским стёклам хватает одного прохода
    if (o.material.transparent && o.material.side === T.DoubleSide) o.material.forceSinglePass = true;
    const k = kind(o),
      m = o.material;
    if (o.isInstancedMesh && o.castShadow && !o.customDepthMaterial && !m.alphaTest && !m.alphaMap)
      o.customDepthMaterial = dep[k] ||= new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    if (!m.isMeshStandardMaterial) return;
    if (!use.has(m)) use.set(m, { [k]: m });
    const u = use.get(m);
    if (!u[k]) {
      const c = (u[k] = m.clone());
      c.onBeforeCompile = m.onBeforeCompile;
      c.customProgramCacheKey = m.customProgramCacheKey;
      c.userData = m.userData;
      pairs.push([m, c]);
    }
    o.material = u[k];
  });
}
export function sync() {
  for (const [m, c] of pairs) {
    c.color.copy(m.color);
    c.emissive.copy(m.emissive);
    c.emissiveIntensity = m.emissiveIntensity;
    c.opacity = m.opacity;
    c.roughness = m.roughness;
    c.metalness = m.metalness;
    c.envMapIntensity = m.envMapIntensity;
  }
}
// Какие окна открыты, написано классами на body (w-over, w-how, w-sets, w-photo, w-menu), а большое сообщение сверху классом ts на приборах.
// Правило стиля вида body:has(...) заставляло браузер пересчитывать все приборы при каждой новой метке или цифре: до 5 мс на кадр
export function windows() {
  const B = document.body.classList,
    $ = i => document.getElementById(i),
    W = ['over', 'how', 'sets', 'acc', 'book', 'photo', 'menu'].filter($),
    f = () => {
      for (const k of W) B.toggle('w-' + k, !$(k).hidden);
    },
    o = new MutationObserver(f);
  for (const k of W) o.observe($(k), { attributes: true, attributeFilter: ['hidden'] });
  f();
  const t = $('toast');
  if (t) new MutationObserver(() => $('hud').classList.toggle('ts', t.classList.contains('on'))).observe(t, { attributes: true, attributeFilter: ['class'] });
}
// Порядок рисования: сначала по программе, потом по материалу. Смена программы самая дорогая, движок же сортирует по номеру материала
// Машины и дома закрывают собой дорогу, а у неё самый тяжёлый шейдер: рисуем её последней, и закрытые точки не считаются совсем.
// Зелень от ближней к дальней: настоящие деревья, потом щиты, потом трава
export function order(r) {
  const P = r.properties,
    rank = c => (/^(croad|cwalk|cground|ground|road3|sea|rd\d)/.test(c) ? 3e4 : /^bark/.test(c) ? 1.9e4 : /^z(leaf|imp)/.test(c) ? 1.95e4 : /^(leaf|hleaf|hedge|scatP)/.test(c) ? 2e4 : /^imp/.test(c) ? 2.2e4 : /^tuft/.test(c) ? 2.5e4 : /ao3|^(uber|farcar|civ)/.test(c) ? 0 : 1e4),
    k = m => {
      if (m._pk) return m._pk;
      const p = P.get(m).currentProgram;
      return p ? (m._pk = p.id + 1 + rank(m.customProgramCacheKey())) : 0;
    };
  r.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || k(a.material) - k(b.material) || a.material.id - b.material.id || a.z - b.z || a.id - b.id);
}
