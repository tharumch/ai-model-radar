export type Region = 'US' | 'Europe' | 'China / East Asia';
export type LicenseType = 'proprietary' | 'open-weights';
export type VerificationStatus = 'independent' | 'vendor-only' | 'pending';

export type CostLens = 'blended' | 'reasoning' | 'agentic' | 'writing';
export type HostingMode = 'direct' | 'westernHosted';
export type IntelligenceMetric =
  | 'aaIndex'
  | 'frontierCode'
  | 'hleDiamond'
  | 'liveBench'
  | 'arenaText'
  | 'arenaWebDev';

export interface PriceTier {
  input: number;
  output: number;
  cachedInput: number | null;
  providerLabel: string;
  notes: string;
}

export interface ModelSource {
  label: string;
  url: string;
}

export interface ModelEntry {
  id: string;
  name: string;
  variant: string;
  provider: string;
  country: string;
  region: Region;
  license: LicenseType;
  releaseDate: string;
  contextWindow: number;
  speedTokPerSec: number | null;
  verificationStatus: VerificationStatus;
  lastVerified: string;
  pricing: {
    direct: PriceTier;
    westernHosted: PriceTier | null;
  };
  benchmarks: {
    aaIndex: number | null;
    frontierCode: number | null;
    hleDiamond: number | null;
    liveBench: number | null;
    arenaText: number | null;
    arenaWebDev: number | null;
  };
  reasoning: {
    costPerTaskUsd: number | null;
    outputTokensPerTaskK: number | null;
    reasoningSharePct: number | null;
    timePerTaskMin: number | null;
    notes: string;
  };
  caveats: string[];
  sources: ModelSource[];
}

export interface ModelsDocument {
  schemaVersion: string;
  lastUpdated: string;
  methodologyNote: string;
  models: ModelEntry[];
}

export interface ChangelogEntry {
  date: string;
  category: 'new_model' | 'price_change' | 'benchmark_shift' | 'caveat';
  title: string;
  summary: string;
  models: string[];
  sourceUrl: string;
}

export interface ChangelogDocument {
  schemaVersion: string;
  entries: ChangelogEntry[];
}
