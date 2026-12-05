// leak-class: shared room boundary
import { areaBounds, areaGeometry, areaMargin } from '../play-area.js';

export function gridStep(area) {
  return area.radius === 100 ? 25 : area.radius === 250 ? 50 : 100;
}

export function gridGeometry(area) {
  const spacing = gridStep(area);
  const halfSteps = Math.ceil(4 * (area.radius + areaMargin) / spacing);
  const extent = halfSteps * spacing;
  const [[west, south], [east, north]] = areaBounds(area, extent, extent);
  const features = [];
  for (let step = 0; step <= halfSteps * 2; step += 1) {
    const fraction = step / (halfSteps * 2);
    const x = west + fraction * (east - west);
    const y = south + fraction * (north - south);
    for (const coordinates of [[[x, south], [x, north]], [[west, y], [east, y]]]) {
      features.push({
        type: 'Feature', properties: { axis: step === halfSteps }, geometry: { type: 'LineString', coordinates },
      });
    }
  }
  return { type: 'FeatureCollection', features };
}

export function installAreaLayer(map, area, showGrid) {
  map.addSource('map-grid', { type: 'geojson', data: gridGeometry(area) });
  map.addLayer({
    id: 'map-grid-lines', type: 'line', source: 'map-grid',
    layout: { visibility: showGrid ? 'visible' : 'none' },
    paint: {
      'line-color': '#5c8075',
      'line-opacity': ['case', ['get', 'axis'], .44, .22],
      'line-width': ['case', ['get', 'axis'], 1.2, 1],
    },
  }, 'survey-terrain');
  map.addSource('play-area', { type: 'geojson', data: areaGeometry(area) });
  map.addLayer({
    id: 'play-area-interior', type: 'fill', source: 'play-area',
    paint: { 'fill-color': '#135a43', 'fill-opacity': .06 },
  }, 'survey-pins');
  map.addLayer({
    id: 'play-area-outline', type: 'line', source: 'play-area',
    paint: { 'line-color': '#187b59', 'line-width': 2.5, 'line-dasharray': [3, 1.6] },
  }, 'survey-pins');
}

export function drawArea(map, area) {
  map.getSource('play-area')?.setData(areaGeometry(area));
  map.getSource('map-grid')?.setData(gridGeometry(area));
}
