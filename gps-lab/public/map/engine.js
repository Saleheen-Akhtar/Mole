// leak-class: public
let enginePromise;

function loadAsset(tag, attributes) {
  return new Promise((resolve, reject) => {
    const element = document.createElement(tag);
    Object.assign(element, attributes);
    element.addEventListener('load', resolve, { once: true });
    element.addEventListener('error', () => {
      element.remove();
      reject(new Error('Map assets unavailable'));
    }, { once: true });
    document.head.append(element);
  });
}

export function loadMapEngine() {
  enginePromise ??= Promise.all([
    loadAsset('link', { rel: 'stylesheet', href: '/vendor/maplibre/maplibre-gl.css' }),
    loadAsset('script', { src: '/vendor/maplibre/maplibre-gl.js' }),
  ]).then(() => window.maplibregl);
  return enginePromise;
}
