import { Brain, AlertTriangle } from 'lucide-react';
import type { ModelEntry } from '../types';
import { REGION_STYLE, formatUsd, getBlendedPrice } from '../utils/metrics';

interface ThinkingTaxChartProps {
  models: ModelEntry[];
  onSelectModel: (model: ModelEntry) => void;
}

export function ThinkingTaxChart({ models, onSelectModel }: ThinkingTaxChartProps) {
  const measured = models
    .filter(
      (m) =>
        m.reasoning.outputTokensPerTaskK !== null &&
        m.reasoning.reasoningSharePct !== null
    )
    .sort(
      (a, b) =>
        (b.reasoning.outputTokensPerTaskK ?? 0) - (a.reasoning.outputTokensPerTaskK ?? 0)
    );

  if (measured.length === 0) return null;

  const maxTokensK = Math.max(...measured.map((m) => m.reasoning.outputTokensPerTaskK ?? 0));

  return (
    <section
      id="thinking-tax"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            <Brain className="h-4 w-4" aria-hidden="true" />
            Hidden Thinking Tax
          </div>
          <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
            Which models burn the most hidden thinking tokens?
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Reasoning models write thousands of invisible &ldquo;thinking&rdquo; tokens before giving you an answer — and APIs bill every single one at the full <strong>output token rate</strong>. Below is the measured output token count per Artificial Analysis Intelligence Index task, split into hidden thinking vs. visible answer.
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800/60">
          <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
            <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" />
            Hidden thinking tokens
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
            <span className="h-2.5 w-2.5 rounded-xs bg-blue-600 dark:bg-blue-400" />
            Visible answer tokens
          </span>
        </div>
      </div>

      {/* Real-world Trap Callouts */}
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 text-xs dark:border-amber-900/60 dark:bg-amber-950/30">
          <div className="flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Same sticker price, 4.3× different real bill
          </div>
          <p className="mt-1 leading-relaxed text-amber-950/80 dark:text-amber-200/90">
            <strong>Claude Fable 5.2 (Max)</strong> and <strong>GPT-6.3 Astra (Max)</strong> both list at <code className="font-mono-num">$8 / $40</code> per 1M tokens. Yet Fable costs <strong className="font-mono-num">$26.54/task</strong> vs. Astra&apos;s <strong className="font-mono-num">$6.13/task</strong> because Fable writes ~6× more output/thinking tokens (~275k vs. 45k).
          </p>
        </div>
        <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 text-xs dark:border-blue-900/60 dark:bg-blue-950/30">
          <div className="flex items-center gap-1.5 font-semibold text-blue-900 dark:text-blue-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Cheap sticker price can still cost more per task
          </div>
          <p className="mt-1 leading-relaxed text-blue-950/80 dark:text-blue-200/90">
            <strong>Gemini 4 Neon</strong> ($3/$15) is 2.7× cheaper per token than <strong>GPT-6.3 Astra</strong> ($8/$40), but Neon spends <strong>142k tokens/task</strong> (81k thinking) vs. Astra&apos;s 45k — making Neon slightly pricier per completed hard task (<strong className="font-mono-num">$6.44</strong> vs. <strong className="font-mono-num">$6.13</strong>).
          </p>
        </div>
      </div>

      {/* Horizontal Stacked Bars */}
      <div className="mt-5 space-y-2.5">
        {measured.map((m) => {
          const totalK = m.reasoning.outputTokensPerTaskK ?? 0;
          const thinkPct = m.reasoning.reasoningSharePct ?? 0;
          const thinkK = Math.round((totalK * thinkPct) / 100);
          const answerK = Math.max(0, totalK - thinkK);
          const totalWidthPct = Math.max(4, (totalK / maxTokensK) * 100);
          const thinkWidthInside = thinkPct;
          const answerWidthInside = 100 - thinkPct;
          const blended = getBlendedPrice(m.pricing.direct);
          const regionStyle = REGION_STYLE[m.region];

          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectModel(m)}
              className="group grid w-full cursor-pointer grid-cols-1 items-center gap-2 rounded-lg border border-transparent px-2.5 py-2 text-left transition-colors hover:border-slate-200 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 sm:grid-cols-[205px_1fr_190px] dark:hover:border-slate-700 dark:hover:bg-slate-800/60"
            >
              {/* Model label */}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${regionStyle.bgClass}`}
                    aria-hidden="true"
                  />
                  <span className="truncate text-sm font-semibold text-slate-900 group-hover:text-blue-700 dark:text-slate-100 dark:group-hover:text-blue-400">
                    {m.name}
                  </span>
                </div>
                <div className="pl-4 text-[11px] text-slate-500 dark:text-slate-400">
                  {m.provider} · AA {m.benchmarks.aaIndex ?? '—'}
                </div>
              </div>

              {/* Stacked bar */}
              <div className="flex items-center gap-2.5">
                <div className="h-5 flex-1 overflow-hidden rounded-md bg-slate-100 dark:bg-slate-800">
                  <div
                    className="flex h-full overflow-hidden rounded-md transition-all duration-200"
                    style={{ width: `${totalWidthPct}%` }}
                  >
                    <div
                      className="h-full bg-amber-500 dark:bg-amber-500/90"
                      style={{ width: `${thinkWidthInside}%` }}
                      title={`Hidden thinking: ~${thinkK}k tokens (${thinkPct}%)`}
                    />
                    <div
                      className="h-full bg-blue-600 dark:bg-blue-400"
                      style={{ width: `${answerWidthInside}%` }}
                      title={`Visible answer: ~${answerK}k tokens (${100 - thinkPct}%)`}
                    />
                  </div>
                </div>
                <span className="font-mono-num w-14 shrink-0 text-right text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {totalK}k
                </span>
              </div>

              {/* Thinking share + Sticker vs Real */}
              <div className="flex items-center justify-between gap-2 text-xs sm:justify-end">
                <span className="font-mono-num rounded bg-amber-100/80 px-1.5 py-0.5 text-[11px] font-medium text-amber-900 dark:bg-amber-950/70 dark:text-amber-300">
                  {thinkPct}% think
                </span>
                <span className="font-mono-num text-right text-[11px] text-slate-600 dark:text-slate-300">
                  {formatUsd(blended)}/1M →{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {formatUsd(m.reasoning.costPerTaskUsd)}
                  </strong>
                  /task
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
        Only models with verified independent token-per-task measurements are shown ({measured.length} of {models.length} tracked models). Models without published reasoning-token splits are omitted rather than guessed. Source: Artificial Analysis via BenchLeader (Dec 15–16, 2026).
      </p>
    </section>
  );
}
