import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, ArrowUpLeft } from 'lucide-react';
import type { IntelligenceMetric, ModelEntry, Region } from '../types';
import { COST_LENSES, INTELLIGENCE_METRICS, REGION_STYLE, findCostlyLead, formatScore, formatUsd, type PlottedPoint } from '../utils/metrics';
import { Modal } from './Modal';
import { ModelIcon } from './ModelIcon';
import { shortName } from './RadarMetric';
import { AxisPicker, FrontierHeader } from './FrontierControls';
import { defaults, type Settings } from './Filters';
import './ScatterPlot.css';

interface ScatterPlotProps {
  points: PlottedPoint[];
  settings: Settings;
  onChange: (value: Settings) => void;
  count: number;
  scored: number;
  total: number;
  showFrontier: boolean;
  onToggle: () => void;
  onSelectModel: (model: ModelEntry) => void;
  research: ReactNode;
}

function useChartSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 700, height: 420 });
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setSize({ width, height });
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return { ref, ...size };
}

function Marker({ region, r, hollow = false }: { region: Region; r: number; hollow?: boolean }) {
  const { shape, color } = REGION_STYLE[region];
  const style = { fill: hollow ? 'var(--bg)' : color, stroke: color, strokeWidth: hollow ? 2 : 1 };
  if (shape === 'diamond') return <rect x={-r * .82} y={-r * .82} width={r * 1.64} height={r * 1.64} {...style} transform="rotate(45)" />;
  if (shape === 'triangle') return <path d={`M0 ${-r * 1.28} L${r * 1.23} ${r} H${-r * 1.23} Z`} {...style} />;
  return <circle r={r} {...style} />;
}

// Generate whole log intervals and thin the ticks on small screens.
function costTicks(min: number, max: number, width: number) {
  const ticks: number[] = [];
  for (let power = Math.floor(Math.log10(min)); power <= Math.ceil(Math.log10(max)); power++) {
    for (const n of [1, 2, 5]) {
      const price = n * 10 ** power;
      if (price >= min && price <= max) ticks.push(price);
    }
  }
  if (ticks.length < 3) return [min, Math.sqrt(min * max), max];
  const capacity = Math.max(3, Math.floor(width / 57));
  const decades = ticks.filter(t => Number.isInteger(Math.log10(t)));
  if (ticks.length > capacity && decades.length >= 3) return decades;
  const step = Math.ceil(ticks.length / capacity);
  return ticks.filter((_, index) => index % step === 0);
}

function chartLayout(points: PlottedPoint[], width: number, height: number, metric: IntelligenceMetric) {
  const narrow = width < 520;
  const left = metric === 'aaIndex' || metric === 'liveBench' ? (narrow ? 26 : 34) : narrow ? 37 : 46;
  const right = width - (narrow ? 14 : 22);
  const top = 16;
  const bottom = height - 32;
  const costs = points.map(p => p.cost);
  const scores = points.map(p => p.score);
  const minX = Math.min(...costs) / (narrow ? 1.7 : 1.4);
  const maxX = Math.max(...costs) * (narrow ? 1.7 : 1.4);
  const low = Math.min(...scores);
  const high = Math.max(...scores);
  const span = Math.max(5, high - low);
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find(v => span / v <= 6) ?? 1000;
  const minY = Math.max(0, Math.floor((low - span * .06) / step) * step);
  const maxY = Math.ceil((high + span * .09) / step) * step;
  const x = (cost: number) => left + Math.log(cost / minX) / Math.log(maxX / minX) * (right - left);
  const y = (score: number) => bottom - (score - minY) / (maxY - minY) * (bottom - top);
  const xTicks = costTicks(minX, maxX, right - left)
    .filter(t => x(t) > 18 && x(t) < width - 17);
  const yTicks = Array.from({ length: 1 + (maxY - minY) / step }, (_, i) => minY + i * step);
  const dots = points.map(p => ({ ...p, x: x(p.cost), y: y(p.score) }));
  const frontier = dots.filter(p => p.onPareto).sort((a, b) => a.cost - b.cost);
  const line = frontier.map(p => `${p.x},${p.y}`).join(' ');
  const guide = { left, top, right: left + (narrow ? 132 : 188), bottom: top + (narrow ? 60 : 90) };
  const roomForGuide = dots.every(p => p.x > guide.right + 12 || p.y > guide.bottom + 12);

  // Keep labels sparse. Reserve the markers and line first so no label covers either.
  const labels = new Map<string, { x: number; y: number; name: string }>();
  const obstacles = dots.map(p => ({ left: p.x - 11, right: p.x + 11, top: p.y - 11, bottom: p.y + 11 }));
  if (roomForGuide) obstacles.push(guide);
  for (let i = 1; i < frontier.length; i++) {
    const a = frontier[i - 1], b = frontier[i];
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 8);
    for (let j = 1; j < n; j++) {
      const px = a.x + (b.x - a.x) * j / n, py = a.y + (b.y - a.y) * j / n;
      obstacles.push({ left: px - 3, right: px + 3, top: py - 3, bottom: py + 3 });
    }
  }
  const ranked = [...dots].sort((a, b) => b.score - a.score);
  const byRegion = Object.keys(REGION_STYLE).map(r => ranked.find(p => p.model.region === r));
  const candidates = new Set([ranked[0], ranked[1], frontier[0], ...frontier.slice().reverse(), ...byRegion, ...ranked]);
  const limit = narrow ? 5 : width < 900 ? 9 : 14;
  for (const p of candidates) {
    if (!p || labels.size >= limit) continue;
    const name = width < 900 ? shortName(p.model) : p.model.name;
    const w = name.length * (narrow ? 6.8 : 7.7) + 8;
    for (const [dx, dy] of [[0, -20], [-w/2 - 14, 0], [w/2 + 14, 0], [0, 21], [-w/2, -20], [w/2, -20]]) {
      const cx = Math.max(left + w/2, Math.min(right - w/2 + 6, p.x + dx));
      const cy = p.y + dy;
      if (cy < 9 || cy + 10 > bottom || cx + w/2 > width) continue;
      if (obstacles.some(b => cx + w/2 > b.left && cx - w/2 < b.right && cy + 9 > b.top && cy - 9 < b.bottom)) continue;
      labels.set(p.model.id, { x: cx, y: cy, name });
      obstacles.push({ left: cx - w/2, right: cx + w/2, top: cy - 13, bottom: cy + 13 });
      break;
    }
  }

  return { x, y, left, right, bottom, top, xTicks, yTicks, dots, frontier, line, labels, narrow, roomForGuide };
}

function price(point: PlottedPoint) {
  return (point.scaledForWesternHost ? '~' : '') + formatUsd(point.cost);
}

function Plot({ points, settings: { metric, lens }, showFrontier, onSelectModel }: ScatterPlotProps) {
  const { ref, width, height } = useChartSize();
  const [hover, setHover] = useState<string>();
  const [cluster, setCluster] = useState<PlottedPoint[]>([]);
  const { x, y, left, right, bottom, top, xTicks, yTicks, dots, frontier, line, labels, narrow, roomForGuide } = chartLayout(points, width, height, metric);
  const active = dots.find(p => p.model.id === hover);
  const scoreLabel = INTELLIGENCE_METRICS[metric].shortLabel;
  const cost = COST_LENSES[lens];

  // A shared tooltip keeps near-identical results legible at their true coordinates.
  function neighbours(point: typeof dots[number]) {
    return dots.filter(p => Math.hypot(p.x - point.x, p.y - point.y) < (narrow ? 16 : 13));
  }
  const group = active ? neighbours(active) : [];
  const toolWidth = Math.min(group.length > 1 ? 295 : 248, width - 6);
  const tickSuffix = metric === 'frontierCode' || metric === 'hleDiamond' ? '%' : '';
  function measures(p: PlottedPoint) {
    return (
      <>
        <span>{shortName(p.model)}</span>
        <span>{formatScore(p.score, metric)}</span>
        <span>{price(p)}</span>
      </>
    );
  }
  return (
    <>
      {!roomForGuide && <div className="ideal fallback"><ArrowUpLeft size={18} />Higher score, lower cost</div>}
      <div className="plot" ref={ref}>
        <svg width="100%" height="100%" role="group" aria-label={`${scoreLabel} by ${cost.label}, logarithmic price scale`}>
          <defs>
            <radialGradient id="target" cx="0" cy="0" r="1">
              <stop stopColor="var(--ink)" stopOpacity=".105" />
              <stop offset="1" stopColor="var(--ink)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect x={left} y={top} width={(right - left) * .65} height={(bottom - top) * .77} fill="url(#target)" />
          <g className="grid" aria-hidden="true">
            {yTicks.map(t => (
              <g key={t}>
                <line x1={left} x2={right} y1={y(t)} y2={y(t)} />
                <text x={left - 10} y={y(t) + 4} textAnchor="end">{t}{tickSuffix}</text>
              </g>
            ))}
            {xTicks.map(t => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={top} y2={bottom} strokeDasharray="3 5" />
                <text x={x(t)} y={bottom + 21} textAnchor="middle">${Number(t.toPrecision(3))}</text>
              </g>
            ))}
          </g>
          {showFrontier && frontier.length > 1 && (
            <g aria-hidden="true">
              <polyline points={line} fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="5 5" />
            </g>
          )}
          {active && (
            <path d={`M${left},${active.y} H${active.x} V${bottom}`} fill="none" stroke="var(--copy)" strokeDasharray="2 4" />
          )}
          {dots.map(p => {
            const { model } = p;
            const label = labels.get(model.id);
            const color = REGION_STYLE[model.region].color;
            const r = narrow ? 4.5 : 5.7;
            // Avoid intercepting a tap on an adjacent marker.
            const radius = Math.min(13, ...dots.filter(other => other !== p).map(other =>
              Math.max(r, Math.hypot(other.x - p.x, other.y - p.y) / 2)
            ));
            const highlighted = active === p;
            return (
              <g key={model.id} className="point" tabIndex={0} role="button"
                aria-haspopup="dialog" aria-label={`${model.name}, ${scoreLabel} ${formatScore(p.score, metric)}, ${price(p)} ${cost.unit}`}
                onMouseEnter={() => setHover(model.id)} onMouseLeave={() => setHover(undefined)}
                onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setHover(model.id); }} onBlur={() => setHover(undefined)}
                onClick={event => {
                  setHover(undefined);
                  const nearby = neighbours(p);
                  if (event.detail && nearby.length > 1 && !(event.target instanceof SVGTextElement)) setCluster(nearby);
                  else onSelectModel(model);
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setHover(undefined);
                    onSelectModel(model);
                  }
                  if (e.key === 'Escape') setHover(undefined);
                }}>
                <g transform={`translate(${p.x} ${p.y})`}>
                  <circle r={radius} fill="transparent" />
                  {((showFrontier && p.onPareto) || highlighted) && (
                    <circle pointerEvents="none" r={r + 5} fill={color} fillOpacity=".15"
                      stroke={color} strokeOpacity={highlighted ? 1 : .3} />
                  )}
                  <Marker region={model.region} hollow={model.license === 'open-weights'} r={r} />
                </g>
                {label && (
                  <text className="point-name" x={label.x} y={label.y + 4} textAnchor="middle"
                    fontSize={narrow ? 11.5 : 14} data-frontier={p.onPareto || highlighted}>{label.name}</text>
                )}
              </g>
            );
          })}
        </svg>
        {roomForGuide && <div className="ideal" style={{ left, top }}><ArrowUpLeft strokeWidth={1.4} /><span>Higher score<br />Lower cost</span></div>}
        {active && (
          <div className="tooltip" aria-hidden="true" style={{
            width: toolWidth, left: Math.max(3, Math.min(width - toolWidth - 3, active.x - toolWidth/2)),
            top: active.y > height / 2 ? active.y - 18 : active.y + 18,
            transform: active.y > height / 2 ? 'translateY(-100%)' : undefined,
          }}>
            {group.length > 1 ? (
              <>
                <p>{scoreLabel} · USD {cost.unit}</p>
                {group.map(p => <div className="nearby" key={p.model.id}>{measures(p)}</div>)}
              </>
            ) : (
              <>
                <strong><ModelIcon model={active.model} />{active.model.name}</strong>
                <p>{active.model.country} · {active.model.variant}{active.onPareto && ' · Frontier'}</p>
                <div>{scoreLabel}<b>{formatScore(active.score, metric)}</b></div>
                <div>{cost.shortLabel}<b>{price(active)} {cost.unit}</b></div>
                {active.scaledForWesternHost && <p>Estimated from US/EU rates.</p>}
              </>
            )}
          </div>
        )}
      </div>
      {cluster.length > 1 && (
        <Modal title="Nearby models." onClose={() => setCluster([])}>
          <div className="nearby-list">
            <p>{scoreLabel} · USD {cost.unit}</p>
            {cluster.map(p => (
              <button className="nearby" key={p.model.id} onClick={() => {
                setCluster([]);
                onSelectModel(p.model);
              }}>{measures(p)}</button>
            ))}
          </div>
        </Modal>
    )}
    </>
  );
}

export function ScatterPlot(props: ScatterPlotProps) {
  const { points, settings, onChange, showFrontier, onToggle, count, scored, total, research } = props;
  const { metric, hostingMode } = settings;
  const lead = findCostlyLead(points);
  const percent = metric === 'frontierCode' || metric === 'hleDiamond';
  const gapUnit = percent ? 'percentage point' : metric.startsWith('arena') ? 'Elo point' : 'point';
  const visibleRegions = (Object.keys(REGION_STYLE) as Region[]).filter(r => points.some(p => p.model.region === r));

  return (
    <section id="frontier-chart" className="frontier">
      <FrontierHeader value={settings} onChange={onChange} shown={points.length} total={total} research={research} />
      <div className="plot-tools">
        <AxisPicker axis="y" value={settings} onChange={onChange} />
        {points.length > 0 && (
          <>
            <div className="regions">
              {visibleRegions.map(region => (
                <span key={region}>
                  <svg viewBox="-7 -7 14 14" width="13" height="13" aria-hidden="true"><Marker region={region} r={4.6} /></svg>
                  {region === 'US' ? 'US' : REGION_STYLE[region].label}
                </span>
              ))}
              {points.some(p => p.model.license === 'open-weights') && (
                <span><svg viewBox="-7 -7 14 14" width="13" height="13" aria-hidden="true"><Marker region="US" r={4.6} hollow /></svg>Open weights</span>
              )}
            </div>
            <button className="frontier-switch" role="switch" aria-checked={showFrontier} onClick={onToggle}>
              <span>Frontier</span><i />
            </button>
          </>
        )}
      </div>
      {points.length ? <Plot {...props} /> : (
        <div className="empty" role="status">
          <p>{count ? 'No models with both a score and a price for this selection.' : 'No models match your filters.'}</p>
          <button className="underline" onClick={() => onChange(defaults)}>Reset filters</button>
        </div>
      )}
      <div className="plot-bottom">
        <AxisPicker axis="x" value={settings} onChange={onChange} />
        <span>Log scale</span>
      </div>
      <div className="plot-footer">
        <div>
          {lead && <p><b>{lead.peer.model.name}</b> costs <strong>{lead.savings}% less</strong> than {lead.leader.model.name}
            {lead.gap === 0 ? ' at the same score.' : ` and trails by ${Number(lead.gap.toFixed(1))} ${gapUnit}${lead.gap === 1 ? '' : 's'}.`}</p>}
          {!lead && showFrontier && points.filter(p => p.onPareto).length > 1 &&
            <p>The dashed line connects the highest scores available at each budget.</p>}
          <div className="notices" role="status">
            {metric.startsWith('arena') && <span>Elo measures preference in blind votes.</span>}
            {count > scored && <span>{count - scored} without a {INTELLIGENCE_METRICS[metric].shortLabel} score.</span>}
            {scored > points.length && <span>{scored - points.length} without {hostingMode === 'direct' ? 'a price' : 'a verified US/EU price'}.</span>}
            {points.some(p => p.scaledForWesternHost) && <span>~ Estimated from US/EU rates.</span>}
          </div>
        </div>
        <a href="#comparison-table">Value ranking <ArrowRight size={16} /></a>
      </div>
    </section>
  );
}
