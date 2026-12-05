import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createLabServer } from './server.mjs';

async function harness(t, roomSettings = {}) {
  let now = 1_800_000_000_000;
  const server = createLabServer({ clock: () => now });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));

  async function call(action, who, payload = {}, expected = 200) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(who?.token && { Authorization: `Bearer ${who.token}` }) },
      body: JSON.stringify({ code: who?.code, ...payload }),
    });
    const body = await response.json();
    assert.equal(response.status, expected, `${action}: ${JSON.stringify(body)}`);
    return body;
  }

  const hunter = await call('create', null, { consent: true, mode: 'simulation', ...roomSettings }, 201);
  const runner = await call('join', null, { code: hunter.code, consent: true }, 201);
  return {
    hunter, runner, call,
    elapsed: ms => { now += ms; },
    fix: (who, distance, accuracy = 3, ageMs = 0) => call('fix', who, {
      lat: 18 + distance / 111_194.927, lng: 73, accuracy, ageMs, mode: 'simulation',
    }),
    start: options => call('start', hunter, { trueDistance: 10, radius: 10, holdMs: 0, site: 'open', ...options }, 201),
  };
}

test('the server offers a close tag and shares a coordinate-free recap with the Hunter only', async t => {
  const { call, hunter, runner, fix, start, elapsed } = await harness(t);
  await call('state', { code: hunter.code }, {}, 403);
  await call('join', null, { code: hunter.code, consent: true }, 409);
  await call('start', runner, {}, 403);
  await fix(hunter, 0);
  await fix(runner, 5);
  const { id } = await start();
  const hunterView = await call('state', hunter);
  assert.deepEqual(Object.keys(hunterView.otherFix).sort(), ['accuracy', 'ageMs']);
  assert.equal(hunterView.tag, true);
  assert.equal(hunterView.tagRemainingMs, 5000);
  const runnerView = await call('state', runner);
  assert.equal(runnerView.tag, false);
  assert.equal(runnerView.tagRemainingMs, 0);
  await call('shown', hunter, { id, latencyMs: 1100 });
  assert.deepEqual(await call('tag', hunter, { id }), { attempt: 'hit' });
  assert.equal((await call('state', runner)).trial.tagged, true);
  assert.equal((await call('state', hunter)).tag, false);
  elapsed(15_000);
  const [result] = (await call('state', hunter)).results;
  assert.equal(result.displayed, true);
  assert.equal(result.shownMs, 1100);
  assert.equal(result.goodAtMark, true);
  assert.equal(result.attempt, 'hit');
  assert.deepEqual((await call('state', runner)).results, []);
});

test('the baseline blocks far, inaccurate and stale fixes and rechecks eligibility on tap', async t => {
  const { call, hunter, runner, fix, start, elapsed } = await harness(t);
  await fix(hunter, 0);
  await fix(runner, 20);
  const { id } = await start({ trueDistance: 20 });
  assert.equal((await call('state', hunter)).tag, false);
  elapsed(100);
  await fix(runner, 5, 11);
  assert.equal((await call('state', hunter)).tag, false);
  elapsed(100);
  await fix(runner, 5);
  assert.equal((await call('state', hunter)).tag, true);
  elapsed(100);
  await fix(runner, 20);
  assert.deepEqual(await call('tag', hunter, { id }), { attempt: 'miss' });
  elapsed(15_000);
  await start();
  assert.equal((await call('state', hunter)).tag, false);
  assert.equal((await call('state', hunter)).otherFix.accuracy, null);
});

test('hold requires sustained range and withdrawing a fix closes a pending tag', async t => {
  const { call, hunter, runner, fix, start, elapsed } = await harness(t);
  await fix(hunter, 0);
  await fix(runner, 5);
  const { id } = await start({ holdMs: 2000 });
  assert.equal((await call('state', hunter)).tag, false);
  elapsed(1900);
  await fix(runner, 20);
  elapsed(100);
  await fix(runner, 5);
  assert.equal((await call('state', hunter)).tag, false);
  elapsed(2000);
  assert.equal((await call('state', hunter)).tag, true);
  await call('stop', runner);
  assert.equal((await call('state', hunter)).otherFix.accuracy, null);
  assert.deepEqual(await call('tag', hunter, { id }), { attempt: 'miss' });
  await call('close', hunter);
  await call('state', runner, {}, 404);
});

test('the Hunter locks one shared play area and a close pair outside it cannot TAG', async t => {
  const { call, hunter, runner, fix, start, elapsed } = await harness(t, { areaRadius: 100 });
  await call('create', null, { consent: true, mode: 'simulation', areaRadius: 75 }, 400);
  await fix(runner, 140);
  await fix(hunter, 0, 30);
  assert.equal((await call('state', runner)).area, null);
  const trial = { trueDistance: 5, radius: 10, holdMs: 0, site: 'open' };
  await call('start', hunter, trial, 409);

  elapsed(50);
  await fix(hunter, 3);
  const expected = { lat: 18, lng: 73, radius: 100 };
  for (const player of [hunter, runner]) assert.deepEqual((await call('state', player)).area, expected);
  elapsed(50);
  await fix(hunter, 145);
  await start(trial);
  assert.equal((await call('state', hunter)).tag, false);

  elapsed(50);
  await fix(runner, 90);
  await fix(hunter, 94);
  const active = await call('state', hunter);
  assert.deepEqual(active.area, expected);
  assert.equal(active.tag, true);

  elapsed(50);
  await fix(runner, 102);
  const latest = await call('state', hunter);
  assert.equal(latest.tag, false);
  assert.deepEqual(await call('tag', hunter, { id: active.trial.id }), { attempt: 'miss' });
});

test('a host survey is validated and shared only with the paired room', async t => {
  const feature = {
    type: 'Feature',
    properties: { kind: 'landmark', name: '  Survey point  ', extra: 'discarded' },
    geometry: { type: 'Point', coordinates: [73, 18, 17] },
  };
  const survey = { type: 'FeatureCollection', features: [feature] };
  const { call, hunter, runner } = await harness(t, { survey });
  const expected = {
    type: 'FeatureCollection',
    features: [{
      ...feature, properties: { kind: 'landmark', name: 'Survey point' },
      geometry: { type: 'Point', coordinates: [73, 18] },
    }],
  };
  for (const player of [hunter, runner]) {
    assert.deepEqual(await call('site-map', player), expected);
    const state = await call('state', player);
    assert.equal(state.hasSurvey, true);
    assert.equal(state.survey, undefined);
  }
  await call('site-map', { code: hunter.code }, {}, 403);
  const invalid = { ...survey, features: [{ ...feature, geometry: { type: 'Point', coordinates: [181, 18] } }] };
  await call('create', null, { consent: true, mode: 'simulation', survey: invalid }, 400);
  await call('create', null, { consent: true, mode: 'simulation', survey: null }, 400);
  await call('close', hunter);
  await call('site-map', runner, {}, 404);
});
