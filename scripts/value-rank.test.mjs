import assert from 'node:assert/strict';
import test from 'node:test';
import { valueRanks } from '../src/utils/valueRank.ts';

const point = (id, score, cost) => ({ model: { id }, score, cost });

test('both the lowest cost and the highest score contribute to value', () => {
  const models = [point('high', 70, 100), point('balanced', 60, 10), point('low', 50, 1)];
  const ranks = valueRanks(models);
  assert.deepEqual([...ranks], [['balanced', 1], ['high', 2], ['low', 2]]);
  assert.deepEqual(valueRanks(models.map(m => ({ ...m, cost: m.cost * 100, score: m.score + 1000 }))), ranks);
});

test('price differences use the logarithmic scale of Frontier', () => {
  // A tenfold difference counts the same at both ends of the price scale.
  const ranks = valueRanks([point('a', 100, 1000), point('b', 75, 100), point('c', 50, 10), point('d', 25, 1)]);
  assert.equal(ranks.get('b'), ranks.get('c'));
  assert.equal(ranks.get('a'), 3);
});

test('constant axes, ties, single and missing measurements', () => {
  assert.deepEqual([...valueRanks([point('a', 4, 1), point('b', 4, 2)])], [['a', 1], ['b', 2]]);
  assert.deepEqual([...valueRanks([point('a', 4, 1), point('b', 5, 1)])], [['b', 1], ['a', 2]]);
  assert.deepEqual([...valueRanks([point('a', 4, 1), point('b', 4, 1)])], [['a', 1], ['b', 1]]);
  assert.deepEqual([...valueRanks([point('a', 0, 1), point('b', null, 2), point('c', 2, null)])], [['a', 1]]);
  assert.equal(valueRanks([]).size, 0);
});

test('ties share a place and the next rank counts all models ahead of it', () => {
  const ranks = valueRanks([point('a', 80, 2), point('b', 80, 2), point('c', 75, 3)]);
  assert.deepEqual([...ranks], [['a', 1], ['b', 1], ['c', 3]]);
});

test('small performance differences still determine rank', () => {
  const ranks = valueRanks([point('a', 100, 1), point('b', 99.99, 1), point('c', 0, 1)]);
  assert.deepEqual([...ranks.values()], [1, 2, 3]);
});
