import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { boardStyle } from './public/map/style.js';
import { cameraBounds } from './public/map/camera.js';
import { gridGeometry, gridStep } from './public/map/area-layer.js';
import { areaBounds, distanceBetween, indiaBounds } from './public/play-area.js';

const area = { lat: 25.617, lng: 85.145, radius: 250 };

test('the India overview fits mainland and island labels and uses its bundled geography', () => {
  const { sources, layers } = boardStyle(false);
  const land = layers.find(layer => layer.id === 'overview-land');
  assert.equal(sources[land.source].data, '/india-overview.geojson');
  assert.equal(layers.find(layer => layer.id === 'overview-names').source, land.source);
  const geo = JSON.parse(readFileSync(new URL('public/india-overview.geojson', import.meta.url)));
  const names = new Map(geo.features.filter(feature => feature.geometry.type === 'Point')
    .map(({ properties, geometry }) => [properties.name, geometry.coordinates]));
  const [[west, south], [east, north]] = indiaBounds;
  for (const name of ['India', 'Andaman & Nicobar', 'Lakshadweep', 'Patna']) {
    const [lng, lat] = names.get(name);
    assert.ok(lng >= west && lng <= east && lat >= south && lat <= north, name);
  }
});

test('a locked camera has room for the full play circle on both phone and desktop', () => {
  const [[west, south], [east, north]] = areaBounds(area);
  const [portrait, landscape] = [[390, 540], [930, 440]]
    .map(([clientWidth, clientHeight]) => cameraBounds(area, { clientWidth, clientHeight }));
  for (const [[left, bottom], [right, top]] of [portrait, landscape]) {
    assert.ok(left < west && right > east && bottom < south && top > north);
  }
  assert.ok(portrait[0][1] < landscape[0][1]);
  assert.ok(landscape[0][0] < portrait[0][0]);
});

test('both maps render from same-origin or in-memory data without external styles, tiles or fonts', () => {
  const bengaluru = { lat: 12.974, lng: 77.606, radius: 250 };
  for (const style of [boardStyle(false), boardStyle(false, area), boardStyle(true, bengaluru)]) {
    assert.equal(style.glyphs, undefined);
    assert.equal(style.sprite, undefined);
    for (const source of Object.values(style.sources)) {
      assert.equal(source.type, 'geojson');
      assert.equal(source.tiles, undefined);
      assert.equal(source.url, undefined);
      if (typeof source.data === 'string') assert.ok(/^\/(?!\/)/.test(source.data));
    }
  }
});

test('the Church Street room automatically loads real roads and footprints, with uploaded surveys taking priority', () => {
  const bengaluru = { lat: 12.974, lng: 77.606, radius: 250 };
  const { data } = boardStyle(false, bengaluru).sources.survey;
  assert.equal(data, '/sites/church-street.geojson');
  const features = JSON.parse(readFileSync(new URL(`public${data}`, import.meta.url))).features;
  assert.ok(features.some(feature => feature.properties.name === 'Church Street' && feature.geometry.type === 'LineString'));
  assert.ok(features.some(feature => feature.properties.kind === 'building' && feature.properties.illustrativeHeight === 7));
  assert.deepEqual(boardStyle(false, area).sources.survey.data.features, []);
  const upload = { type: 'FeatureCollection', features: features.slice(0, 1) };
  assert.equal(boardStyle(false, bengaluru, upload).sources.survey.data, upload);
});

test('the local board uses ground-distance grid lines in the selected play area', () => {
  const { features } = gridGeometry(area);
  const east = feature => feature.geometry.coordinates[0][0];
  const axes = features.filter(feature => feature.properties.axis);
  assert.equal(gridStep(area), 50);
  assert.equal(axes.length, 2);
  const axis = features.indexOf(axes[0]);
  const next = east(features[axis + 2]);
  assert.ok(Math.abs(distanceBetween(area, { lat: area.lat, lng: next }) - 50) < .1);
});

test('building shadows sit beneath road casings and follow the map as it rotates', () => {
  const { layers, light } = boardStyle(false, area);
  const shadows = layers.findIndex(layer => layer.id === 'building-shadows');
  const roads = layers.findIndex(layer => layer.id === 'road-outline');
  assert.ok(shadows >= 0 && shadows < roads);
  assert.equal(layers[shadows].paint['fill-translate-anchor'], 'map');
  assert.equal(light.anchor, 'map');
});

test('survey layers draw bridges over roads and raise buildings with a measured or illustrative height', () => {
  const { layers } = boardStyle(false, area);
  const surface = layers.findIndex(layer => layer.id === 'road');
  const bridge = layers.findIndex(layer => layer.id === 'bridge');
  const flat = layers.find(layer => layer.id === 'building-footprints');
  const raised = layers.find(layer => layer.id === 'buildings');
  assert.ok(surface >= 0 && bridge > surface);
  assert.equal(flat.maxzoom, raised.minzoom);
  assert.deepEqual(raised.filter.at(-1), ['any', ['has', 'height'], ['has', 'illustrativeHeight']]);
  assert.deepEqual(layers.find(layer => layer.id === 'flat-buildings').filter.at(-1), ['!', raised.filter.at(-1)]);
  assert.equal(raised.paint['fill-extrusion-opacity'], 1);
});

test('street names get placement priority over shops at close zooms', () => {
  const { layers } = boardStyle(false, area);
  const shops = layers.findIndex(layer => layer.id === 'survey-labels');
  const streets = layers.findIndex(layer => layer.id === 'survey-road-labels');
  assert.ok(shops >= 0 && streets > shops);
  assert.equal(layers[streets].layout['symbol-placement'], 'line');
});
