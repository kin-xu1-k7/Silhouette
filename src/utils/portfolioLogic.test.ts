import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLeetCodeMiniGrid,
  computeStreaks,
  formatReadableDate,
  mod,
  parseCaption,
  pickPinIndex,
} from './portfolioLogic.ts';

test('mod handles negative integers cleanly', () => {
  assert.equal(mod(-1, 5), 4);
  assert.equal(mod(7, 5), 2);
});

test('pickPinIndex returns valid bounds for any grid coordinate', () => {
  for (let x = -5; x <= 5; x++) {
    for (let y = -5; y <= 5; y++) {
      const idx = pickPinIndex(x, y, 8);
      assert.ok(idx >= 0 && idx < 8);
    }
  }
  assert.equal(pickPinIndex(3, 4, 1), 0);
});

test('parseCaption separates hashtags cleanly and deduplicates', () => {
  const result = parseCaption('Evening light over Charminar #Photo #charminar #photo ..');
  assert.equal(result.headline, 'Evening light over Charminar');
  assert.deepEqual(result.tags, ['Photo', 'charminar']);
});

test('formatReadableDate formats valid ISO dates and preserves malformed input', () => {
  assert.equal(formatReadableDate('2026-04-09'), 'Apr 9, 2026');
  assert.equal(formatReadableDate('invalid'), 'invalid');
});

test('computeStreaks computes longest streak and total active days', () => {
  const stats = computeStreaks([
    { count: 1 },
    { count: 3 },
    { count: 0 },
    { count: 2 },
    { count: 4 },
    { count: 1 },
  ]);
  assert.deepEqual(stats, { longest: 3, activeDays: 5 });
});

test('buildLeetCodeMiniGrid safely handles malformed JSON and maps valid counts', () => {
  const empty = buildLeetCodeMiniGrid('{bad json', 4, new Date('2026-05-02T00:00:00Z'));
  assert.equal(empty.length, 4);
  assert.equal(empty[0].length, 7);

  const ts = Math.floor(Date.UTC(2026, 4, 2) / 1000);
  const grid = buildLeetCodeMiniGrid(
    JSON.stringify({ [String(ts)]: 5 }),
    2,
    new Date('2026-05-02T00:00:00Z')
  );
  const lastDay = grid[1][6];
  assert.equal(lastDay.date, '2026-05-02');
  assert.equal(lastDay.count, 5);
  assert.equal(lastDay.level, 4);
});
