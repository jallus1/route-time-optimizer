import test from 'node:test';
import assert from 'node:assert/strict';
import { bestMatch } from '../src/services/place-search.service.js';

test('uses an exact match, then the area, and never guesses from a similar name', () => {
  const [exact, area, similar] = [{ name: 'a' }, { name: 'b' }, { name: 'c' }];
  assert.equal(bestMatch({ exact: [exact], areas: [area], similar: [] }), exact);
  assert.equal(bestMatch({ exact: [], areas: [area], similar: [similar] }), area);
  assert.equal(bestMatch({ exact: [], areas: [], similar: [similar] }), null);
});
