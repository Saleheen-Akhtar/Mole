const source = 'survey';
const building = ['==', ['get', 'kind'], 'building'];
const hasHeight = ['any', ['has', 'height'], ['has', 'illustrativeHeight']];
const height = ['number', ['get', 'height'], ['get', 'illustrativeHeight'], 0];
const color = ['to-color', ['get', 'color'], '#d8ccbe'];

export const buildingLight = { anchor: 'map', position: [1.5, 310, 43], color: '#fff9f2', intensity: .39 };

export function footprints() {
  const paint = { 'fill-color': color, 'fill-outline-color': '#a59e93' };
  return [{
    id: 'building-footprints', type: 'fill', source, maxzoom: 15,
    filter: ['all', building, hasHeight], paint,
  }, {
    id: 'flat-buildings', type: 'fill', source,
    filter: ['all', building, ['!', hasHeight]], paint,
  }];
}

export function shadows() {
  return {
    id: 'building-shadows', type: 'fill', source, minzoom: 17, filter: ['all', building, hasHeight],
    paint: {
      'fill-color': '#344652',
      'fill-opacity': ['interpolate', ['linear'], height, 3, .12, 12, .19, 42, .24],
      'fill-translate-anchor': 'map',
      'fill-translate': ['interpolate', ['exponential', 2], ['zoom'],
        17, ['literal', [4, 3]], 18, ['literal', [7, 5]], 20, ['literal', [22, 17]]],
    },
  };
}

export function buildings() {
  return {
    id: 'buildings', type: 'fill-extrusion', source, minzoom: 15, filter: ['all', building, hasHeight],
    paint: {
      'fill-extrusion-height': height, 'fill-extrusion-color': color,
      'fill-extrusion-vertical-gradient': true, 'fill-extrusion-opacity': 1,
    },
  };
}
