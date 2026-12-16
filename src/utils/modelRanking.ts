import type { CostLens, HostingMode, IntelligenceMetric, ModelEntry } from '../types';
import { COST_LENSES, INTELLIGENCE_METRICS, getActivePriceTier, getLensCost } from './metrics.ts';

export type Measure = 'tharum' | IntelligenceMetric | CostLens;
export const extraColumns = {
  name: 'Model name', country: 'Region', input: 'Input price', output: 'Output price',
  cache: 'Cached price', speed: 'Speed', context: 'Context window', verified: 'Date checked',
};
export type SortKey = Measure | keyof typeof extraColumns;
export interface Order { key: SortKey; ascending: boolean }
export interface Limit { key: Measure; min: string; max: string }

export function isCost(key: SortKey): key is CostLens {
  return Object.hasOwn(COST_LENSES, key);
}

export function isBenchmark(key: SortKey): key is IntelligenceMetric {
  return Object.hasOwn(INTELLIGENCE_METRICS, key);
}

export function defaultOrder(key: SortKey): Order {
  return { key, ascending: isCost(key) || ['tharum', 'name', 'country', 'input', 'output', 'cache'].includes(key) };
}

function modelRow(model: ModelEntry, host: HostingMode, tharumRank?: number) {
  const tier = getActivePriceTier(model, host);
  const task = getLensCost(model, 'reasoning', host);
  return {
    model,
    name: model.name,
    country: model.country,
    tharum: tharumRank ?? null,
    ...model.benchmarks,
    reasoning: task.value,
    blended: getLensCost(model, 'blended', host).value,
    writing: getLensCost(model, 'writing', host).value,
    agentic: getLensCost(model, 'agentic', host).value,
    noHost: !tier,
    estimated: task.scaledForWesternHost,
    input: tier?.input ?? null,
    output: tier?.output ?? null,
    cache: tier?.cachedInput ?? null,
    speed: model.speedTokPerSec,
    context: model.contextWindow,
    verified: model.lastVerified,
  };
}

export function rankModels(models: ModelEntry[], host: HostingMode, ranks: Map<string, number>,
  order: Order, limits: Limit[]) {
  const rows = models.map(model => modelRow(model, host, ranks.get(model.id)))
    .filter(row => limits.every(({ key, min, max }) => {
      const value = row[key];
      if (value === null) return false;
      return (!min || value >= Number(min)) && (!max || value <= Number(max));
    }));

  rows.sort((a, b) => {
    const left = a[order.key];
    const right = b[order.key];
    if (left === right) return 0;
    if (left === null) return 1;
    if (right === null) return -1;
    const diff = typeof left === 'string' ? left.localeCompare(String(right)) : left - Number(right);
    return order.ascending ? diff : -diff;
  });

  // A Tharum rank stays the same when filtering, including when viewing a rank range.
  if (order.key === 'tharum') return rows.map(row => ({ ...row, rank: row.tharum ?? undefined }));

  // Rank within the matching set. Reversing a column keeps first place with the best value.
  const reversed = order.ascending !== defaultOrder(order.key).ascending;
  const measured = rows.filter(row => row[order.key] !== null);
  if (reversed) measured.reverse();
  const positions = new Map<string, number>();
  let rank = 1;
  measured.forEach((row, i) => {
    if (i && row[order.key] !== measured[i - 1][order.key]) rank = i + 1;
    positions.set(row.model.id, rank);
  });
  return rows.map(row => ({ ...row, rank: positions.get(row.model.id) }));
}
