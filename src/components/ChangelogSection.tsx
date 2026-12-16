import { Activity, ExternalLink, Sparkles, DollarSign, TrendingUp, Info } from 'lucide-react';
import type { ChangelogEntry, ModelEntry } from '../types';

interface ChangelogSectionProps {
  entries: ChangelogEntry[];
  modelsById: Map<string, ModelEntry>;
  onSelectModel: (model: ModelEntry) => void;
}

const CATEGORY_META: Record<
  ChangelogEntry['category'],
  { label: string; icon: typeof Sparkles; badgeClass: string }
> = {
  new_model: {
    label: 'New Release',
    icon: Sparkles,
    badgeClass:
      'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800',
  },
  price_change: {
    label: 'Price Change',
    icon: DollarSign,
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  benchmark_shift: {
    label: 'Benchmark Shift',
    icon: TrendingUp,
    badgeClass:
      'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  caveat: {
    label: 'Methodology / Caveat',
    icon: Info,
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
};

export function ChangelogSection({
  entries,
  modelsById,
  onSelectModel,
}: ChangelogSectionProps) {
  return (
    <section
      id="changelog"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
            <Activity className="h-4 w-4" aria-hidden="true" />
            Daily Radar Feed
          </div>
          <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
            What changed recently
          </h2>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Diff-verified updates with primary source links
        </span>
      </div>

      <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
        {entries.map((entry, idx) => {
          const meta = CATEGORY_META[entry.category];
          const Icon = meta.icon;
          return (
            <article key={`${entry.date}-${idx}`} className="py-4 first:pt-2 last:pb-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <time
                  dateTime={entry.date}
                  className="font-mono-num font-semibold text-slate-600 dark:text-slate-300"
                >
                  {entry.date}
                </time>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                >
                  <Icon className="h-3 w-3" aria-hidden="true" />
                  {meta.label}
                </span>
              </div>

              <h3 className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                {entry.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {entry.summary}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {entry.models.map((id) => {
                  const m = modelsById.get(id);
                  if (!m) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectModel(m)}
                      className="cursor-pointer rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-600 dark:hover:text-blue-300"
                    >
                      Inspect {m.name}
                    </button>
                  );
                })}
                <a
                  href={entry.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-400"
                >
                  Primary source
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
