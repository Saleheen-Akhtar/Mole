// Render map text with the device font, using MapLibre's regular collision detection.
const treatments = {
  india: [19, 720, '#18372d'], country: [11, 550, '#58645c'], city: [11, 650, '#344f45'],
  road: [12, 650, '#2a453a'], landmark: [12, 700, '#14624b'], shop: [11, 650, '#634135'],
};
const surveyed = ['get', 'kind'];
const named = ['!=', ['coalesce', ['get', 'name'], ''], ''];
const pinImage = ['concat', 'mole:', surveyed, ':', ['get', 'name']];
const iconLayout = { 'icon-image': pinImage, 'icon-padding': 4 };

export function overviewLabels() {
  return {
    id: 'overview-names', type: 'symbol', source: 'india-overview',
    filter: ['==', ['geometry-type'], 'Point'],
    layout: { ...iconLayout, 'symbol-sort-key': ['match', surveyed, 'india', 0, 'country', 2, 1] },
  };
}

export function surveyLabels() {
  return [{
    id: 'survey-labels', type: 'symbol', source: 'survey', minzoom: 15.5,
    filter: ['all', named, ['in', surveyed, ['literal', ['shop', 'landmark']]]],
    layout: {
      ...iconLayout, 'icon-anchor': 'bottom', 'icon-offset': [0, -5],
      'symbol-sort-key': ['match', surveyed, 'landmark', 0, 1],
    },
  }, {
    id: 'survey-road-labels', type: 'symbol', source: 'survey', minzoom: 15.5,
    filter: ['all', named, ['==', surveyed, 'road']],
    layout: {
      ...iconLayout, 'symbol-placement': 'line', 'symbol-spacing': 300,
      'icon-rotation-alignment': 'map', 'icon-keep-upright': true,
    },
  }];
}

export function registerMapLabels(map) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return;
  map.on('styleimagemissing', ({ id }) => {
    const parts = /^mole:(\w+):(.+)$/u.exec(id);
    if (!parts || !Object.hasOwn(treatments, parts[1]) || map.hasImage(id)) return;
    const [, kind, name] = parts;
    const [size, weight, color] = treatments[kind];
    const font = `${weight} ${size}px system-ui, sans-serif`;
    const scale = 2;
    const padding = 4;
    context.font = font;
    const width = Math.ceil(context.measureText(name).width) + padding * 2;
    const height = size + padding * 2;
    canvas.width = width * scale;
    canvas.height = height * scale;
    context.scale(scale, scale);
    context.font = font;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    context.lineWidth = 2.6;
    context.strokeStyle = '#fbfcf5';
    context.fillStyle = color;
    context.strokeText(name, width / 2, height / 2);
    context.fillText(name, width / 2, height / 2);
    map.addImage(id, context.getImageData(0, 0, canvas.width, canvas.height), { pixelRatio: scale });
  });
}
