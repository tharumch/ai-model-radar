import type {
  CostLens,
  HostingMode,
  IntelligenceMetric,
  ModelEntry,
  PriceTier,
  Region,
  VerificationStatus,
} from '../types';

export const COST_LENSES = {
  reasoning: {
    id: 'reasoning',
    label: 'Cost per task',
    shortLabel: 'Task cost',
    unit: '/ task',
    plainSummary: 'Average cost of one Artificial Analysis task, including hidden reasoning tokens.',
    formulaText: 'Direct API costs are measured. Other host prices scale with the ratio of blended token prices.',
  },
  blended: {
    id: 'blended',
    label: 'Blended cost per 1M tokens',
    shortLabel: 'Blended 3:1',
    unit: '/ 1M tokens',
    plainSummary: 'Three input tokens for every output token, without caching.',
    formulaText: '(3 × input price + output price) ÷ 4',
  },
  agentic: {
    id: 'agentic',
    label: 'Estimated cost per coding session',
    shortLabel: 'Coding estimate',
    unit: '/ session',
    plainSummary: 'Estimated cost for 20 turns with 80% of input tokens cached.',
    formulaText: '120k cached + 30k fresh input + 15k output × verbosity. Verbosity is output per task divided by 113k, limited to 0.45–2.5×. Missing data uses 1×.',
  },
  writing: {
    id: 'writing',
    label: 'Writing cost per 1M tokens',
    shortLabel: 'Writing 1:1',
    unit: '/ 1M tokens',
    plainSummary: 'Equal input and output for long answers and drafting.',
    formulaText: '(input price + output price) ÷ 2',
  },
} satisfies Record<CostLens, { id: CostLens; label: string; shortLabel: string; unit: string; plainSummary: string; formulaText: string }>;

interface MetricMeta {
  id: IntelligenceMetric;
  label: string;
  shortLabel: string;
  description: string;
}

export const INTELLIGENCE_METRICS: Record<IntelligenceMetric, MetricMeta> = {
  aaIndex: {
    id: 'aaIndex',
    label: 'AA Intelligence Index',
    shortLabel: 'AA Index',
    description: 'Artificial Analysis combines nine tests of coding, science, knowledge work and reasoning in its Intelligence Index v5.0.2.',
  },
  frontierCode: {
    id: 'frontierCode',
    label: 'FrontierCode 2.0',
    shortLabel: 'FrontierCode',
    description: 'Percentage of software engineering tasks solved by an agent.',
  },
  hleDiamond: {
    id: 'hleDiamond',
    label: 'HLE-Diamond',
    shortLabel: 'HLE-Diamond',
    description: 'Percentage of expert-level science, maths and reasoning questions answered correctly.',
  },
  liveBench: {
    id: 'liveBench',
    label: 'LiveBench 2.0',
    shortLabel: 'LiveBench',
    description: 'Score on a test that regularly refreshes its questions to limit training overlap.',
  },
  arenaText: {
    id: 'arenaText',
    label: 'LMArena Text (preference)',
    shortLabel: 'Text Elo',
    description: 'Blind votes between pairs of answers measure human preference. Voters can favour style over accuracy.',
  },
  arenaWebDev: {
    id: 'arenaWebDev',
    label: 'WebDev Arena',
    shortLabel: 'WebDev Elo',
    description: 'People compare web apps built for the same prompt and vote for their favourite without seeing the model names.',
  },
};

export const REGION_STYLE = {
  US: { color: 'var(--us)', shape: 'circle', label: 'United States' },
  'China / East Asia': { color: 'var(--asia)', shape: 'diamond', label: 'East Asia' },
  Europe: { color: 'var(--europe)', shape: 'triangle', label: 'Europe' },
} as const satisfies Record<Region, {color: string; shape: string; label: string}>;

export function getActivePriceTier(
  model: ModelEntry,
  hostingMode: HostingMode
): PriceTier | null {
  if (hostingMode === 'direct') return model.pricing.direct;
  return model.pricing.westernHosted;
}

export function getBlendedPrice(tier: PriceTier): number {
  return (3 * tier.input + tier.output) / 4;
}

/**
 * Median measured AA Index output tokens per task across our dataset (~113k).
 * Used to scale agentic coding output verbosity realistically without distorting unmeasured models.
 */
const MEDIAN_TOKENS_PER_TASK_K = 113;

export function getVerbosityMultiplier(model: ModelEntry): {
  multiplier: number;
  measured: boolean;
} {
  const tokensK = model.reasoning.outputTokensPerTaskK;
  if (tokensK === null || tokensK <= 0) {
    return { multiplier: 1.0, measured: false };
  }
  const raw = tokensK / MEDIAN_TOKENS_PER_TASK_K;
  const clamped = Math.max(0.45, Math.min(2.5, raw));
  return { multiplier: clamped, measured: true };
}

export function getLensCost(
  model: ModelEntry,
  lens: CostLens,
  hostingMode: HostingMode
): { value: number | null; scaledForWesternHost: boolean } {
  const tier = getActivePriceTier(model, hostingMode);
  if (!tier) return { value: null, scaledForWesternHost: false };

  if (lens === 'blended') {
    return { value: getBlendedPrice(tier), scaledForWesternHost: false };
  }

  if (lens === 'writing') {
    return { value: (tier.input + tier.output) / 2, scaledForWesternHost: false };
  }

  if (lens === 'reasoning') {
    const base = model.reasoning.costPerTaskUsd;
    if (base === null) return { value: null, scaledForWesternHost: false };
    if (hostingMode === 'westernHosted') {
      const directBlend = getBlendedPrice(model.pricing.direct);
      const westBlend = getBlendedPrice(tier);
      if (directBlend > 0 && Math.abs(westBlend - directBlend) > 0.0001) {
        return {
          value: base * (westBlend / directBlend),
          scaledForWesternHost: true,
        };
      }
    }
    return { value: base, scaledForWesternHost: false };
  }

  // Agentic coding session: 150k total input (80% cached = 120k, 20% fresh = 30k)
  // + 15k base output tokens scaled by the model's measured reasoning verbosity.
  const cachedRate = tier.cachedInput ?? tier.input;
  const { multiplier } = getVerbosityMultiplier(model);
  const inputCost = (0.12 * cachedRate) + (0.03 * tier.input);
  const outputCost = 0.015 * multiplier * tier.output;
  return { value: inputCost + outputCost, scaledForWesternHost: false };
}

export function getMetricValue(
  model: ModelEntry,
  metric: IntelligenceMetric
): number | null {
  return model.benchmarks[metric];
}

// Compare only the prices and scores currently plotted.
export function findCostlyLead(points: PlottedPoint[]) {
  const [leader, ...rest] = [...points].sort((a, b) => b.score - a.score || a.cost - b.cost);
  const peer = rest
    .filter(p => leader.score - p.score <= 2 && p.cost <= leader.cost / 2)
    .sort((a, b) => a.cost - b.cost)[0];
  if (!peer) return null;
  const savings = Math.round(100 * (1 - peer.cost / leader.cost));
  return { leader, peer, savings, gap: leader.score - peer.score };
}

export interface PlottedPoint {
  model: ModelEntry;
  cost: number;
  score: number;
  scaledForWesternHost: boolean;
  onPareto: boolean;
}

/**
 * Computes the upper-left Pareto frontier:
 * A point is on the Pareto frontier if no other point has BOTH strictly lower-or-equal cost
 * AND strictly higher intelligence (or strictly lower cost and higher-or-equal intelligence).
 */
export function computeParetoFrontier(points: Omit<PlottedPoint, 'onPareto'>[]): PlottedPoint[] {
  const sorted = [...points].sort((a, b) => {
    if (a.cost !== b.cost) return a.cost - b.cost;
    return b.score - a.score;
  });

  const frontierIds = new Set<string>();
  let best: (typeof sorted)[number] | undefined;

  for (const pt of sorted) {
    if (!best || pt.score > best.score) best = pt;
    if (pt.score === best.score && pt.cost === best.cost) frontierIds.add(pt.model.id);
  }

  return points.map((pt) => ({
    ...pt,
    onPareto: frontierIds.has(pt.model.id),
  }));
}

export function verificationPresentation(status: VerificationStatus) {
  if (status === 'pending') {
    return { label: 'Verification pending', title: 'List price checked. No independent benchmark yet.' };
  }
  if (status === 'vendor-only') {
    return { label: 'Vendor data only', title: 'Figures come from the vendor. No independent benchmark yet.' };
  }
  return { label: 'Independently verified', title: 'Independent benchmark scores are on file.' };
}

export function formatUsd(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  if (value === 0) return '$0.00';
  const abs = Math.abs(value);
  let decimals = abs < 0.01 ? 4 : abs < 0.1 ? 3 : 2;
  // Keep another digit when rounding would hide a published list price, such as $0.105 or $1.413.
  while (decimals < 6 && Math.abs(value - Number(value.toFixed(decimals))) > 1e-8) decimals += 1;
  return `$${value.toFixed(decimals)}`;
}

export function formatContext(tokens: number): string {
  if (tokens >= 1000000) {
    const m = tokens / 1000000;
    return Number.isInteger(m) ? `${m}M` : `${m.toFixed(2).replace(/0$/, '')}M`;
  }
  return `${Math.round(tokens / 1000)}K`;
}

export function formatScore(value: number | null, metric: IntelligenceMetric): string {
  if (value === null) return '—';
  if (metric === 'arenaText' || metric === 'arenaWebDev') return `${Math.round(value)} Elo`;
  if (metric === 'frontierCode' || metric === 'hleDiamond') return `${value.toFixed(1)}%`;
  return value.toFixed(1);
}
