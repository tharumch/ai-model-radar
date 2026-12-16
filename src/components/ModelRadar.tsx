import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { CostLens, ModelEntry } from '../types';
import { COST_LENSES, formatUsd, getLensCost } from '../utils/metrics';
import { RadarDial } from './RadarDial';
import { axes, difference, readScore, shortName, type Axis } from './RadarMetric';
import { ModelIcon } from './ModelIcon';
import './ModelRadar.css';

const lenses = {
  reasoning: { label: 'Task cost', unit: 'per task' },
  blended: { label: 'Mix 3:1', unit: 'per 1M tokens (3 in, 1 out)' },
  agentic: { label: 'Coding est.', unit: 'per estimated coding session' },
  writing: { label: 'Writing 1:1', unit: 'per 1M tokens (1 in, 1 out)' },
};

function CostPicker({ lens, onChange }: { lens: CostLens; onChange: (value: CostLens) => void }) {
  const cost = COST_LENSES[lens];
  return (
    <label className="cost-picker help-label">
      {lenses[lens].label} <ChevronDown size={14} />
      <select aria-label="Comparison cost lens" value={lens} aria-describedby="cost-help"
        onChange={event => onChange(event.target.value as CostLens)}>
        {Object.values(COST_LENSES).map(item => (
          <option key={item.id} value={item.id}>{item.label}</option>
        ))}
      </select>
      <span className="metric-help" role="tooltip" id="cost-help">
        <b>{cost.label}</b>{cost.plainSummary}
      </span>
    </label>
  );
}

interface ModelRadarProps {
  models: ModelEntry[];
  ids: string[];
  setIds: (ids: string[]) => void;
  lens: CostLens;
  onLensChange: (lens: CostLens) => void;
  onSelectModel: (model: ModelEntry, axis: Axis | null) => void;
}

export function ModelRadar({ models, ids: selected, setIds, lens, onLensChange, onSelectModel }: ModelRadarProps) {
  const ids = selected.length ? selected : models.slice(0, 2).map(m => m.id);
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const pair = ids.map(id => models.find(model => model.id === id)!);
  const [first, second] = pair;
  const [axis, setAxis] = useState<Axis | null>(null);
  const scoreAxis = axis ?? axes[0];
  const costs = pair.map(m => getLensCost(m, lens, 'direct').value);
  const [ca, cb] = costs;
  const savings = ca != null && cb != null && ca !== cb ? Math.round(100 * (1 - Math.min(ca, cb) / Math.max(ca, cb))) : null;
  const cheaper = ca !== null && cb !== null && ca < cb ? first : second;
  const delta = difference(pair, scoreAxis);
  const leader = (first.benchmarks[scoreAxis.key] ?? 0) > (second.benchmarks[scoreAxis.key] ?? 0) ? first : second;
  const sameLeader = !!delta?.gap && savings !== null && cheaper === leader;

  return (
    <div className="hero-comparison">
      <div className="opening">
        <p className="section-label"><span>//</span>Compare</p>
        <h1>Head to head.</h1>
      </div>
      <div className="overview-copy">
        <p className="intro-copy">Higher scores sit farther out. Shorter bars mean lower API costs. Select a test for details and sources.</p>
      </div>
      <RadarDial pair={pair} highlighted={highlighted} lens={lens} costs={costs} active={axis}
        onAxis={setAxis} onHighlight={setHighlighted} onSelectModel={onSelectModel} />
      <div className="match">
        <div className="match-row match-label">
          <span>Compare models</span>
          <span className="help-label score-help" tabIndex={0} aria-describedby="score-help">
            {scoreAxis.label}
            <span className="metric-help" role="tooltip" id="score-help">
              <b>{scoreAxis.name}</b>{scoreAxis.info}
            </span>
          </span>
          <CostPicker lens={lens} onChange={onLensChange} />
        </div>
        {pair.map((model, i) => (
          <div key={i} className="match-row" onPointerEnter={event => { if (event.pointerType === 'mouse') setHighlighted(i); }}
            onPointerLeave={() => setHighlighted(null)}
            onFocus={event => { if (event.target.matches(':focus-visible')) setHighlighted(i); }}
            onBlur={() => setHighlighted(null)}>
            <label className="match-pick">
              <i aria-hidden="true" /><ModelIcon model={model} />
              <span>{model.name}</span>
              <ChevronDown size={16} />
              <select aria-label={`Model ${i+1}`} value={model.id}
                onChange={e => {
                  setAxis(null);
                  setIds(ids.map((current, k) => k === i ? e.target.value : current));
                  setHighlighted(null);
                }}>
                {models.map(m => <option key={m.id} disabled={m.id === pair[1-i]?.id} value={m.id}>{m.name}</option>)}
              </select>
            </label>
            <button onClick={() => onSelectModel(model, scoreAxis)} aria-label={`${model.name}, ${scoreAxis.label} ${readScore(model, scoreAxis)}. View details`}>
              {readScore(model, scoreAxis)}
            </button>
            <button onClick={() => onSelectModel(model, null)} aria-label={`${model.name}, ${lenses[lens].label} ${formatUsd(costs[i])}. View details`}>
              {lens === 'agentic' && costs[i] !== null && '~'}{formatUsd(costs[i])}
            </button>
          </div>
        ))}
        <div className="match-result" aria-live="polite">
          <span>{!delta ? 'Score unavailable.' : delta.gap === 0 ? 'Same score.'
            : <>{shortName(leader)} leads by <b>{delta.gap} {delta.unit}</b>{!sameLeader && '.'}</>}</span>{' '}
          {ca != null && cb != null && (savings === null
            ? <span>Same cost {lenses[lens].unit}.</span>
            : <span>{sameLeader ? 'and' : shortName(cheaper)} costs <b>{savings || '<1'}% less</b> {lenses[lens].unit}.</span>)}
          {(ca === null || cb === null) && <span>Cost comparison unavailable.</span>}
        </div>
        <a className="underline" href="#frontier-chart">Explore the frontier →</a>
      </div>
    </div>
  );
}
