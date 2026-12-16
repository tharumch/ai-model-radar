import type { ModelEntry, Region } from '../types';
import { formatScore, formatUsd, getBlendedPrice } from '../utils/metrics';
import { useModelPages } from './ModelPages';
import './ThinkingTaxChart.css';

interface ThinkingTaxChartProps {
  models: ModelEntry[];
  onSelectModel: (model: ModelEntry) => void;
}

const regionMark: Record<Region, string> = { US: '●', 'China / East Asia': '◆', Europe: '▲' };

function tokenSplit(model: ModelEntry) {
  const { outputTokensPerTaskK: total, reasoningSharePct: share, costPerTaskUsd: cost } = model.reasoning;
  if (total === null || share === null) return [];
  const hidden = Math.round(total * share / 100);
  const split = `~${hidden}k hidden (${share}%), ~${total - hidden}k visible (${100 - share}%)`;
  return [{ model, total, share, cost, hidden, split }];
}

type Measurement = ReturnType<typeof tokenSplit>[number];

function Comparison({ first, second, onSelectModel }: {
  first: Measurement;
  second: Measurement;
  onSelectModel: ThinkingTaxChartProps['onSelectModel'];
}) {
  if (!first.cost || !second.cost || !second.total) return null;

  const a = first.model.pricing.direct;
  const b = second.model.pricing.direct;
  const sameRate = a.input === b.input && a.output === b.output;
  const cheaper = a.input < b.input && a.output < b.output;
  const maxCost = Math.max(first.cost, second.cost);
  const rate = (p: typeof a) => `$${p.input} in / $${p.output} out`;
  const difference = cheaper && a.input > 0 && a.output > 0 && b.input / a.input === b.output / a.output
    ? ` (${(b.input / a.input).toFixed(1)}×)`
    : '';

  return (
    <article>
      <h3>
        {sameRate
          ? `Same rates, ${(first.cost / second.cost).toFixed(1)}× the cost.`
          : cheaper && first.cost > second.cost ? 'Lower rates, higher bill.' : 'Token rates and task costs.'}
      </h3>
      <p>
        {sameRate
          ? `Both charge ${rate(a)} per 1M tokens. ${first.model.name} writes ${(first.total / second.total).toFixed(1)}× as much output.`
          : `${rate(a)} vs ${rate(b)}${difference} per 1M tokens. ${first.model.name} uses about ${first.hidden}k tokens for reasoning alone.`}
      </p>
      {[first, second].map(({ model, total, cost }) => (
        <button key={model.id} type="button" onClick={() => onSelectModel(model)}>
          <span>{model.name} · {model.variant}</span>
          <span>{total}k</span>
          <span>{formatUsd(cost)}/task</span>
          <span className="thinking-cost" aria-hidden="true">
            <span style={{ width: `${(cost ?? 0) / maxCost * 100}%` }} />
          </span>
        </button>
      ))}
    </article>
  );
}

export function ThinkingTaxChart({ models, onSelectModel }: ThinkingTaxChartProps) {
  const measured = models.flatMap(tokenSplit).sort((a, b) => b.total - a.total);
  const { start, end, controls } = useModelPages(measured.length, measured.map(p => p.model.id).join('|'));
  const max = measured[0]?.total || 1;
  const astra = measured.find(row => row.model.id === 'gpt-6-3-astra-max');
  const fable = measured.find(row => row.model.id === 'claude-fable-5-2-max');
  const neon = measured.find(row => row.model.id === 'gemini-4-neon-xhigh');

  if (!measured.length) {
    return <p role="status">No verified token splits for these filters.</p>;
  }

  return (
    <div className="thinking">
      <div className="thinking-key">
        <span><i className="thinking-hidden" />Hidden thinking</span>
        <span><i className="thinking-answer" />Visible answer</span>
        <span>Direct API · 3:1 blended rates</span>
        {controls}
      </div>
      <div className="thinking-row thinking-head" aria-hidden="true">
        <span>Model</span>
        <span>Output per AA task</span>
        <span>Total</span>
        <span>Hidden</span>
        <span>Per 1M</span>
        <span>Per task</span>
      </div>
      {measured.slice(start, end).map(({ model, total, share, cost, split }) => (
        <button key={model.id} type="button" className="thinking-row" onClick={() => onSelectModel(model)}>
          <span className="thinking-name">
            <i role="img" title={model.region} aria-label={model.region}>{regionMark[model.region]}</i>
            {model.name}
            <small>{model.provider} · AA {formatScore(model.benchmarks.aaIndex, 'aaIndex')}</small>
          </span>
          <span className="thinking-track" role="img" title={split} aria-label={split}>
            <span style={{ width: `${total / max * 100}%` }}>
              <span className="thinking-hidden" style={{ width: `${share}%` }} />
              <span className="thinking-answer" />
            </span>
          </span>
          <span>{total}k<small> output</small></span>
          <span>{share}%<small> hidden</small></span>
          <span>{formatUsd(getBlendedPrice(model.pricing.direct))}<small>/1M</small></span>
          <span>{formatUsd(cost)}<small>/task</small></span>
        </button>
      ))}
      <div className="thinking-foot">
        <span>{measured.length} of {models.length} models have a verified split. Unreported splits are omitted.</span>
        <span>
          Artificial Analysis via <a href="https://www.benchleader.com/leaderboards/tokens-per-task"
            target="_blank" rel="noopener noreferrer">BenchLeader</a> · 15–16 Dec 2026
        </span>
      </div>
      {astra && (fable || neon) && (
        <details className="thinking-cases">
          <summary>Why similar rates can lead to different bills</summary>
          <div className="thinking-examples">
            {fable && <Comparison first={fable} second={astra} onSelectModel={onSelectModel} />}
            {neon && <Comparison first={neon} second={astra} onSelectModel={onSelectModel} />}
          </div>
        </details>
      )}
    </div>
  );
}
