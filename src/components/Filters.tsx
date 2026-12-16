import { useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import type { CostLens, HostingMode, IntelligenceMetric, LicenseType, Region } from '../types';
import { COST_LENSES, INTELLIGENCE_METRICS } from '../utils/metrics';

export interface Settings {
  metric: IntelligenceMetric;
  lens: CostLens;
  hostingMode: HostingMode;
  region: Region | 'ALL';
  license: LicenseType | 'ALL';
  search: string;
}

export const defaults: Settings = {
  metric: 'aaIndex', lens: 'reasoning', hostingMode: 'direct', region: 'ALL', license: 'ALL', search: '',
};

export const examples: Record<CostLens, string> = {
  reasoning: 'Fable 5.2 and Astra share the same list rates. Fable produces about six times as many output tokens on the benchmark, which raises its task cost.',
  blended: 'At $2 per million input tokens and $10 per million output tokens, a 3:1 mix costs $4 per million.',
  agentic: 'At $1 per million cached tokens, $4 per million fresh inputs and $20 per million outputs, a session with average verbosity costs $0.54.',
  writing: 'At $2 per million input tokens and $10 per million output tokens, equal parts reading and writing cost $6 per million.',
};

export interface FilterProps {
  value: Settings;
  onChange: (value: Settings) => void;
  modelsOnly?: boolean;
  canReset?: boolean;
}

export function SearchModels({ value, onChange }: FilterProps) {
  return (
    <label className="search"><Search size={16} aria-hidden="true" />
      <input type="search" aria-label="Search models or labs" placeholder="Model or lab" value={value.search}
        onChange={e => onChange({ ...value, search: e.target.value })} />
    </label>
  );
}

export function ModelFilters({ value, onChange, modelsOnly }: FilterProps) {
  return (
    <>
      {!modelsOnly && (
        <label>Hosting
          <select value={value.hostingMode} onChange={e => onChange({ ...value, hostingMode: e.target.value as HostingMode })}>
            <option value="direct">Direct API</option><option value="westernHosted">US/EU host</option>
          </select>
        </label>
      )}
      <label>Region
        <select value={value.region} onChange={e => onChange({ ...value, region: e.target.value as Settings['region'] })}>
          <option value="ALL">All regions</option><option value="US">United States</option>
          <option value="China / East Asia">China / East Asia</option><option value="Europe">Europe</option>
        </select>
      </label>
      <label>License
        <select value={value.license} onChange={e => onChange({ ...value, license: e.target.value as Settings['license'] })}>
          <option value="ALL">All licenses</option><option value="open-weights">Open weights</option>
          <option value="proprietary">Proprietary</option>
        </select>
      </label>
    </>
  );
}

export function Filters(props: FilterProps) {
  const { value, onChange, modelsOnly } = props;
  const reset = modelsOnly ? { ...value, region: defaults.region, license: defaults.license, search: '' } : defaults;
  const [expanded, setExpanded] = useState(false);
  const active = [
    !modelsOnly && value.hostingMode !== 'direct' && 'US/EU host',
    value.region !== 'ALL' && value.region,
    value.license !== 'ALL' && (value.license === 'open-weights' ? 'Open weights' : 'Proprietary'),
    value.search.trim(),
  ].filter(Boolean);
  const dirty = props.canReset || Object.keys(reset).some(key => value[key as keyof Settings] !== reset[key as keyof Settings]);
  return (
    <div className="tools">
      <button type="button" className="compact-filters" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <SlidersHorizontal size={15} />Filters {expanded ? '−' : '+'}
        {!expanded && <span>{active.join(' · ')}</span>}
      </button>
      <div className="fields" data-expanded={expanded}>
        {!modelsOnly && (
          <>
            <label className="always">Benchmark
              <select title={INTELLIGENCE_METRICS[value.metric].description} value={value.metric}
                onChange={e => onChange({ ...value, metric: e.target.value as IntelligenceMetric })}>
                {Object.values(INTELLIGENCE_METRICS).map(m => <option key={m.id} value={m.id}>{m.shortLabel}</option>)}
              </select>
            </label>
            <label className="always">Cost
              <select title={COST_LENSES[value.lens].plainSummary} value={value.lens}
                onChange={e => onChange({ ...value, lens: e.target.value as CostLens })}>
                {Object.values(COST_LENSES).map(c => <option key={c.id} value={c.id}>{c.shortLabel}</option>)}
              </select>
            </label>
          </>
        )}
        <ModelFilters {...props} />
        <SearchModels {...props} />
        <button className="underline" disabled={!dirty} onClick={() => onChange(reset)}>Reset</button>
      </div>
    </div>
  );
}
