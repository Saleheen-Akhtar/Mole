const source = 'survey';
const kind = ['get', 'kind'];
const road = ['==', kind, 'road'];
const bridge = ['==', ['coalesce', ['get', 'bridge'], false], true];
const major = ['==', ['coalesce', ['get', 'class'], ''], 'major'];

export function surveyTerrain(sunlight) {
  return {
    id: 'survey-terrain', type: 'fill', source,
    filter: ['in', kind, ['literal', ['park', 'water']]],
    paint: {
      'fill-color': ['case', ['==', kind, 'water'], '#9ac9dc', sunlight ? '#b3cf9a' : '#c6ddaf'],
      'fill-outline-color': '#9aaf9b',
    },
  };
}

function roadLine(id, filter, color, scale) {
  const width = ['case', major, 9 * scale, 6 * scale];
  return {
    id, type: 'line', source, filter, layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': color,
      'line-width': ['interpolate', ['exponential', 1.4], ['zoom'], 14, ['*', width, .22], 18, width, 20, ['*', width, 2]],
    },
  };
}

export function surveyStreets(sunlight) {
  const ground = ['all', road, ['!', bridge]];
  const deck = ['all', road, bridge];
  const color = ['case', major, '#fae9aa', '#fffffb'];
  const edge = sunlight ? '#7a8479' : '#acb5a9';
  return [{
    id: 'paths', type: 'line', source, filter: ['==', kind, 'path'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#62806e', 'line-width': 1.2, 'line-dasharray': [2, 2] },
  },
  roadLine('road-outline', ground, edge, 1.28), roadLine('road', ground, color, 1),
  roadLine('bridge-outline', deck, edge, 1.4), roadLine('bridge', deck, color, 1.02)];
}

export function surveyPlaces() {
  return {
    id: 'survey-pins', type: 'circle', source, minzoom: 15.5,
    filter: ['in', kind, ['literal', ['shop', 'landmark']]],
    paint: {
      'circle-color': ['case', ['==', kind, 'landmark'], '#227557', '#97634c'],
      'circle-radius': 3.5, 'circle-stroke-width': 1.4, 'circle-stroke-color': '#fcfbf6',
    },
  };
}
