import test from 'node:test';
import assert from 'node:assert/strict';
import { Tracker } from '../src/features/navigation/tracker.js';
import { Announcer, spokenDistance } from '../src/features/navigation/announcer.js';

// North 1 km, U-turn, then back south on a carriageway about 21 m to the east.
const uTurn = {
  coords: [[78.4, 17.4], [78.4, 17.409], [78.4002, 17.409], [78.4002, 17.4]],
  steps: [
    { text: 'Drive north.', km: 1.0, start: 0 },
    { text: 'Make a right U-turn.', km: 0.021, start: 1 },
    { text: 'Turn right.', km: 1.0, start: 2 },
    { text: 'Your destination is on the left.', km: 0, start: 3 },
  ],
};

test('says each turn once early and once at the turn, and joins close turns', () => {
  const tracker = new Tracker(uTurn);
  const announcer = new Announcer();
  const said = [];
  for (tracker.along = 0; tracker.along < 1500; tracker.along += 10) {
    const words = announcer.next(tracker, 10);
    if (words) said.push(words);
  }
  assert.deepEqual(said, ['In 200 metres, make a right U-turn.', 'Make a right U-turn, then turn right.']);
});

test('speaks distances naturally', () => {
  assert.equal(spokenDistance(212), '200 metres');
  assert.equal(spokenDistance(1000), '1 kilometre');
  assert.equal(spokenDistance(1480), '1.5 kilometres');
});
