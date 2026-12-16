import assert from 'node:assert/strict';
import test from 'node:test';
import { COST_LENSES, INTELLIGENCE_METRICS, getLensCost } from '../src/utils/metrics.ts';
import { defaultOrder, rankModels } from '../src/utils/modelRanking.ts';
import { valueRanks } from '../src/utils/valueRank.ts';

function model(id, score, cost) {
  const tier = { input: cost, output: 2 * cost, cachedInput: 0.5 * cost };
  return {
    id,
    benchmarks: Object.fromEntries(Object.keys(INTELLIGENCE_METRICS).map(key => [key, score])),
    reasoning: { costPerTaskUsd: cost, outputTokensPerTaskK: 113 },
    pricing: { direct: tier, westernHosted: null },
  };
}
const models = [model('a', 80, 20), model('b', 75, 5), model('c', 40, 1)];
const ranks = valueRanks(models.map(m => ({ model: m, score: m.benchmarks.aaIndex, cost: m.reasoning.costPerTaskUsd })));
const ids = rows => rows.map(r => r.model.id);

test('Tharum rank, every benchmark and every cost support ordering and limits', () => {
  const best = rankModels(models, 'direct', ranks, defaultOrder('tharum'), []);
  assert.equal(defaultOrder('tharum').ascending, true);
  assert.equal(best[0].model.id, 'b');
  assert.deepEqual(best.map(r => r.tharum), [1, 2, 2]);
  for (const key of ['tharum', ...Object.keys(INTELLIGENCE_METRICS), ...Object.keys(COST_LENSES)]) {
    const order = defaultOrder(key);
    const rows = rankModels(models, 'direct', ranks, order, []);
    const reversed = rankModels(models, 'direct', ranks, { key, ascending: !order.ascending }, []);
    // The benchmark leader and the price leader tie on distance at opposite corners.
    if (key === 'tharum') assert.deepEqual(reversed.map(r => r.tharum), [2, 2, 1]);
    else assert.deepEqual(reversed.map(r => r.rank), [3, 2, 1]);
    assert.equal(reversed.at(-1).model.id, rows[0].model.id);
    if (key in INTELLIGENCE_METRICS) assert.deepEqual(ids(rows), ['a', 'b', 'c']);
    if (key in COST_LENSES) assert.deepEqual(ids(rows), ['c', 'b', 'a']);
    const value = String(rows[0][key]);
    assert.deepEqual(ids(rankModels(models, 'direct', ranks, order, [{ key, min: value, max: value }])), ids(rows.slice(0, 1)));
  }
});

test('rank limits include both endpoints and retain ties, regardless of the active lens', () => {
  const limit = (min, max) => [{ key: 'tharum', min, max }];
  assert.deepEqual(ids(rankModels(models, 'direct', ranks, defaultOrder('tharum'), limit('', '1'))), ['b']);
  const tied = rankModels(models, 'direct', ranks, defaultOrder('reasoning'), limit('2', '2'));
  assert.deepEqual(ids(tied), ['c', 'a']);
  assert.deepEqual(tied.map(r => r.tharum), [2, 2]);
  assert.deepEqual(tied.map(r => r.rank), [1, 2]);
  const subset = rankModels([models[2]], 'direct', ranks, defaultOrder('tharum'), limit('2', ''));
  assert.equal(subset[0].tharum, 2);
});

test('intersecting filters update the benchmark rank and keep the original Tharum rank', () => {
  const limits = [
    { key: 'frontierCode', min: '75', max: '' },
    { key: 'writing', min: '', max: String(getLensCost(models[1], 'writing', 'direct').value) },
    { key: 'tharum', min: '1', max: '2' },
  ];
  const filtered = rankModels(models, 'direct', ranks, defaultOrder('aaIndex'), limits);
  assert.deepEqual(ids(filtered), ['b']);
  assert.equal(filtered[0].rank, 1);
  assert.equal(filtered[0].tharum, ranks.get('b'));
  assert.equal(rankModels(models, 'westernHosted', new Map(), defaultOrder('aaIndex'), limits).length, 0);
});

test('a missing price does not disqualify a benchmark, and ties share a rank', () => {
  const tied = [...models, model('d', 80, 2), model('e', null, 3)];
  const rows = rankModels(tied, 'westernHosted', new Map(), defaultOrder('aaIndex'), []);
  assert.deepEqual(rows.map(r => r.rank), [1, 1, 3, 4, undefined]);
  assert.ok(rows.every(r => r.reasoning === null && r.tharum === null));
  const priced = rankModels(tied, 'direct', ranks, defaultOrder('reasoning'), []);
  assert.equal(priced.find(r => r.model.id === 'e').rank, 3);
  const measured = rankModels(tied, 'direct', ranks, defaultOrder('reasoning'), [{ key: 'aaIndex', min: '', max: '' }]);
  assert.equal(measured.length, 4);
});

test('models without a Tharum rank stay last in either direction and fail rank filters', () => {
  const entries = [model('missing', null, 3), ...models];
  for (const ascending of [true, false]) {
    const order = { key: 'tharum', ascending };
    const rows = rankModels(entries, 'direct', ranks, order, []);
    assert.equal(rows.at(-1).model.id, 'missing');
    assert.equal(rows.at(-1).tharum, null);
    const matches = rankModels(entries, 'direct', ranks, order, [{ key: 'tharum', min: '', max: '' }]);
    assert.deepEqual(ids(matches), ids(rows.slice(0, -1)));
  }
});
