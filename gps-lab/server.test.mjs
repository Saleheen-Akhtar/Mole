import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createLabServer } from './server.mjs';

async function harness(t) {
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

  const hunter = await call('create', null, { consent: true, mode: 'simulation' }, 201);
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
  assert.equal((await call('state', runner)).tag, false);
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
