// All map geography is served by the lab or supplied by the room host.
import { surveyPlaces, surveyStreets, surveyTerrain } from './context-layers.js';
import { buildingLight, buildings, footprints, shadows } from './building-layers.js';
import { overviewLabels, surveyLabels } from './labels.js';

const empty = { type: 'FeatureCollection', features: [] };
const churchStreet = {
  bounds: [77.5955, 12.9655, 77.6165, 12.9850],
  data: '/sites/church-street.geojson',
};

export function bundledSite(area) {
  if (!area) return undefined;
  const [west, south, east, north] = churchStreet.bounds;
  return area.lng >= west && area.lng <= east && area.lat >= south && area.lat <= north ? churchStreet : undefined;
}

function indiaStyle() {
  return {
    version: 8,
    sources: { 'india-overview': { type: 'geojson', data: '/india-overview.geojson', maxzoom: 6 } },
    layers: [
      { id: 'overview-water', type: 'background', paint: { 'background-color': '#b8d7e4' } },
      {
        id: 'overview-land', type: 'fill', source: 'india-overview', filter: ['==', ['geometry-type'], 'Polygon'],
        paint: {
          'fill-color': ['case', ['==', ['get', 'code'], 'IND'], '#dce8d2', '#ecebe3'],
          'fill-outline-color': '#aab5a8',
        },
      },
      overviewLabels(),
    ],
  };
}

export function boardStyle(sunlight, area, survey) {
  if (!area) return indiaStyle();
  const ground = sunlight ? '#f4f4e7' : '#e9efe8';
  const sky = '#d4e8ec';
  return {
    version: 8,
    sources: { survey: { type: 'geojson', data: survey ?? bundledSite(area)?.data ?? empty, maxzoom: 17, tolerance: .25 } },
    sky: {
      'sky-color': sky, 'horizon-color': sky, 'fog-color': ground,
      'sky-horizon-blend': .55, 'horizon-fog-blend': .32, 'fog-ground-blend': .18,
    },
    light: buildingLight,
    layers: [
      { id: 'ground', type: 'background', paint: { 'background-color': ground } },
      surveyTerrain(sunlight),
      ...footprints(),
      shadows(),
      ...surveyStreets(sunlight),
      buildings(),
      surveyPlaces(),
      ...surveyLabels(),
    ],
  };
}
