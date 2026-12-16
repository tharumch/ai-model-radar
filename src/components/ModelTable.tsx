import { useEffect, useRef, useState } from 'react';
import { useModelPages } from './ModelPages';
import type { CostLens, IntelligenceMetric, ModelEntry } from '../types';
import {
  COST_LENSES,
  INTELLIGENCE_METRICS,
  computeParetoFrontier,
  formatContext,
  formatScore,
  formatUsd,
  verificationPresentation,
  type PlottedPoint,
} from '../utils/metrics';
import { valueRanks } from '../utils/valueRank';
import { defaultOrder, isBenchmark, isCost, rankModels, type Limit, type SortKey } from '../utils/modelRanking';
import { Filters, defaults, type FilterProps, type Settings } from './Filters';
import { RankingControls, LensLimits } from './RankingControls';
import './ModelTable.css';

interface ModelTableProps extends FilterProps {
  models: ModelEntry[];
  reference: Omit<PlottedPoint, 'onPareto'>[];
  onSelectModel: (model: ModelEntry) => void;
}

const benchmarks: IntelligenceMetric[] = ['aaIndex', 'frontierCode', 'hleDiamond', 'liveBench'];
const benchmarkNames = {
  aaIndex: 'AA Index', frontierCode: 'Coding', hleDiamond: 'HLE', liveBench: 'LiveBench',
  arenaText: 'Text Elo', arenaWebDev: 'WebDev Elo',
};

export function ModelTable({ models, value, onChange, reference, onSelectModel }: ModelTableProps) {
  const { metric, lens, hostingMode } = value;
  const [order, setOrder] = useState(() => defaultOrder('tharum'));
  const [limits, setLimits] = useState<Limit[]>([]);
  const scrollRegion = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(false);
  const rows = rankModels(models, hostingMode, valueRanks(reference), order, limits);
  const selection = rows.map(row => row.model.id).join('|');
  const { start, end, controls, firstPage } = useModelPages(rows.length, [selection, metric, lens, hostingMode].join());

  useEffect(() => {
    const region = scrollRegion.current!;
    const table = region.querySelector('table')!;
    const observer = new ResizeObserver(() => setFits(table.offsetWidth <= region.clientWidth));
    observer.observe(region);
    observer.observe(table);
    return () => observer.disconnect();
  }, []);

  const extraMetrics = new Set(benchmarks);
  const extraCosts = new Set<CostLens>();
  for (const { key } of limits) {
    if (isBenchmark(key)) extraMetrics.add(key);
    if (isCost(key)) extraCosts.add(key);
  }
  extraMetrics.delete(metric);
  extraCosts.delete(lens);
  const matches = new Set(rows.map(row => row.model.id));
  const frontier = computeParetoFrontier(reference.filter(p => matches.has(p.model.id)));
  const paretoIds = new Set(frontier.filter(p => p.onPareto).map(p => p.model.id));

  function sortBy(key: SortKey) {
    if (key === 'tharum' || isBenchmark(key) || isCost(key)) scrollRegion.current?.scrollTo(0, 0);
    setOrder(key === order.key ? { key, ascending: !order.ascending } : defaultOrder(key));
    if (isBenchmark(key) && key !== metric) onChange({ ...value, metric: key });
    if (isCost(key) && key !== lens) onChange({ ...value, lens: key });
    firstPage();
  }

  function changeSettings(next: Settings) {
    if (next === defaults) {
      setOrder(defaultOrder('tharum'));
      setLimits([]);
    } else if (isBenchmark(order.key) && next.metric !== metric) {
      setOrder(defaultOrder(next.metric));
    } else if (isCost(order.key) && next.lens !== lens) {
      setOrder(defaultOrder(next.lens));
    }
    onChange(next);
    firstPage();
  }

  const visible = rows.slice(start, end);

  function header(key: SortKey, label: string, unit?: string, title?: string) {
    const active = order.key === key;
    return (
      <th key={key} className={key === 'country' ? 'country' : undefined} scope="col" aria-sort={active ? (order.ascending ? 'ascending' : 'descending') : undefined}>
        <button type="button" onClick={() => sortBy(key)} title={title}>
          {label}{active && <span aria-hidden="true">{order.ascending ? ' ↑' : ' ↓'}</span>}
          {unit && <small>{unit}</small>}
        </button>
      </th>
    );
  }

  function benchmarkHeader(key: IntelligenceMetric) {
    return header(key, benchmarkNames[key], undefined, INTELLIGENCE_METRICS[key].label + ' · ' + INTELLIGENCE_METRICS[key].description);
  }

  function costHeader(key: CostLens) {
    const cost = COST_LENSES[key];
    return header(key, cost.shortLabel, cost.unit, cost.label);
  }

  function costCell(row: typeof rows[number], key: CostLens) {
    return (
      <td key={key}>
        {row.noHost ? <small>Direct only</small> : <>
          {key === 'reasoning' && row.estimated && '~'}{formatUsd(row[key])}
        </>}
      </td>
    );
  }

  const customOrder = order.key !== 'tharum' || !order.ascending;
  const showLensRank = isCost(order.key) || isBenchmark(order.key);
  return (
    <section id="comparison-table" className="block">
      <div className="intro">
        <div>
          <p className="section-label"><span>//</span>Models</p>
          <h1 aria-live="polite">{rows.length} {rows.length === 1 ? 'model' : 'models'}.</h1>
        </div>
        <RankingControls order={order} onSort={sortBy} preferred={[metric, lens]} limits={limits} onLimits={setLimits} />
      </div>
      <Filters value={value} onChange={changeSettings} canReset={customOrder || limits.length > 0} />
      <LensLimits limits={limits} onLimits={setLimits} />
      <div className="models-table">
        <div className="model-table-tools">
          <details className="value-help">
            <summary>How Tharum rank works</summary>
            <p>
              Rank #1 is closest to the top left of Frontier. We give {INTELLIGENCE_METRICS[metric].shortLabel} and
              {' '}{COST_LENSES[lens].shortLabel.toLowerCase()} equal weight, using a logarithmic scale for cost.
            </p>
            <p>
              We rank all models with both measurements for the selected hosting. Ties share a rank.
              Filters keep each model’s Tharum rank. Choose a single benchmark or cost to rank the matching models by that measure.
            </p>
          </details>
          {controls}
          {!fits && rows.length > 0 && <p className="scroll-hint">More columns ↔</p>}
        </div>
        {!rows.length && <div className="empty" role="status">
          <p>No models match your filters.</p>
          <button className="underline" onClick={() => changeSettings(defaults)}>Reset filters</button>
        </div>}
        <div hidden={!rows.length} ref={scrollRegion} className={fits ? 'models-scroll fits' : 'models-scroll'} role="region"
          tabIndex={fits ? undefined : 0} aria-label="Model comparison">
          <table aria-label="Compare benchmark scores and prices">
            <thead>
              <tr>
                {header('name', 'Model', 'Lab · Variant')}
                {header('tharum', 'Tharum rank', undefined, 'Performance and cost weighted equally')}
                {benchmarkHeader(metric)}
                {costHeader(lens)}
                {Array.from(extraCosts, costHeader)}
                {header('country', 'Region', 'License')}
                {header('input', 'Input', '/ 1M', 'Input price per million tokens')}
                {header('output', 'Output', '/ 1M', 'Output price per million tokens')}
                {header('cache', 'Cache', '/ 1M', 'Cached input price per million tokens')}
                {Array.from(extraMetrics, benchmarkHeader)}
                {header('speed', 'Speed', 'tokens/s')}
                {header('context', 'Context')}
                {header('verified', 'Checked')}
              </tr>
            </thead>
            <tbody>
              {visible.map(row => {
                const { model, rank, tharum, noHost, input, output, cache, speed, verified } = row;
                const verification = verificationPresentation(model.verificationStatus);
                return (
                  <tr key={model.id} onClick={() => onSelectModel(model)}>
                    <th scope="row">
                      <button type="button" aria-haspopup="dialog">
                        {showLensRank && rank !== undefined && <span className="row-rank" title="Rank by the selected lens">#{rank}</span>}
                        {model.name}
                        {paretoIds.has(model.id) && (
                          <span className="pareto-mark" title="No cheaper model scores as high">Frontier</span>
                        )}
                        <small>{model.provider} · {model.variant}</small>
                        {model.verificationStatus !== 'independent' && <small title={verification.title}>{verification.label}</small>}
                      </button>
                    </th>
                    <td className="tharum-rank">{tharum === null ? '—' : '#' + tharum}</td>
                    <td>{formatScore(model.benchmarks[metric], metric)}</td>
                    {costCell(row, lens)}
                    {Array.from(extraCosts, key => costCell(row, key))}
                    <td className="country">
                      {model.country}
                      <small>{model.license === 'open-weights' ? 'Open weights' : 'Proprietary'}</small>
                    </td>
                    {noHost ? (
                      <td colSpan={3}><small>No US/EU host</small></td>
                    ) : (
                      <>
                        <td>{formatUsd(input)}</td>
                        <td>{formatUsd(output)}</td>
                        <td>{formatUsd(cache)}</td>
                      </>
                    )}
                    {Array.from(extraMetrics, key => <td key={key}>{formatScore(model.benchmarks[key], key)}</td>)}
                    <td>{speed ?? '—'}</td>
                    <td>{formatContext(model.contextWindow)}</td>
                    <td>
                      <time dateTime={verified} title={`${verification.title} Checked ${verified}.`}>{verified.slice(5)}</time>
                      {model.sources[0] && (
                        <a href={model.sources[0].url} target="_blank" rel="noopener noreferrer"
                          onClick={event => event.stopPropagation()} aria-label={`Open primary source for ${model.name}`}>
                          source
                        </a>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {rows.length > 0 && <p className="fine">
        — No published value.{rows.some(row => row.estimated) && (lens === 'reasoning' || extraCosts.has('reasoning')) && ' ~ Estimated from US/EU rates.'} Prices in USD.
      </p>}
    </section>
  );
}
