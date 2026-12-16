import type { PlottedPoint } from './metrics';

// Work in data coordinates so the viewport size and grid padding never affect ranks.
export function valueRanks(points: Pick<PlottedPoint, 'model' | 'score' | 'cost'>[]): Map<string, number> {
  const values = points
    .filter(p => Number.isFinite(p.score) && Number.isFinite(p.cost) && p.cost > 0)
    .map(p => ({ id: p.model.id, score: p.score, price: Math.log(p.cost) }));
  const ranks = new Map<string, number>();
  if (!values.length) return ranks;

  const scores = values.map(p => p.score);
  const prices = values.map(p => p.price);
  const highest = Math.max(...scores);
  const cheapest = Math.min(...prices);
  const scoreRange = highest - Math.min(...scores);
  const priceRange = Math.max(...prices) - cheapest;

  const ordered = values.map(({ id, score, price }) => ({
    id,
    distance: Math.hypot(
      scoreRange ? (highest - score) / scoreRange : 0,
      priceRange ? (price - cheapest) / priceRange : 0,
    ),
  })).sort((a, b) => a.distance - b.distance);

  let rank = 1;
  ordered.forEach(({ id, distance }, index) => {
    // Ignore floating-point noise in mathematically equal distances.
    if (distance - ordered[rank - 1].distance > 1e-12) rank = index + 1;
    ranks.set(id, rank);
  });
  return ranks;
}
