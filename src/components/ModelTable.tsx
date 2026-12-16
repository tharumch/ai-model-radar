import { useMemo, useState } from 'react';
import { AlertCircle, ArrowUpDown, ExternalLink, ShieldCheck, Table2 } from 'lucide-react';
import type { CostLens, HostingMode, ModelEntry } from '../types';
import {
  COST_LENSES,
  REGION_STYLE,
  formatContext,
  formatUsd,
  getActivePriceTier,
  getLensCost,
  verificationPresentation,
} from '../utils/metrics';

interface ModelTableProps {
  models: ModelEntry[];
  lens: CostLens;
  hostingMode: HostingMode;
  paretoIds: Set<string>;
  onSelectModel: (model: ModelEntry) => void;
}

type SortKey =
  | 'aaIndex'
  | 'activeCost'
  | 'input'
  | 'output'
  | 'frontierCode'
  | 'hleDiamond'
  | 'liveBench'
  | 'arenaText'
  | 'speedTokPerSec'
  | 'releaseDate';

export function ModelTable({
  models,
  lens,
  hostingMode,
  paretoIds,
  onSelectModel,
}: ModelTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('aaIndex');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const lensMeta = COST_LENSES[lens];

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      const lowerIsBetter = key === 'activeCost' || key === 'input' || key === 'output';
      setSortDir(lowerIsBetter ? 'asc' : 'desc');
    }
  };

  const sorted = useMemo(() => {
    const valFor = (m: ModelEntry, key: SortKey): number | string | null => {
      if (key === 'activeCost') return getLensCost(m, lens, hostingMode).value;
      if (key === 'input') return getActivePriceTier(m, hostingMode)?.input ?? null;
      if (key === 'output') return getActivePriceTier(m, hostingMode)?.output ?? null;
      if (key === 'speedTokPerSec') return m.speedTokPerSec;
      if (key === 'releaseDate') return m.releaseDate;
      return m.benchmarks[key];
    };

    return [...models].sort((a, b) => {
      const av = valFor(a, sortKey);
      const bv = valFor(b, sortKey);
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      if (typeof av === 'string' && typeof bv === 'string') {
        return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
      }
      const diff = Number(av) - Number(bv);
      return sortDir === 'asc' ? diff : -diff;
    });
  }, [models, sortKey, sortDir, lens, hostingMode]);

  const HeaderButton = ({
    label,
    colKey,
    align = 'right',
  }: {
    label: string;
    colKey: SortKey;
    align?: 'left' | 'right';
  }) => {
    const active = sortKey === colKey;
    return (
      <button
        type="button"
        onClick={() => handleSort(colKey)}
        className={`inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold uppercase tracking-wider transition-colors hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600 dark:hover:text-blue-400 ${
          align === 'right' ? 'justify-end' : 'justify-start'
        } ${active ? 'text-blue-700 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`}
      >
        <span>{label}</span>
        <ArrowUpDown className="h-3 w-3 shrink-0" aria-hidden="true" />
      </button>
    );
  };

  return (
    <section
      id="comparison-table"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
            <Table2 className="h-4 w-4" aria-hidden="true" />
            Source-Backed Dataset
          </div>
          <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
            Full comparison table ({sorted.length} models)
          </h2>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Click any column header to sort · Click a row for caveats &amp; sources
        </span>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800">
              <th className="py-2.5 pr-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Model &amp; Lab
              </th>
              <th className="px-2 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Region / License
              </th>
              <th className="px-2 py-2.5 text-right">
                <HeaderButton label="AA Index" colKey="aaIndex" />
              </th>
              <th className="px-2 py-2.5 text-right">
                <HeaderButton label={lensMeta.shortLabel} colKey="activeCost" />
              </th>
              <th className="px-2 py-2.5 text-right">
                <HeaderButton label="In / Out / Cache" colKey="input" />
              </th>
              <th className="px-2 py-2.5 text-right">
                <HeaderButton label="Coding" colKey="frontierCode" />
              </th>
              <th className="px-2 py-2.5 text-right">
                <HeaderButton label="HLE" colKey="hleDiamond" />
              </th>
              <th className="px-2 py-2.5 text-right">
                <HeaderButton label="LiveBench" colKey="liveBench" />
              </th>
              <th className="px-2 py-2.5 text-right">
                <HeaderButton label="Speed" colKey="speedTokPerSec" />
              </th>
              <th className="py-2.5 pl-2 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Verified
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {sorted.map((m) => {
              const tier = getActivePriceTier(m, hostingMode);
              const costRes = getLensCost(m, lens, hostingMode);
              const regionStyle = REGION_STYLE[m.region];
              const verification = verificationPresentation(m.verificationStatus);
              const isPareto = paretoIds.has(m.id);

              return (
                <tr
                  key={m.id}
                  onClick={() => onSelectModel(m)}
                  className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {m.name}
                      </span>
                      {isPareto && (
                        <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                          Pareto
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {m.provider} · {m.variant} · {formatContext(m.contextWindow)}
                    </div>
                  </td>

                  <td className="px-2 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium ${regionStyle.badgeClass}`}
                      >
                        {m.country}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {m.license === 'open-weights' ? 'Open' : 'Prop.'}
                      </span>
                    </div>
                  </td>

                  <td className="font-mono-num px-2 py-3 text-right font-semibold text-slate-900 dark:text-white">
                    {m.benchmarks.aaIndex !== null ? m.benchmarks.aaIndex.toFixed(1) : '—'}
                  </td>

                  <td className="font-mono-num px-2 py-3 text-right">
                    {costRes.value !== null ? (
                      <span className="font-semibold text-blue-700 dark:text-blue-400">
                        {formatUsd(costRes.value)}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">Direct only</span>
                    )}
                  </td>

                  <td className="font-mono-num px-2 py-3 text-right text-[11px] text-slate-600 dark:text-slate-300">
                    {tier ? (
                      <>
                        {formatUsd(tier.input)} / {formatUsd(tier.output)} /{' '}
                        <span className="text-slate-400 dark:text-slate-500">
                          {formatUsd(tier.cachedInput)}
                        </span>
                      </>
                    ) : (
                      <span className="text-slate-400">No US/EU host</span>
                    )}
                  </td>

                  <td className="font-mono-num px-2 py-3 text-right text-slate-700 dark:text-slate-300">
                    {m.benchmarks.frontierCode !== null
                      ? `${m.benchmarks.frontierCode.toFixed(1)}%`
                      : '—'}
                  </td>

                  <td className="font-mono-num px-2 py-3 text-right text-slate-700 dark:text-slate-300">
                    {m.benchmarks.hleDiamond !== null
                      ? `${m.benchmarks.hleDiamond.toFixed(1)}%`
                      : '—'}
                  </td>

                  <td className="font-mono-num px-2 py-3 text-right text-slate-700 dark:text-slate-300">
                    {m.benchmarks.liveBench !== null ? m.benchmarks.liveBench.toFixed(1) : '—'}
                  </td>

                  <td className="font-mono-num px-2 py-3 text-right text-slate-700 dark:text-slate-300">
                    {m.speedTokPerSec ? `${m.speedTokPerSec}/s` : '—'}
                  </td>

                  <td className="py-3 pl-2 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <span
                        title={`${verification.title} Checked ${m.lastVerified}.`}
                        className={`inline-flex items-center gap-1 text-[11px] ${verification.iconClass}`}
                      >
                        {m.verificationStatus === 'independent' ? (
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span className="font-mono-num">{m.lastVerified.slice(5)}</span>
                      </span>
                      {m.sources[0] && (
                        <a
                          href={m.sources[0].url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Open primary source for ${m.name}`}
                          className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-200 hover:text-blue-700 dark:hover:bg-slate-700 dark:hover:text-blue-400"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
