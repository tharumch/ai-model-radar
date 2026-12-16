import { ArrowUpRight, ChevronDown } from 'lucide-react';
import type { CostLens, HostingMode, IntelligenceMetric, ModelEntry, PriceTier } from '../types';
import {
  COST_LENSES,
  INTELLIGENCE_METRICS,
  formatContext,
  formatScore,
  formatUsd,
  getLensCost,
  getVerbosityMultiplier,
  verificationPresentation,
} from '../utils/metrics';
import { Modal } from './Modal';
import { readScore, type Axis } from './RadarMetric';
import { ModelIcon } from './ModelIcon';
import './ModelDetailModal.css';

interface ModelDetailModalProps {
  model: ModelEntry;
  lens: CostLens;
  metric: IntelligenceMetric;
  hostingMode: HostingMode;
  radarAxis?: Axis | null;
  onClose: () => void;
}

function withUnit(value: number | null, unit: string) {
  return value === null ? '—' : `${value}${unit}`;
}

function TokenRates({ title, tier }: { title: string; tier: PriceTier | null }) {
  if (!tier) return <p>No verified US/EU host.</p>;
  return (
    <div className="model-rates">
      <h3>{title} · {tier.providerLabel}</h3>
      <dl>
        <div><dt>Input</dt><dd>{formatUsd(tier.input)}</dd></div>
        <div><dt>Output</dt><dd>{formatUsd(tier.output)}</dd></div>
        <div><dt>Cached input</dt><dd>{formatUsd(tier.cachedInput)}</dd></div>
      </dl>
      {tier.notes && <p>{tier.notes}</p>}
    </div>
  );
}

export function ModelDetailModal({ model, lens, metric, hostingMode, radarAxis, onClose }: ModelDetailModalProps) {
  const verification = verificationPresentation(model.verificationStatus);
  const score = radarAxis ? readScore(model, radarAxis) : formatScore(model.benchmarks[metric], metric);
  const sources = radarAxis
    ? [radarAxis.source, ...model.sources.filter(source => source.url !== radarAxis.source.url)]
    : model.sources;
  const { multiplier, measured } = getVerbosityMultiplier(model);
  const { value, scaledForWesternHost } = getLensCost(model, lens, hostingMode);
  const { outputTokensPerTaskK, reasoningSharePct, timePerTaskMin } = model.reasoning;
  const host = hostingMode === 'direct' ? 'Direct API' : 'US/EU host';
  const noHost = hostingMode === 'westernHosted' && !model.pricing.westernHosted;

  return (
    <Modal title={model.name} icon={<ModelIcon model={model} />} onClose={onClose}>
      <div className="model-detail">
        <p>{model.provider} · {model.variant} · {model.country}</p>
        <dl className="model-highlights">
          <div>
            <dt>{radarAxis?.label ?? INTELLIGENCE_METRICS[metric].shortLabel}</dt>
            <dd>{score}{radarAxis?.key === 'arenaWebDev' && score !== '—' && ' Elo'}</dd>
          </div>
          <div>
            <dt>{COST_LENSES[lens].shortLabel}</dt>
            <dd>{formatUsd(value)}</dd>
          </div>
        </dl>
        <p>
          {noHost ? 'No verified US/EU host' : host}
          {value !== null && (scaledForWesternHost || lens === 'agentic') && ' · Estimated cost'}
          {' · '}{model.license === 'open-weights' ? 'Open weights' : 'Proprietary'}
        </p>

        <details>
          <summary>Benchmarks <ChevronDown aria-hidden="true" size={16} /></summary>
          <dl>
            {Object.values(INTELLIGENCE_METRICS).map(({ id, label }) => (
              <div key={id}>
                <dt>{label}</dt>
                <dd>{formatScore(model.benchmarks[id], id)}</dd>
              </div>
            ))}
          </dl>
        </details>

        <details>
          <summary>Pricing <ChevronDown aria-hidden="true" size={16} /></summary>
          {!noHost && (
            <>
              <h3>{host}</h3>
              <dl>
                {Object.values(COST_LENSES).map(({ id, label }) => {
                  const cost = getLensCost(model, id, hostingMode);
                  return (
                    <div key={id}>
                      <dt>{label}</dt>
                      <dd>
                        {cost.value !== null && cost.scaledForWesternHost && 'Est. '}
                        {formatUsd(cost.value)}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </>
          )}
          <TokenRates title="Direct per 1M tokens" tier={model.pricing.direct} />
          <TokenRates title="US/EU per 1M tokens" tier={model.pricing.westernHosted} />
        </details>

        <details>
          <summary>Specs &amp; reasoning <ChevronDown aria-hidden="true" size={16} /></summary>
          <dl>
            <div><dt>Released</dt><dd>{model.releaseDate}</dd></div>
            <div><dt>Context window</dt><dd>{formatContext(model.contextWindow)}</dd></div>
            <div><dt>Output speed</dt><dd>{withUnit(model.speedTokPerSec, ' tok/s')}</dd></div>
            <div><dt>Time per task</dt><dd>{withUnit(timePerTaskMin, ' min')}</dd></div>
            <div><dt>Output per task</dt><dd>{withUnit(outputTokensPerTaskK, 'K tokens')}</dd></div>
            <div><dt>Hidden reasoning</dt><dd>{withUnit(reasoningSharePct, '%')}</dd></div>
            <div><dt>Verbosity factor</dt><dd>{measured ? `${multiplier.toFixed(2)}×` : 'Est. 1.00×'}</dd></div>
          </dl>
          {model.reasoning.notes && <p>{model.reasoning.notes}</p>}
        </details>

        <details open={radarAxis !== undefined}>
          <summary>Sources &amp; notes <ChevronDown aria-hidden="true" size={16} /></summary>
          {sources.map(({ url, label }) => (
            <a key={url} href={url} target="_blank" rel="noopener noreferrer">
              {label} <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          ))}
          {model.caveats.map(note => <p key={note}>{note}</p>)}
        </details>

        <p title={verification.title}>
          {verification.label}
          {' · '}<time dateTime={model.lastVerified}>{model.lastVerified}</time>
        </p>
      </div>
    </Modal>
  );
}
