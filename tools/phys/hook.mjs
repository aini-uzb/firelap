const G = new URL('../../game/', import.meta.url).href;
export async function resolve(s, c, n) {
  if (s === 'three') return { url: G + 'three/build/three.module.js', shortCircuit: true };
  if (s.startsWith('three/addons/')) return { url: G + 'three/examples/jsm/' + s.slice(13), shortCircuit: true };
  if (s.endsWith('gfx.js')) return { url: 'data:text/javascript,' + encodeURIComponent("export const fx=(m)=>m;export const U={};export const LITE=0,LOW=0;"), shortCircuit: true };
  return n(s, c);
}
export async function load(u, c, n) { if (u.startsWith(G) && u.endsWith('.js')) return n(u, { ...c, format: 'module' }); return n(u, c); }
