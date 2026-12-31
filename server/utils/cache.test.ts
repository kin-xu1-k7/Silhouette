import test from 'node:test';
import assert from 'node:assert/strict';
import { TtlCache } from './cache.ts';

test('TtlCache stores, expires, and evicts oldest entries when capped', () => {
  const cache = new TtlCache<string>(1000, 2);
  cache.set('a', 'first', 100);
  cache.set('b', 'second', 200);
  assert.equal(cache.get('a', 500), 'first');

  cache.set('c', 'third', 300);
  assert.equal(cache.size, 2);
  assert.equal(cache.get('a', 400), null);
  assert.equal(cache.get('b', 400), 'second');
  assert.equal(cache.get('c', 400), 'third');

  assert.equal(cache.get('b', 1500), null);
  assert.equal(cache.get('c', 1500), null);
});
