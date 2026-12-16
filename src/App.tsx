import { useEffect, useMemo, useState } from 'react';
import {
  Radar,
  Sun,
  Moon,
  Search,
  ChevronDown,
  ChevronUp,
  Info,
  Globe,
  ShieldCheck,
  Award,
  Zap,
  Scale,
  Github,
} from 'lucide-react';
import type {
  ChangelogDocument,
  CostLens,
  HostingMode,
  IntelligenceMetric,
  LicenseType,
  ModelEntry,
  ModelsDocument,
  Region,
} from './types';
import {
  COST_LENSES,
  INTELLIGENCE_METRICS,
  computeParetoFrontier,
  formatUsd,
  getLensCost,
  getMetricValue,
} from './utils/metrics';
import { ScatterPlot } from './components/ScatterPlot';
import { ThinkingTaxChart } from './components/ThinkingTaxChart';
import { ChangelogSection } from './components/ChangelogSection';
import { ModelTable } from './components/ModelTable';
import { GlossarySection } from './components/GlossarySection';
import { ModelDetailModal } from './components/ModelDetailModal';

export default function App() {
  const [modelsDoc, setModelsDoc] = useState<ModelsDocument | null>(null);
  const [changelogDoc, setChangelogDoc] = useState<ChangelogDocument | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('ai-model-radar-theme') === 'dark';
  });

  // Primary Controls
  const [lens, setLens] = useState<CostLens>('reasoning');
  const [metric, setMetric] = useState<IntelligenceMetric>('aaIndex');
  const [hostingMode, setHostingMode] = useState<HostingMode>('direct');
  const [showPareto, setShowPareto] = useState<boolean>(true);
  const [showFormula, setShowFormula] = useState<boolean>(false);

  // Filters
  const [regionFilter, setRegionFilter] = useState<'ALL' | Region>('ALL');
  const [licenseFilter, setLicenseFilter] = useState<'ALL' | LicenseType>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Selected model modal
  const [selectedModel, setSelectedModel] = useState<ModelEntry | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('ai-model-radar-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('./data/models.json').then((r) => {
        if (!r.ok) throw new Error(`models.json HTTP ${r.status}`);
        return r.json() as Promise<ModelsDocument>;
      }),
      fetch('./data/changelog.json').then((r) => {
        if (!r.ok) throw new Error(`changelog.json HTTP ${r.status}`);
        return r.json() as Promise<ChangelogDocument>;
      }),
    ])
      .then(([mDoc, cDoc]) => {
        if (!active) return;
        setModelsDoc(mDoc);
        setChangelogDoc(cDoc);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load dataset');
      });

    return () => {
      active = false;
    };
  }, []);

  const allModels = modelsDoc?.models ?? [];

  const modelsById = useMemo(() => {
    const map = new Map<string, ModelEntry>();
    for (const m of allModels) map.set(m.id, m);
    return map;
  }, [allModels]);

  const filteredModels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allModels.filter((m) => {
      if (regionFilter !== 'ALL' && m.region !== regionFilter) return false;
      if (licenseFilter !== 'ALL' && m.license !== licenseFilter) return false;
      if (q) {
        const hay = `${m.name} ${m.provider} ${m.country} ${m.variant}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allModels, regionFilter, licenseFilter, searchQuery]);

  const { plottedPoints, missingWesternCount, missingMetricCount } = useMemo(() => {
    let missWest = 0;
    let missMetric = 0;
    const raw: Array<{
      model: ModelEntry;
      cost: number;
      score: number;
      scaledForWesternHost: boolean;
    }> = [];

    for (const m of filteredModels) {
      const score = getMetricValue(m, metric);
      if (score === null) {
        missMetric++;
        continue;
      }
      const costRes = getLensCost(m, lens, hostingMode);
      if (costRes.value === null || costRes.value <= 0) {
        if (hostingMode === 'westernHosted' && !m.pricing.westernHosted) {
          missWest++;
        }
        continue;
      }
      raw.push({
        model: m,
        cost: costRes.value,
        score,
        scaledForWesternHost: costRes.scaledForWesternHost,
      });
    }

    return {
      plottedPoints: computeParetoFrontier(raw),
      missingWesternCount: missWest,
      missingMetricCount: missMetric,
    };
  }, [filteredModels, lens, metric, hostingMode]);

  const paretoIds = useMemo(
    () => new Set(plottedPoints.filter((p) => p.onPareto).map((p) => p.model.id)),
    [plottedPoints]
  );

  // Summary KPIs
  const kpis = useMemo(() => {
    const sortedByAA = [...allModels].sort(
      (a, b) => (b.benchmarks.aaIndex ?? 0) - (a.benchmarks.aaIndex ?? 0)
    );
    const leader = sortedByAA[0] ?? null;
    const eastLeader =
      sortedByAA.find((m) => m.region === 'China / East Asia') ?? null;
    const bestValue =
      [...allModels]
        .filter((m) => (m.benchmarks.aaIndex ?? 0) >= 50 && m.reasoning.costPerTaskUsd !== null)
        .sort(
          (a, b) => (a.reasoning.costPerTaskUsd ?? 999) - (b.reasoning.costPerTaskUsd ?? 999)
        )[0] ?? null;

    const eastCount = allModels.filter((m) => m.region === 'China / East Asia').length;
    const westCount = allModels.length - eastCount;

    return { leader, eastLeader, bestValue, eastCount, westCount };
  }, [allModels]);

  const activeLensMeta = COST_LENSES[lens];
  const activeMetricMeta = INTELLIGENCE_METRICS[metric];

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-center shadow-sm dark:border-red-900 dark:bg-slate-900">
          <h1 className="text-lg font-bold text-red-700 dark:text-red-400">
            Could not load model dataset
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{loadError}</p>
        </div>
      </div>
    );
  }

  if (!modelsDoc || !changelogDoc) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Loading verified global AI model data...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white">
              <Radar className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  AI Model Radar
                </span>
                <span className="hidden rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 sm:inline-flex dark:bg-emerald-950/70 dark:text-emerald-300">
                  Verified {modelsDoc.lastUpdated}
                </span>
              </div>
              <p className="hidden text-xs text-slate-500 sm:block dark:text-slate-400">
                Neutral global overview · Western &amp; Chinese/East Asian labs · Intelligence vs. Real Cost
              </p>
            </div>
          </div>

          <nav aria-label="Primary sections" className="hidden items-center gap-5 text-xs font-medium text-slate-600 md:flex dark:text-slate-300">
            <a href="#frontier-chart" className="hover:text-blue-700 dark:hover:text-blue-400">
              Frontier Chart
            </a>
            <a href="#thinking-tax" className="hover:text-blue-700 dark:hover:text-blue-400">
              Thinking Tax
            </a>
            <a href="#changelog" className="hover:text-blue-700 dark:hover:text-blue-400">
              What Changed
            </a>
            <a href="#comparison-table" className="hover:text-blue-700 dark:hover:text-blue-400">
              Full Table
            </a>
            <a href="#glossary" className="hover:text-blue-700 dark:hover:text-blue-400">
              Glossary
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <a
              href="https://github.com/tharumch/ai-model-radar"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open GitHub repository"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Github className="h-4 w-4" />
            </a>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* KPI Strip */}
        <section aria-label="Key highlights" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Global Coverage</span>
              <Scale className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            </div>
            <div className="font-mono-num mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
              {allModels.length} models
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {kpis.westCount} US / Europe · {kpis.eastCount} China / East Asia
            </div>
          </div>

          {kpis.leader && (
            <button
              type="button"
              onClick={() => setSelectedModel(kpis.leader)}
              className="cursor-pointer rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-colors hover:border-blue-300 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>#1 Intelligence (AA v5.0.2)</span>
                <Award className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              </div>
              <div className="mt-1.5 truncate text-lg font-bold text-slate-900 dark:text-white">
                {kpis.leader.name}
              </div>
              <div className="font-mono-num mt-1 text-xs text-slate-600 dark:text-slate-300">
                Score {kpis.leader.benchmarks.aaIndex} · {formatUsd(kpis.leader.reasoning.costPerTaskUsd)}/task
              </div>
            </button>
          )}

          {kpis.bestValue && (
            <button
              type="button"
              onClick={() => setSelectedModel(kpis.bestValue)}
              className="cursor-pointer rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-colors hover:border-blue-300 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Best Frontier Value (AA ≥ 50)</span>
                <Zap className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              </div>
              <div className="mt-1.5 truncate text-lg font-bold text-slate-900 dark:text-white">
                {kpis.bestValue.name}
              </div>
              <div className="font-mono-num mt-1 text-xs text-slate-600 dark:text-slate-300">
                Score {kpis.bestValue.benchmarks.aaIndex} · {formatUsd(kpis.bestValue.reasoning.costPerTaskUsd)}/task
              </div>
            </button>
          )}

          {kpis.eastLeader && (
            <button
              type="button"
              onClick={() => setSelectedModel(kpis.eastLeader)}
              className="cursor-pointer rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-colors hover:border-blue-300 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>#1 China / East Asia</span>
                <Globe className="h-4 w-4 text-red-600 dark:text-red-400" aria-hidden="true" />
              </div>
              <div className="mt-1.5 truncate text-lg font-bold text-slate-900 dark:text-white">
                {kpis.eastLeader.name}
              </div>
              <div className="font-mono-num mt-1 text-xs text-slate-600 dark:text-slate-300">
                Score {kpis.eastLeader.benchmarks.aaIndex} · {formatUsd(kpis.eastLeader.reasoning.costPerTaskUsd)}/task
              </div>
            </button>
          )}
        </section>

        {/* Main Interactive Frontier Section */}
        <section id="frontier-chart" className="space-y-4">
          {/* Control Panel */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            {/* Row 1: 4 Cost Lenses */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  1. Choose Cost Lens (X-Axis)
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Cost lens">
                  {(['reasoning', 'blended', 'agentic', 'writing'] as CostLens[]).map((key) => {
                    const active = lens === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setLens(key)}
                        className={`cursor-pointer rounded-lg border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                          active
                            ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-500 dark:bg-blue-600'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {COST_LENSES[key].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Hosting Mode Toggle */}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  2. API Hosting Region
                </div>
                <div
                  className="mt-2 inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
                  role="radiogroup"
                  aria-label="API hosting region"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={hostingMode === 'direct'}
                    onClick={() => setHostingMode('direct')}
                    className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                      hostingMode === 'direct'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    Official Direct API
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={hostingMode === 'westernHosted'}
                    onClick={() => setHostingMode('westernHosted')}
                    className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                      hostingMode === 'westernHosted'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    US / EU-Hosted Only
                  </button>
                </div>
              </div>
            </div>

            {/* Plain-English Active Lens Explainer Banner */}
            <div className="mt-3.5 rounded-lg border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-xs dark:border-blue-900/50 dark:bg-blue-950/30">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                  <p className="leading-relaxed text-slate-700 dark:text-slate-200">
                    <strong className="text-slate-900 dark:text-white">{activeLensMeta.label}:</strong>{' '}
                    {activeLensMeta.plainSummary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFormula((v) => !v)}
                  aria-expanded={showFormula}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-semibold text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-blue-400"
                >
                  How is this calculated?
                  {showFormula ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              {showFormula && (
                <div className="mt-2.5 grid gap-2 border-t border-blue-200/70 pt-2.5 sm:grid-cols-2 dark:border-blue-900/70">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-blue-800 dark:text-blue-300">
                      Formula
                    </div>
                    <code className="font-mono-num mt-0.5 block text-xs text-slate-900 dark:text-slate-100">
                      {activeLensMeta.formulaText}
                    </code>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-blue-800 dark:text-blue-300">
                      Why it matters (Real example)
                    </div>
                    <p className="mt-0.5 leading-relaxed text-slate-700 dark:text-slate-300">
                      {activeLensMeta.exampleText}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Row 2: Y-Axis Benchmark + Filters */}
            <div className="mt-3.5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3.5 text-xs dark:border-slate-800">
              {/* Y-Axis selector */}
              <label className="flex items-center gap-2">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Y-Axis:</span>
                <select
                  value={metric}
                  onChange={(e) => setMetric(e.target.value as IntelligenceMetric)}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {(Object.keys(INTELLIGENCE_METRICS) as IntelligenceMetric[]).map((mKey) => (
                    <option key={mKey} value={mKey}>
                      {INTELLIGENCE_METRICS[mKey].label}
                    </option>
                  ))}
                </select>
              </label>

              {/* Region Filter */}
              <label className="flex items-center gap-2">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Region:</span>
                <select
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value as 'ALL' | Region)}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="ALL">All Regions</option>
                  <option value="US">United States</option>
                  <option value="China / East Asia">China / East Asia</option>
                  <option value="Europe">Europe</option>
                </select>
              </label>

              {/* License Filter */}
              <label className="flex items-center gap-2">
                <span className="font-semibold text-slate-600 dark:text-slate-300">License:</span>
                <select
                  value={licenseFilter}
                  onChange={(e) => setLicenseFilter(e.target.value as 'ALL' | LicenseType)}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="ALL">All Licenses</option>
                  <option value="open-weights">Open-Weights Only</option>
                  <option value="proprietary">Proprietary Only</option>
                </select>
              </label>

              {/* Pareto Checkbox */}
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={showPareto}
                  onChange={(e) => setShowPareto(e.target.checked)}
                  className="h-3.5 w-3.5 accent-amber-600"
                />
                Pareto Frontier
              </label>

              {/* Search */}
              <div className="relative ml-auto min-w-[190px] flex-1 sm:max-w-[240px]">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter model or lab..."
                  aria-label="Filter models by name or lab"
                  className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-2.5 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Contextual notices (Preference warning / US-hosted filter count) */}
            {(activeMetricMeta.isPreference ||
              missingWesternCount > 0 ||
              missingMetricCount > 0) && (
              <div className="mt-2.5 flex flex-wrap gap-2 text-[11px]">
                {activeMetricMeta.isPreference && (
                  <span className="rounded-md bg-amber-50 px-2.5 py-1 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    Note: LMArena Elo measures blind human preference (style/feel), not objective accuracy.
                  </span>
                )}
                {hostingMode === 'westernHosted' && missingWesternCount > 0 && (
                  <span className="rounded-md bg-slate-100 px-2.5 py-1 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {missingWesternCount} model{missingWesternCount > 1 ? 's' : ''} hidden on chart because no verified US/EU serverless host exists yet (visible in table below).
                  </span>
                )}
                {missingMetricCount > 0 && (
                  <span className="rounded-md bg-slate-100 px-2.5 py-1 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {missingMetricCount} model{missingMetricCount > 1 ? 's' : ''} not yet scored on {activeMetricMeta.shortLabel} — never guessed.
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Scatter Plot */}
          <ScatterPlot
            points={plottedPoints}
            lens={lens}
            metric={metric}
            hostingMode={hostingMode}
            showPareto={showPareto}
            darkMode={darkMode}
            selectedModelId={selectedModel?.id ?? null}
            onSelectModel={setSelectedModel}
          />
        </section>

        {/* Thinking Tax Visual */}
        <ThinkingTaxChart models={filteredModels} onSelectModel={setSelectedModel} />

        {/* What Changed Daily Feed */}
        <ChangelogSection
          entries={changelogDoc.entries}
          modelsById={modelsById}
          onSelectModel={setSelectedModel}
        />

        {/* Full Comparison Table */}
        <ModelTable
          models={filteredModels}
          lens={lens}
          hostingMode={hostingMode}
          paretoIds={paretoIds}
          onSelectModel={setSelectedModel}
        />

        {/* Collapsible Plain-English Glossary */}
        <GlossarySection />
      </main>

      {/* Footer */}
      <footer className="mt-10 border-t border-slate-200 bg-white py-6 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 px-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <p className="max-w-2xl leading-relaxed">{modelsDoc.methodologyNote}</p>
          </div>
          <div className="shrink-0">
            <a
              href="https://github.com/tharumch/ai-model-radar/blob/main/research/METHODOLOGY.md"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-blue-700 hover:underline dark:text-blue-400"
            >
              Read full research rules →
            </a>
          </div>
        </div>
      </footer>

      {/* Model Detail Modal */}
      <ModelDetailModal
        model={selectedModel}
        hostingMode={hostingMode}
        onClose={() => setSelectedModel(null)}
      />
    </div>
  );
}
