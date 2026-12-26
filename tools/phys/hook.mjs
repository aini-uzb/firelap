// Подмена для сухого стенда: three берётся из папки игры, а gfx.js (шейдеры, видеокарта) становится пустышкой с теми же именами
import fs from 'node:fs';
const G = new URL('../../game/', import.meta.url).href,
  names = [...fs.readFileSync(new URL('gfx.js', G), 'utf8').matchAll(/^export (?:const|let|function|class|async function) ([\w$]+)/gm)].map(m => m[1]),
  own = { fx: 'export const fx=m=>m;', U: 'const V=()=>({value:0});export const U=new Proxy({},{get:(o,k)=>(o[k]||=V())});', LOW: 'export const LOW=!!globalThis.process?.env.LOW;', LITE: 'export const LITE=0;', RICH: 'export const RICH=0;' },
  STUB = Object.values(own).join('') + names.filter(n => !own[n]).map(n => `export const ${n}=()=>null;`).join('');
export async function resolve(s, c, n) {
  if (s === 'three') return { url: G + 'three/build/three.module.js', shortCircuit: true };
  if (s.startsWith('three/addons/')) return { url: G + 'three/examples/jsm/' + s.slice(13), shortCircuit: true };
  if (s.endsWith('gfx.js')) return { url: 'data:text/javascript,' + encodeURIComponent(STUB), shortCircuit: true };
  return n(s, c);
}
export async function load(u, c, n) { if (u.startsWith(G) && u.endsWith('.js')) return n(u, { ...c, format: 'module' }); return n(u, c); }
