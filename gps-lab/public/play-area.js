// leak-class: public (the room's shared boundary)
export const indiaBounds = [[67.3, 5.7], [98.6, 37.7]];
export const areaRadii = [100, 250, 500];
export const defaultAreaRadius = 250;
export const areaMargin = 100;
export const fixAccuracyForArea = 20;

const earthRadius = 6_371_000;
const radians = Math.PI / 180;
const metersPerDegree = earthRadius * radians;

export function distanceBetween(a, b) {
  const haversine = Math.sin((b.lat - a.lat) * radians / 2) ** 2
    + Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin((b.lng - a.lng) * radians / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

export function makePlayArea(fix, radius) {
  const round = degrees => Math.round(degrees * 1000) / 1000;
  return { lat: round(fix.lat), lng: round(fix.lng), radius };
}

export function isInArea(area, fix, extra = 0) {
  return Boolean(area && fix && distanceBetween(area, fix) <= area.radius + extra);
}

function offset(area, east, north) {
  const lat = Math.min(84.9, Math.max(-84.9, area.lat));
  return [
    area.lng + east / (metersPerDegree * Math.cos(lat * radians)),
    lat + north / metersPerDegree,
  ];
}

export function areaBounds(area, east = area.radius, north = area.radius) {
  return [offset(area, -east, -north), offset(area, east, north)];
}

export function areaGeometry(area) {
  return {
    type: 'FeatureCollection',
    features: area ? [{
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'Polygon',
        coordinates: [Array.from({ length: 65 }, (_, step) => {
          const angle = 2 * Math.PI * (step % 64) / 64;
          return offset(area, area.radius * Math.cos(angle), area.radius * Math.sin(angle));
        })],
      },
    }] : [],
  };
}
