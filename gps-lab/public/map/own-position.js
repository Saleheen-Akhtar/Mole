// leak-class: role-scoped (only this device's browser fix)
const empty = { type: 'FeatureCollection', features: [] };
const metersPerDegree = 111_194.927;
const staleMs = 15_000;
const blue = '#0A84FF';
const gray = '#52645D';

function distance(a, b) {
  const east = (a.lng - b.lng) * Math.cos(b.lat * Math.PI / 180);
  return Math.hypot(east, a.lat - b.lat) * metersPerDegree;
}

export function filteredFix(previous, latest, simulated) {
  if (!previous || simulated || distance(previous, latest) > 30) return latest;
  return {
    ...latest,
    lng: previous.lng + (latest.lng - previous.lng) * 0.72,
    lat: previous.lat + (latest.lat - previous.lat) * 0.72,
  };
}

export function fixStatus(fix, simulated, now = Date.now()) {
  if (simulated) return { copy: 'Sample GPS', tone: 'live' };
  if (now - fix.at >= staleMs) return { copy: 'Last known location', tone: 'stale' };
  const accuracy = Math.round(fix.accuracy);
  if (fix.accuracy > 20) return { copy: `Weak GPS · ±${accuracy} m`, tone: 'weak' };
  return { copy: `Live GPS · ±${accuracy} m`, tone: 'live' };
}

function circle(fix, radius, kind) {
  const coordinates = Array.from({ length: 33 }, (_, index) => {
    const angle = 2 * Math.PI * (index % 32) / 32;
    const latitude = Math.min(85, Math.max(-85, fix.lat));
    const lng = fix.lng + Math.cos(angle) * radius / (metersPerDegree * Math.cos(latitude * Math.PI / 180));
    return [lng, latitude + Math.sin(angle) * radius / metersPerDegree];
  });
  return { type: 'Feature', properties: { kind }, geometry: { type: 'Polygon', coordinates: [coordinates] } };
}

export function ownGeometry(fix, tone) {
  const radius = Math.max(0.5, fix.accuracy) + (tone === 'stale' ? 8 : 0);
  return { type: 'FeatureCollection', features: [circle(fix, radius, 'accuracy'), circle(fix, 0.85, 'pillar')] };
}

export function installOwnLayers(map) {
  map.addSource('self', { type: 'geojson', data: empty });
  map.addLayer({ id: 'accuracy', type: 'fill', source: 'self', filter: ['==', ['get', 'kind'], 'accuracy'], paint: { 'fill-color': blue, 'fill-opacity': 0.15 } });
  map.addLayer({ id: 'accuracy-outline', type: 'line', source: 'self', filter: ['==', ['get', 'kind'], 'accuracy'], paint: { 'line-color': blue, 'line-width': 1, 'line-opacity': 0.5 } });
  map.addLayer({ id: 'own-pillar', type: 'fill-extrusion', source: 'self', filter: ['==', ['get', 'kind'], 'pillar'], paint: { 'fill-extrusion-color': blue, 'fill-extrusion-height': 3 } });
}

export function drawOwnPosition(map, marker, fix, tone) {
  const source = map.getSource('self');
  if (!fix) {
    source?.setData(empty);
    marker?.remove();
    return;
  }
  source?.setData(ownGeometry(fix, tone));
  if (source) {
    const color = tone === 'live' ? blue : gray;
    map.setPaintProperty('accuracy', 'fill-color', color);
    map.setPaintProperty('accuracy-outline', 'line-color', color);
    map.setPaintProperty('own-pillar', 'fill-extrusion-color', color);
  }
  marker?.setLngLat([fix.lng, fix.lat]);
  if (marker) marker.getElement().dataset.tone = tone;
}
