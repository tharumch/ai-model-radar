import { useEffect } from 'react';
import {
  X,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  Globe,
  Cpu,
  Clock,
  Layers,
} from 'lucide-react';
import type { HostingMode, ModelEntry } from '../types';
import {
  COST_LENSES,
  REGION_STYLE,
  formatContext,
  formatUsd,
  getLensCost,
  getVerbosityMultiplier,
  verificationPresentation,
} from '../utils/metrics';

interface ModelDetailModalProps {
  model: ModelEntry | null;
  hostingMode: HostingMode;
  onClose: () => void;
}

export function ModelDetailModal({ model, hostingMode, onClose }: ModelDetailModalProps) {
  useEffect(() => {
    if (!model) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [model, onClose]);

  if (!model) return null;

  const regionStyle = REGION_STYLE[model.region];
  const verification = verificationPresentation(model.verificationStatus);
  const { multiplier, measured } = getVerbosityMultiplier(model);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="model-detail-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${regionStyle.badgeClass}`}
              >
                {model.country}
              </span>
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {model.license === 'open-weights' ? 'Open-Weights' : 'Proprietary'}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${verification.badgeClass}`}
                title={verification.title}
              >
                {model.verificationStatus === 'independent' ? (
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {verification.label} · {model.lastVerified}
              </span>
            </div>
            <h2
              id="model-detail-title"
              className="mt-2 text-2xl font-bold text-slate-900 dark:text-white"
            >
              {model.name}{' '}
              <span className="text-base font-normal text-slate-500 dark:text-slate-400">
                ({model.variant})
              </span>
            </h2>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
              {model.provider} · Released {model.releaseDate}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close model details"
            className="cursor-pointer rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Quick Specs */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              Context
            </div>
            <div className="font-mono-num mt-1 text-base font-semibold text-slate-900 dark:text-white">
              {formatContext(model.contextWindow)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              Output Speed
            </div>
            <div className="font-mono-num mt-1 text-base font-semibold text-slate-900 dark:text-white">
              {model.speedTokPerSec ? `${model.speedTokPerSec} tok/s` : '—'}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Avg Task Time
            </div>
            <div className="font-mono-num mt-1 text-base font-semibold text-slate-900 dark:text-white">
              {model.reasoning.timePerTaskMin ? `${model.reasoning.timePerTaskMin} min` : '—'}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              Verbosity Factor
            </div>
            <div className="font-mono-num mt-1 text-base font-semibold text-slate-900 dark:text-white">
              {measured ? `${multiplier.toFixed(2)}×` : '1.00× (est.)'}
            </div>
          </div>
        </div>

        {/* All 4 Cost Lenses */}
        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Cost Across All 4 Lenses ({hostingMode === 'direct' ? 'Official Direct API' : 'US/EU-Hosted'})
          </h3>
          <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {(['blended', 'reasoning', 'agentic', 'writing'] as const).map((lensKey) => {
              const res = getLensCost(model, lensKey, hostingMode);
              return (
                <div
                  key={lensKey}
                  className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800"
                >
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {COST_LENSES[lensKey].shortLabel}
                  </div>
                  <div className="font-mono-num mt-1 text-base font-bold text-blue-700 dark:text-blue-400">
                    {formatUsd(res.value)}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    {COST_LENSES[lensKey].unit}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Dual Pricing Comparison: Direct vs US/EU Hosted */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Official Direct API
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {model.pricing.direct.providerLabel}
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs">
              <div>
                <div className="text-[10px] text-slate-500">Input / 1M</div>
                <div className="font-mono-num font-semibold text-slate-900 dark:text-white">
                  {formatUsd(model.pricing.direct.input)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Output / 1M</div>
                <div className="font-mono-num font-semibold text-slate-900 dark:text-white">
                  {formatUsd(model.pricing.direct.output)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Cached / 1M</div>
                <div className="font-mono-num font-semibold text-slate-900 dark:text-white">
                  {formatUsd(model.pricing.direct.cachedInput)}
                </div>
              </div>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
              {model.pricing.direct.notes}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              US / EU-Hosted Endpoint
            </div>
            {model.pricing.westernHosted ? (
              <>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {model.pricing.westernHosted.providerLabel}
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div className="text-[10px] text-slate-500">Input / 1M</div>
                    <div className="font-mono-num font-semibold text-slate-900 dark:text-white">
                      {formatUsd(model.pricing.westernHosted.input)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Output / 1M</div>
                    <div className="font-mono-num font-semibold text-slate-900 dark:text-white">
                      {formatUsd(model.pricing.westernHosted.output)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Cached / 1M</div>
                    <div className="font-mono-num font-semibold text-slate-900 dark:text-white">
                      {formatUsd(model.pricing.westernHosted.cachedInput)}
                    </div>
                  </div>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {model.pricing.westernHosted.notes}
                </p>
              </>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                No major independent US/EU serverless host verified yet. Currently served only via the lab&apos;s own API.
              </p>
            )}
          </div>
        </div>

        {/* Independent Benchmarks */}
        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Independent Benchmark Scorecard
          </h3>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              { label: 'AA Intelligence Index', val: model.benchmarks.aaIndex?.toFixed(1) ?? '—' },
              {
                label: 'FrontierCode 2.0 (Coding)',
                val: model.benchmarks.frontierCode !== null ? `${model.benchmarks.frontierCode.toFixed(1)}%` : '—',
              },
              {
                label: 'HLE-Diamond (Reasoning)',
                val: model.benchmarks.hleDiamond !== null ? `${model.benchmarks.hleDiamond.toFixed(1)}%` : '—',
              },
              { label: 'LiveBench 2.0', val: model.benchmarks.liveBench?.toFixed(1) ?? '—' },
              {
                label: 'LMArena Text (Preference)',
                val: model.benchmarks.arenaText !== null ? `${model.benchmarks.arenaText} Elo` : '—',
              },
              {
                label: 'LMArena WebDev',
                val: model.benchmarks.arenaWebDev !== null ? `${model.benchmarks.arenaWebDev} Elo` : '—',
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.label}</div>
                <div className="font-mono-num mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                  {item.val}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Reasoning & Neutral Caveats */}
        <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/50">
          <div className="font-semibold text-slate-900 dark:text-white">
            Reasoning Efficiency &amp; Analysis
          </div>
          <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
            {model.reasoning.notes}
          </p>
          {model.caveats.length > 0 && (
            <ul className="mt-2.5 space-y-1.5 border-t border-slate-200 pt-2.5 dark:border-slate-700">
              {model.caveats.map((c, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Primary Sources */}
        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Verified Primary Sources
          </h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {model.sources.map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-blue-700 transition-colors hover:border-blue-300 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-400 dark:hover:border-blue-600 dark:hover:bg-slate-700"
              >
                {src.label}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
