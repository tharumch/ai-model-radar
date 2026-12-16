import { useMemo, useState } from 'react';
import type { CostLens, HostingMode, IntelligenceMetric, ModelEntry } from '../types';
import {
  COST_LENSES,
  INTELLIGENCE_METRICS,
  REGION_STYLE,
  formatScore,
  formatUsd,
  getActivePriceTier,
  type PlottedPoint,
} from '../utils/metrics';

interface ScatterPlotProps {
  points: PlottedPoint[];
  lens: CostLens;
  metric: IntelligenceMetric;
  hostingMode: HostingMode;
  showPareto: boolean;
  darkMode: boolean;
  selectedModelId: string | null;
  onSelectModel: (model: ModelEntry) => void;
}

const CHART_W = 920;
const CHART_H = 500;
const PAD = { top: 34, right: 34, bottom: 56, left: 66 };
const PLOT_W = CHART_W - PAD.left - PAD.right;
const PLOT_H = CHART_H - PAD.top - PAD.bottom;

function buildLogTicks(minVal: number, maxVal: number): number[] {
  const candidates = [
    0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100,
  ];
  const ticks = candidates.filter((v) => v >= minVal * 0.99 && v <= maxVal * 1.01);
  if (ticks.length >= 3) return ticks;
  return [minVal, Math.sqrt(minVal * maxVal), maxVal];
}

function buildLinearTicks(minVal: number, maxVal: number, count = 5): number[] {
  const span = maxVal - minVal;
  if (span <= 0) return [minVal];
  const rawStep = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const step = (norm <= 1.5 ? 1 : norm <= 3 ? 2 : norm <= 7 ? 5 : 10) * mag;
  const start = Math.ceil(minVal / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= maxVal + step * 0.001; v += step) {
    ticks.push(Number(v.toFixed(4)));
  }
  return ticks;
}

export function ScatterPlot({
  points,
  lens,
  metric,
  hostingMode,
  showPareto,
  darkMode,
  selectedModelId,
  onSelectModel,
}: ScatterPlotProps) {
  const [hovered, setHovered] = useState<PlottedPoint | null>(null);

  const lensMeta = COST_LENSES[lens];
  const metricMeta = INTELLIGENCE_METRICS[metric];

  const { minX, maxX, minY, maxY, xTicks, yTicks, paretoSorted } = useMemo(() => {
    if (points.length === 0) {
      return {
        minX: 0.05,
        maxX: 30,
        minY: 20,
        maxY: 70,
        xTicks: [0.1, 1, 10],
        yTicks: [20, 35, 50, 65],
        paretoSorted: [] as PlottedPoint[],
      };
    }

    const costs = points.map((p) => p.cost);
    const scores = points.map((p) => p.score);

    const rawMinX = Math.max(0.002, Math.min(...costs));
    const rawMaxX = Math.max(...costs);
    const padMinX = rawMinX * 0.72;
    const padMaxX = rawMaxX * 1.38;

    const rawMinY = Math.min(...scores);
    const rawMaxY = Math.max(...scores);
    const ySpan = Math.max(5, rawMaxY - rawMinY);
    const padMinY = Math.max(0, rawMinY - ySpan * 0.14);
    const padMaxY = rawMaxY + ySpan * 0.12;

    const pareto = points
      .filter((p) => p.onPareto)
      .sort((a, b) => a.cost - b.cost);

    return {
      minX: padMinX,
      maxX: padMaxX,
      minY: padMinY,
      maxY: padMaxY,
      xTicks: buildLogTicks(padMinX, padMaxX),
      yTicks: buildLinearTicks(padMinY, padMaxY, 5),
      paretoSorted: pareto,
    };
  }, [points]);

  const toX = (cost: number) => {
    const logMin = Math.log10(minX);
    const logMax = Math.log10(maxX);
    const ratio = (Math.log10(Math.max(cost, minX)) - logMin) / (logMax - logMin || 1);
    return PAD.left + ratio * PLOT_W;
  };

  const toY = (score: number) => {
    const ratio = (score - minY) / (maxY - minY || 1);
    return PAD.top + PLOT_H - ratio * PLOT_H;
  };

  // Compute collision-free labels prioritizing Pareto models, top scorers, and top Eastern/EU models
  // Seed placed obstacles with every data point's bounding box so labels never cover a marker dot.
  const labeledIds = useMemo(() => {
    const placed: Array<{ x: number; y: number; w: number; h: number }> = points.map((pt) => {
      const cx = toX(pt.cost);
      const cy = toY(pt.score);
      return { x: cx - 10, y: cy - 10, w: 20, h: 20 };
    });
    const chosen = new Map<string, { dx: number; dy: number; anchor: 'start' | 'end' }>();

    const prioritized = [...points].sort((a, b) => {
      if (a.onPareto !== b.onPareto) return a.onPareto ? -1 : 1;
      if (a.model.region === 'Europe' && b.model.region !== 'Europe') return -1;
      return b.score - a.score;
    });

    for (const pt of prioritized) {
      const cx = toX(pt.cost);
      const cy = toY(pt.score);
      const labelW = Math.min(138, pt.model.name.length * 6.8 + 14);
      const labelH = 16;

      const candidateOffsets: Array<{ dx: number; dy: number; anchor: 'start' | 'end' }> = [
        { dx: 12, dy: -9, anchor: 'start' },
        { dx: 12, dy: 15, anchor: 'start' },
        { dx: -12, dy: -9, anchor: 'end' },
        { dx: -12, dy: 15, anchor: 'end' },
        { dx: 12, dy: 4, anchor: 'start' },
        { dx: -12, dy: 4, anchor: 'end' },
        { dx: 0, dy: -16, anchor: 'start' },
        { dx: 0, dy: 24, anchor: 'start' },
      ];

      for (const off of candidateOffsets) {
        const boxX = off.anchor === 'start' ? cx + off.dx : cx + off.dx - labelW;
        const boxY = cy + off.dy - 12;
        if (boxX < PAD.left + 4 || boxX + labelW > CHART_W - 8) continue;
        if (boxY < PAD.top - 4 || boxY + labelH > PAD.top + PLOT_H + 4) continue;

        const collides = placed.some(
          (b) =>
            boxX < b.x + b.w + 3 &&
            boxX + labelW + 3 > b.x &&
            boxY < b.y + b.h + 2 &&
            boxY + labelH + 2 > b.y
        );
        if (!collides) {
          placed.push({ x: boxX, y: boxY, w: labelW, h: labelH });
          chosen.set(pt.model.id, off);
          break;
        }
      }
    }

    return chosen;
  }, [points, minX, maxX, minY, maxY]);

  const paretoPath = useMemo(() => {
    if (paretoSorted.length < 2) return '';
    return paretoSorted
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(pt.cost).toFixed(1)} ${toY(pt.score).toFixed(1)}`)
      .join(' ');
  }, [paretoSorted, minX, maxX, minY, maxY]);

  if (points.length === 0) {
    return (
      <div className="flex h-80 items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <div>
          <p className="text-base font-medium">No models match the active filters and benchmark.</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Try switching back to Official Direct API, selecting All Regions, or choosing AA Intelligence Index.
          </p>
        </div>
      </div>
    );
  }

  const gridStroke = darkMode ? '#1e293b' : '#e2e8f0';
  const axisText = darkMode ? '#94a3b8' : '#475569';
  const labelText = darkMode ? '#e2e8f0' : '#1e293b';
  const surfaceFill = darkMode ? '#0f172a' : '#ffffff';

  return (
    <div className="relative rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      {/* Legend strip */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 text-xs dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-semibold text-slate-700 dark:text-slate-200">Region &amp; Shape:</span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <circle cx="6" cy="6" r="4.5" fill={darkMode ? '#60A5FA' : '#1D4ED8'} />
            </svg>
            United States
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <polygon points="6,1 11,6 6,11 1,6" fill={darkMode ? '#F87171' : '#DC2626'} />
            </svg>
            China / East Asia
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <polygon points="6,1.2 11,10.5 1,10.5" fill={darkMode ? '#34D399' : '#047857'} />
            </svg>
            Europe
          </span>
          <span className="hidden h-3.5 w-px bg-slate-200 sm:inline-block dark:bg-slate-700" />
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <circle cx="6" cy="6" r="4" fill={darkMode ? '#94a3b8' : '#475569'} />
            </svg>
            Proprietary
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <circle
                cx="6"
                cy="6"
                r="4"
                fill={surfaceFill}
                stroke={darkMode ? '#cbd5e1' : '#334155'}
                strokeWidth="2.2"
              />
            </svg>
            Open-Weights
          </span>
          {showPareto && (
            <span className="inline-flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-400">
              <svg width="18" height="8" viewBox="0 0 18 8" aria-hidden="true">
                <line
                  x1="0"
                  y1="4"
                  x2="18"
                  y2="4"
                  stroke="#D97706"
                  strokeWidth="2.2"
                  strokeDasharray="4 2"
                />
              </svg>
              Pareto Frontier (Best Value)
            </span>
          )}
        </div>
        <div className="text-slate-500 dark:text-slate-400">
          Click any model for full breakdown &amp; sources
        </div>
      </div>

      {/* Responsive SVG Canvas */}
      <div className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          className="h-auto min-w-[640px] w-full select-none"
          role="img"
          aria-label={`Scatter plot of ${metricMeta.label} versus ${lensMeta.label}`}
        >
          {/* Upper-left value quadrant hint */}
          <rect
            x={PAD.left}
            y={PAD.top}
            width={PLOT_W * 0.38}
            height={PLOT_H * 0.34}
            fill={darkMode ? 'rgba(217, 119, 6, 0.05)' : 'rgba(217, 119, 6, 0.045)'}
            rx={4}
          />
          <text
            x={PAD.left + 10}
            y={PAD.top + 18}
            fill={darkMode ? '#fbbf24' : '#b45309'}
            fontSize="11"
            fontWeight="600"
          >
            SMARTER + CHEAPER (BEST VALUE)
          </text>

          {/* Horizontal gridlines + Y ticks */}
          {yTicks.map((val) => {
            const y = toY(val);
            return (
              <g key={`y-${val}`}>
                <line
                  x1={PAD.left}
                  y1={y}
                  x2={PAD.left + PLOT_W}
                  y2={y}
                  stroke={gridStroke}
                  strokeWidth="1"
                />
                <text
                  x={PAD.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  fill={axisText}
                  fontSize="11"
                  className="font-mono-num"
                >
                  {metric === 'arenaText'
                    ? Math.round(val)
                    : metric === 'frontierCode' || metric === 'hleDiamond'
                      ? `${val}%`
                      : val}
                </text>
              </g>
            );
          })}

          {/* Vertical log gridlines + X ticks */}
          {xTicks.map((val) => {
            const x = toX(val);
            return (
              <g key={`x-${val}`}>
                <line
                  x1={x}
                  y1={PAD.top}
                  x2={x}
                  y2={PAD.top + PLOT_H}
                  stroke={gridStroke}
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <text
                  x={x}
                  y={PAD.top + PLOT_H + 18}
                  textAnchor="middle"
                  fill={axisText}
                  fontSize="11"
                  className="font-mono-num"
                >
                  {formatUsd(val)}
                </text>
              </g>
            );
          })}

          {/* Axes frame */}
          <line
            x1={PAD.left}
            y1={PAD.top}
            x2={PAD.left}
            y2={PAD.top + PLOT_H}
            stroke={darkMode ? '#334155' : '#cbd5e1'}
            strokeWidth="1.2"
          />
          <line
            x1={PAD.left}
            y1={PAD.top + PLOT_H}
            x2={PAD.left + PLOT_W}
            y2={PAD.top + PLOT_H}
            stroke={darkMode ? '#334155' : '#cbd5e1'}
            strokeWidth="1.2"
          />

          {/* Axis Labels */}
          <text
            x={PAD.left + PLOT_W / 2}
            y={CHART_H - 12}
            textAnchor="middle"
            fill={axisText}
            fontSize="12"
            fontWeight="600"
          >
            {lensMeta.axisLabel}
          </text>
          <text
            x={18}
            y={PAD.top + PLOT_H / 2}
            textAnchor="middle"
            fill={axisText}
            fontSize="12"
            fontWeight="600"
            transform={`rotate(-90 18 ${PAD.top + PLOT_H / 2})`}
          >
            {metricMeta.label}
          </text>

          {/* Pareto Frontier line */}
          {showPareto && paretoPath && (
            <path
              d={paretoPath}
              fill="none"
              stroke="#D97706"
              strokeWidth="2.4"
              strokeDasharray="6 3"
              opacity={0.9}
            />
          )}

          {/* Data Points */}
          {points.map((pt) => {
            const cx = toX(pt.cost);
            const cy = toY(pt.score);
            const regionStyle = REGION_STYLE[pt.model.region];
            const strokeColor = darkMode ? regionStyle.darkColor : regionStyle.color;
            const isOpen = pt.model.license === 'open-weights';
            const isHovered = hovered?.model.id === pt.model.id;
            const isSelected = selectedModelId === pt.model.id;
            const r = isHovered || isSelected ? 8 : pt.onPareto ? 6.8 : 5.8;
            const fill = isOpen ? surfaceFill : strokeColor;
            const labelOffset = labeledIds.get(pt.model.id);

            return (
              <g
                key={pt.model.id}
                className="cursor-pointer outline-none"
                tabIndex={0}
                role="button"
                aria-label={`${pt.model.name} (${pt.model.provider}): ${formatScore(
                  pt.score,
                  metric
                )}, cost ${formatUsd(pt.cost)} ${lensMeta.unit}`}
                onMouseEnter={() => setHovered(pt)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(pt)}
                onBlur={() => setHovered(null)}
                onClick={() => onSelectModel(pt.model)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectModel(pt.model);
                  }
                }}
              >
                {/* Halo ring for Pareto / Hover / Selected */}
                {(isHovered || isSelected || (showPareto && pt.onPareto)) && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r + 4.5}
                    fill="none"
                    stroke={isHovered || isSelected ? strokeColor : '#D97706'}
                    strokeWidth={isHovered || isSelected ? 2 : 1.4}
                    opacity={isHovered || isSelected ? 0.55 : 0.45}
                  />
                )}

                {/* Region-distinct marker shape */}
                {regionStyle.shape === 'circle' && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill={fill}
                    stroke={strokeColor}
                    strokeWidth={isOpen ? 2.5 : 1.5}
                  />
                )}
                {regionStyle.shape === 'diamond' && (
                  <polygon
                    points={`${cx},${cy - r - 1.2} ${cx + r + 1.2},${cy} ${cx},${cy + r + 1.2} ${cx - r - 1.2},${cy}`}
                    fill={fill}
                    stroke={strokeColor}
                    strokeWidth={isOpen ? 2.5 : 1.5}
                  />
                )}
                {regionStyle.shape === 'triangle' && (
                  <polygon
                    points={`${cx},${cy - r - 1.6} ${cx + r + 1.5},${cy + r + 0.6} ${cx - r - 1.5},${cy + r + 0.6}`}
                    fill={fill}
                    stroke={strokeColor}
                    strokeWidth={isOpen ? 2.5 : 1.5}
                  />
                )}

                {/* Non-overlapping label */}
                {labelOffset && (
                  <text
                    x={cx + labelOffset.dx}
                    y={cy + labelOffset.dy}
                    textAnchor={labelOffset.anchor}
                    fill={isHovered ? strokeColor : labelText}
                    fontSize={pt.onPareto ? '11.5' : '10.5'}
                    fontWeight={pt.onPareto || isHovered ? '600' : '400'}
                    className="pointer-events-none"
                  >
                    {pt.model.name}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Floating Tooltip */}
        {hovered && (() => {
          const cx = toX(hovered.cost);
          const cy = toY(hovered.score);
          const leftPct = (cx / CHART_W) * 100;
          const topPct = (cy / CHART_H) * 100;
          const alignRight = leftPct > 62;
          const placeAbove = topPct > 58;
          const tier = getActivePriceTier(hovered.model, hostingMode);

          return (
            <div
              className="pointer-events-none absolute z-20 w-72 rounded-lg border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95"
              style={{
                left: alignRight ? undefined : `calc(${leftPct}% + 14px)`,
                right: alignRight ? `calc(${100 - leftPct}% + 14px)` : undefined,
                top: placeAbove ? undefined : `calc(${topPct}% - 12px)`,
                bottom: placeAbove ? `calc(${100 - topPct}% + 14px)` : undefined,
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {hovered.model.name}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    {hovered.model.provider} · {hovered.model.country} · {hovered.model.variant}
                  </div>
                </div>
                {hovered.onPareto && (
                  <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">
                    Pareto
                  </span>
                )}
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-md bg-slate-50 p-2 dark:bg-slate-800/70">
                <div>
                  <div className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {metricMeta.shortLabel}
                  </div>
                  <div className="font-mono-num text-sm font-semibold text-slate-900 dark:text-white">
                    {formatScore(hovered.score, metric)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {lensMeta.shortLabel}
                  </div>
                  <div className="font-mono-num text-sm font-semibold text-blue-700 dark:text-blue-400">
                    {formatUsd(hovered.cost)}
                    <span className="ml-0.5 text-[10px] font-normal text-slate-500">
                      {lensMeta.unit}
                    </span>
                  </div>
                </div>
              </div>

              {tier && (
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>
                    In: <strong className="font-mono-num">{formatUsd(tier.input)}</strong>
                  </span>
                  <span>
                    Out: <strong className="font-mono-num">{formatUsd(tier.output)}</strong>
                  </span>
                  <span>
                    Cache:{' '}
                    <strong className="font-mono-num">
                      {tier.cachedInput !== null ? formatUsd(tier.cachedInput) : '—'}
                    </strong>
                  </span>
                </div>
              )}

              {hovered.model.reasoning.outputTokensPerTaskK !== null && (
                <div className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                  Measured output/task:{' '}
                  <strong className="font-mono-num">
                    {hovered.model.reasoning.outputTokensPerTaskK}k
                  </strong>{' '}
                  ({hovered.model.reasoning.reasoningSharePct}% hidden thinking)
                </div>
              )}

              {hovered.scaledForWesternHost && (
                <div className="mt-1 text-[10px] text-amber-700 dark:text-amber-400">
                  Task cost scaled proportionally for US/EU-hosted endpoint rate.
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* Caption */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>
          Source: Artificial Analysis Intelligence Index v5.0.2, LiveBench 2.0, LMArena &amp; official provider pricing schedules.
        </span>
        <span>
          Showing <strong className="font-mono-num text-slate-700 dark:text-slate-200">{points.length}</strong>{' '}
          verified models · Log-scale cost axis
        </span>
      </div>
    </div>
  );
}
