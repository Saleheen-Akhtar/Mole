import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filteredFix, fixStatus, ownGeometry } from './public/map/own-position.js';

const previous = { lat: 12.98, lng: 77.6, accuracy: 5, at: 100_000 };

test('own fix is immediate, lightly filtered and snapped for large jumps', () => {
  const nearby = { ...previous, lat: previous.lat + 0.0001, at: 101_000 };
  assert.equal(filteredFix(undefined, previous, false), previous);
  const filtered = filteredFix(previous, nearby, false);
  assert.ok(filtered.lat > previous.lat && filtered.lat < nearby.lat);
  assert.equal(filtered.at, nearby.at);
  assert.equal(filteredFix(previous, nearby, true), nearby);
  const distant = { ...previous, lat: previous.lat + 0.01 };
  assert.equal(filteredFix(previous, distant, false), distant);
});

test('weak and stale fixes are distinct and stale uncertainty increases', () => {
  assert.equal(fixStatus(previous, false, 114_999).tone, 'live');
  assert.equal(fixStatus(previous, false, 115_000).tone, 'stale');
  assert.equal(fixStatus({ ...previous, accuracy: 21 }, false, 101_000).tone, 'weak');
  assert.equal(fixStatus(previous, true, 115_000).copy, 'Sample GPS');
  const live = ownGeometry(previous, 'live').features[0].geometry.coordinates[0];
  const stale = ownGeometry(previous, 'stale').features[0].geometry.coordinates[0];
  assert.ok(stale[0][0] > live[0][0]);
  assert.deepEqual(stale[0], stale.at(-1));
});
