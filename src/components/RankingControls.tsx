import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { COST_LENSES, INTELLIGENCE_METRICS } from '../utils/metrics';
import { extraColumns, isBenchmark, isCost, type Limit, type Measure, type Order, type SortKey } from '../utils/modelRanking';

const measures: Measure[] = [
  'tharum',
  ...Object.values(INTELLIGENCE_METRICS).map(m => m.id),
  ...Object.values(COST_LENSES).map(c => c.id),
];

function measureName(key: Measure) {
  if (key === 'tharum') return 'Tharum rank';
  if (key === 'arenaText') return 'Arena Text Elo';
  if (key === 'aaIndex') return 'AA Intelligence';
  if (isBenchmark(key)) return INTELLIGENCE_METRICS[key].label;
  if (key === 'reasoning') return 'Cost per task';
  return COST_LENSES[key].shortLabel;
}

function unit(key: Measure) {
  if (isCost(key)) return 'USD ' + COST_LENSES[key].unit;
  if (key === 'frontierCode' || key === 'hleDiamond') return '%';
  if (key === 'arenaText' || key === 'arenaWebDev') return 'Elo';
  return key === 'tharum' ? '#1 best' : 'points';
}

function MeasureOptions({ exclude = [] }: { exclude?: Measure[] }) {
  const option = (key: Measure) => (
    <option key={key} disabled={exclude.includes(key)} value={key}>{measureName(key)}</option>
  );
  return (
    <>
      {option('tharum')}
      <optgroup label="Benchmarks">
        {Object.values(INTELLIGENCE_METRICS).map(m => option(m.id))}
      </optgroup>
      <optgroup label="Costs">
        {Object.values(COST_LENSES).map(c => option(c.id))}
      </optgroup>
    </>
  );
}

interface RankingProps {
  order: Order;
  onSort: (key: SortKey) => void;
  limits: Limit[];
  onLimits: (limits: Limit[]) => void;
}

export function RankingControls({ order, onSort, limits, onLimits, preferred }: RankingProps & { preferred: Measure[] }) {
  const used = limits.map(limit => limit.key);
  const next = [order.key, ...preferred, ...measures]
    .find((key): key is Measure => (key === 'tharum' || isCost(key) || isBenchmark(key)) && !used.includes(key));
  return (
    <div className="rank-controls">
      <div className="rank-order">
        <label>Rank by
          <select value={order.key} onChange={e => { if (e.target.value !== order.key) onSort(e.target.value as SortKey); }}>
            <MeasureOptions />
            {order.key !== 'tharum' && !isBenchmark(order.key) && !isCost(order.key) &&
              <option value={order.key}>{extraColumns[order.key]}</option>}
          </select>
        </label>
        <button type="button" className="reverse-order" onClick={() => onSort(order.key)}
          aria-label={order.ascending ? 'Sort descending' : 'Sort ascending'}>
          {order.ascending ? <ArrowUp size={17} /> : <ArrowDown size={17} />}
        </button>
      </div>
      <button type="button" className="add-limit" disabled={!next} onClick={() => {
        if (next) onLimits([...limits, { key: next, min: '', max: '' }]);
      }}>
        <Plus size={16} />Add filter
      </button>
    </div>
  );
}

export function LensLimits({ limits, onLimits }: Pick<RankingProps, 'limits' | 'onLimits'>) {
  if (!limits.length) return null;
  return (
    <div className="lens-limits">
      {limits.map((limit, index) => {
        const label = measureName(limit.key);
        const update = (next: Limit) => onLimits(limits.map(item => item === limit ? next : item));
        const byRank = limit.key === 'tharum';
        const invalidRank = byRank && [limit.min, limit.max].some(value => value && (!Number.isInteger(Number(value)) || Number(value) < 1));
        const invalidRange = limit.min && limit.max && Number(limit.min) > Number(limit.max);
        return (
          <div className="lens-limit" key={index} role="group" aria-label={label + ' filter'}>
            <select aria-label={'Filter lens ' + (index + 1)} value={limit.key} onChange={e =>
              update({ key: e.target.value as Measure, min: '', max: '' })}>
              <MeasureOptions exclude={limits.filter(item => item !== limit).map(item => item.key)} />
            </select>
            <span className="limit-unit">{unit(limit.key)}</span>
            <div className="limit-range">
              {(['min', 'max'] as const).map(bound => (
                <label key={bound}>
                  <span>{bound === 'min' ? (byRank ? 'From' : 'Min') : (byRank ? 'To' : 'Max')}</span>
                  <input type="number" min={byRank ? 1 : 0} step={byRank ? 1 : 'any'} inputMode={byRank ? 'numeric' : 'decimal'}
                    placeholder="—" value={limit[bound]}
                    aria-label={(bound === 'min' ? 'Minimum ' : 'Maximum ') + label}
                    aria-invalid={invalidRank || !!invalidRange}
                    onChange={e => update({ ...limit, [bound]: e.target.value })} />
                </label>
              ))}
            </div>
            <button type="button" aria-label={'Remove ' + label + ' filter'}
              onClick={() => onLimits(limits.filter(item => item !== limit))}><X size={16} /></button>
            {invalidRank ? <small role="alert">Enter whole ranks starting at 1.</small> :
              invalidRange && <small role="alert">Minimum exceeds maximum.</small>}
          </div>
        );
      })}
      <div className="limit-note">
        <span>Each filter requires a reported value.</span>
        {limits.length > 1 && <button onClick={() => onLimits([])}>Clear all</button>}
      </div>
    </div>
  );
}
