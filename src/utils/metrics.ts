import type {
  CostLens,
  HostingMode,
  IntelligenceMetric,
  ModelEntry,
  PriceTier,
  Region,
  VerificationStatus,
} from '../types';

export interface LensMeta {
  id: CostLens;
  label: string;
  shortLabel: string;
  unit: string;
  axisLabel: string;
  plainSummary: string;
  formulaText: string;
  exampleText: string;
}

export const COST_LENSES: Record<CostLens, LensMeta> = {
  blended: {
    id: 'blended',
    label: 'Standard Blended (3:1)',
    shortLabel: 'Blended 3:1',
    unit: '/ 1M tokens',
    axisLabel: 'Blended Sticker Cost ($ / 1M tokens, log scale)',
    plainSummary:
      'Fair sticker-price baseline assuming 3 parts input (reading context) to 1 part output (writing an answer), with no caching discount.',
    formulaText: '(3 × Input Price + 1 × Output Price) ÷ 4',
    exampleText:
      'If a model costs $2/1M input and $10/1M output: (3×$2 + $10) ÷ 4 = $4.00 per 1M blended tokens.',
  },
  reasoning: {
    id: 'reasoning',
    label: 'Reasoning-Adjusted (Real Task Cost)',
    shortLabel: 'Real Task Cost',
    unit: '/ hard task',
    axisLabel: 'Measured Real Cost per Hard Benchmark Task (USD, log scale)',
    plainSummary:
      'What it actually costs in real dollars to finish a hard standardized task — including every hidden "thinking" token the model burns before answering.',
    formulaText: 'Measured USD per Artificial Analysis Intelligence Index v5.0.2 task',
    exampleText:
      'Claude Fable 5.2 and GPT-6.3 Astra share the exact same $8/$40 sticker price, yet Fable costs $26.54/task vs. Astra\'s $6.13/task because Fable writes ~6× more thinking/output tokens.',
  },
  agentic: {
    id: 'agentic',
    label: 'Agentic Coding (Cached + Thinking)',
    shortLabel: 'Agentic Coding',
    unit: '/ 20-turn session',
    axisLabel: 'Estimated 20-Turn Coding Session Cost (USD, log scale)',
    plainSummary:
      'Models a real coding-agent loop (like Cursor/Claude Code): re-reading a codebase with 80% prompt cache hits, plus output scaled by each model\'s real hidden-thinking verbosity.',
    formulaText:
      '120k cached input + 30k fresh input + (15k × measured verbosity factor) output tokens',
    exampleText:
      'Because caching discounts repeated input by 75–98%, models with cheap cache reads and concise thinking (like GPT-6.2 Sol or Muse Ember 1.1) beat models with high cache fees or runaway thinking.',
  },
  writing: {
    id: 'writing',
    label: 'Heavy Writing / Chat (1:1)',
    shortLabel: 'Heavy Writing 1:1',
    unit: '/ 1M tokens',
    axisLabel: 'Heavy Writing Cost ($ / 1M tokens, 1:1 ratio, log scale)',
    plainSummary:
      'Best for long-form drafting, brainstorming, and back-and-forth conversations where the AI writes roughly as much text back as you send in.',
    formulaText: '(1 × Input Price + 1 × Output Price) ÷ 2',
    exampleText:
      'Output tokens cost 3×–5× more than input, so long-reply workflows punish models with high output sticker prices much harder than input-heavy tasks.',
  },
};

export interface MetricMeta {
  id: IntelligenceMetric;
  label: string;
  shortLabel: string;
  unit: string;
  description: string;
  isPreference?: boolean;
}

export const INTELLIGENCE_METRICS: Record<IntelligenceMetric, MetricMeta> = {
  aaIndex: {
    id: 'aaIndex',
    label: 'AA Intelligence Index v5.0.2',
    shortLabel: 'AA Index (Overall)',
    unit: 'pts',
    description:
      'Independent 9-suite composite covering coding, science, knowledge work, and reasoning (run by Artificial Analysis).',
  },
  frontierCode: {
    id: 'frontierCode',
    label: 'FrontierCode 2.0 (Coding)',
    shortLabel: 'Coding (FrontierCode)',
    unit: '%',
    description:
      'Hard independent agentic software-engineering evaluation (percentage of tasks solved).',
  },
  hleDiamond: {
    id: 'hleDiamond',
    label: 'HLE-Diamond (Hard Reasoning)',
    shortLabel: 'Reasoning (HLE)',
    unit: '%',
    description:
      'Humanity\'s Last Exam Diamond subset — expert-level science, math, and multi-step reasoning.',
  },
  liveBench: {
    id: 'liveBench',
    label: 'LiveBench 2.0 (Contamination-Free)',
    shortLabel: 'LiveBench 2.0',
    unit: 'pts',
    description:
      'Regularly refreshed objective benchmark built to prevent training-data contamination.',
  },
  arenaText: {
    id: 'arenaText',
    label: 'LMArena Text (Human Preference)',
    shortLabel: 'Arena Elo (Preference)',
    unit: 'Elo',
    description:
      'Blind human A/B vote rating. Useful for writing style & feel, but reflects preference (often favoring verbosity) rather than pure correctness.',
    isPreference: true,
  },
};

export const REGION_STYLE: Record<
  Region,
  { color: string; darkColor: string; bgClass: string; badgeClass: string; shape: 'circle' | 'diamond' | 'triangle' }
> = {
  US: {
    color: '#1D4ED8',
    darkColor: '#60A5FA',
    bgClass: 'bg-blue-600',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800',
    shape: 'circle',
  },
  'China / East Asia': {
    color: '#DC2626',
    darkColor: '#F87171',
    bgClass: 'bg-red-600',
    badgeClass: 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-200 dark:border-red-800',
    shape: 'diamond',
  },
  Europe: {
    color: '#047857',
    darkColor: '#34D399',
    bgClass: 'bg-emerald-700',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800',
    shape: 'triangle',
  },
};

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
  let maxScoreSoFar = -Infinity;

  for (const pt of sorted) {
    if (pt.score > maxScoreSoFar) {
      frontierIds.add(pt.model.id);
      maxScoreSoFar = pt.score;
    }
  }

  return points.map((pt) => ({
    ...pt,
    onPareto: frontierIds.has(pt.model.id),
  }));
}

export function verificationPresentation(status: VerificationStatus): {
  label: string;
  title: string;
  badgeClass: string;
  iconClass: string;
} {
  if (status === 'pending') {
    return {
      label: 'Pending independent eval',
      title: 'List price checked. No independent benchmark yet.',
      badgeClass:
        'bg-amber-50 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200',
      iconClass: 'text-amber-700 dark:text-amber-300',
    };
  }
  if (status === 'vendor-only') {
    return {
      label: 'Vendor-only',
      title: 'Figures come from the vendor. No independent benchmark yet.',
      badgeClass:
        'bg-amber-50 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200',
      iconClass: 'text-amber-700 dark:text-amber-300',
    };
  }
  return {
    label: 'Independently verified',
    title: 'Independent benchmark scores are on file.',
    badgeClass:
      'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
    iconClass: 'text-emerald-700 dark:text-emerald-400',
  };
}

export function formatUsd(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  if (value === 0) return '$0.00';
  if (value < 0.01) return `$${value.toFixed(4)}`;
  if (value < 0.1) return `$${value.toFixed(3)}`;
  if (value < 10) return `$${value.toFixed(2)}`;
  return `$${value.toFixed(2)}`;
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
  if (metric === 'arenaText') return `${Math.round(value)} Elo`;
  if (metric === 'frontierCode' || metric === 'hleDiamond') return `${value.toFixed(1)}%`;
  return value.toFixed(1);
}
