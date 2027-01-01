import test from 'node:test';
import assert from 'node:assert/strict';
import { Problem, problemWith } from '../src/core/problems.js';
import { ask, refusedKeys } from '../src/services/ask.js';
import { findPlaces } from '../src/services/search.service.js';

const answerWith = (status, body = {}) => { globalThis.fetch = async () => new Response(JSON.stringify(body), { status }); };

test('says what is wrong and what to do, for every service and answer', () => {
  for (const service of ['ola', 'tomtom', 'photon', 'valhalla']) {
    for (const status of [undefined, 401, 403, 429, 500]) {
      const problem = problemWith(service, status);
      assert.ok(problem instanceof Problem);
      assert.doesNotMatch(`${problem.message} ${problem.advice}`, /undefined|null|\d{3}/);
    }
  }
  assert.equal(problemWith('ola', 401).message, 'Ola Maps did not accept your key');
  assert.equal(problemWith('tomtom', 403).key, 'tomtom');
  assert.equal(problemWith('valhalla', 403).key, null); // it has no key
});

test('remembers a refused key until the service accepts it again', async () => {
  answerWith(401);
  assert.equal((await ask('tomtom', 'https://example.com', { timeout: 1000 })).ok, false);
  assert.ok(refusedKeys.has('tomtom'));
  answerWith(200);
  await ask('tomtom', 'https://example.com', { timeout: 1000 });
  assert.ok(!refusedKeys.has('tomtom'));
});

test('no internet is a problem, and is not the same as finding nothing', async () => {
  answerWith(200, { features: [] });
  const nothing = await findPlaces('Zzyzx', [78.4, 17.4], AbortSignal.timeout(9000));
  assert.deepEqual([nothing.exact, nothing.problem], [[], null]);
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  const failed = await findPlaces('Zzyzx', [78.4, 17.4], AbortSignal.timeout(9000));
  assert.equal(failed.problem.message, 'The address search is not answering');
});
