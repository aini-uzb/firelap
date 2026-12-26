// пустышка страницы: чтобы модули с окнами открывались без браузера
const any = () =>
  new Proxy(function () {}, {
    get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : k == 'length' ? 0 : k == 'then' || k == 'fonts' ? undefined : any()),
    apply: () => any(),
    construct: () => any(),
    set: () => true,
  });
Object.assign(globalThis, { window: globalThis, document: any(), matchMedia: () => ({ matches: false }), addEventListener() {}, removeEventListener() {}, innerWidth: 1280, innerHeight: 720, requestAnimationFrame: () => 0, getComputedStyle: () => any(), location: { search: '' } });
for (const k of ['MutationObserver', 'ResizeObserver', 'Image', 'HTMLElement']) globalThis[k] ||= class { observe() {} disconnect() {} };
