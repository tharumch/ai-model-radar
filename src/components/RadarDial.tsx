import { useId, useState } from 'react';
import type { CostLens, ModelEntry } from '../types';
import { COST_LENSES, formatUsd } from '../utils/metrics';
import { axes, readScore, shortName, RadarMetric, type Axis } from './RadarMetric';
import { ModelIcon } from './ModelIcon';
import './RadarDial.css';

type Point = [number, number];
const center: Point = [350, 258];
const radius = 183;
const priceCenter: Point = [315, 258];
const priceLabels = { reasoning: 'Per task', blended: '3:1 · 1M tokens', writing: '1:1 · 1M tokens', agentic: 'Est. / session' };

function polar(i: number, distance: number): Point {
  const angle = 2 * Math.PI * i / axes.length;
  return [center[0] + Math.sin(angle) * distance, center[1] - Math.cos(angle) * distance];
}

const grid = [1, 2, 3, 4, 5].map(n => axes.map((_, i) => polar(i, radius * n / 5)));
// Split the pentagon halfway between adjacent axes. The invisible targets stay
// fixed even when a model changes or has no result for the selected test.
const sectors = axes.map((_, i) => {
  const edge = (radius + 12) * Math.cos(Math.PI / axes.length);
  return [polar(i - .5, 22), polar(i - .5, edge), polar(i, radius + 12),
    polar(i + .5, edge), polar(i + .5, 22)].join(' ');
});

function profile(model: ModelEntry) {
  return axes.map(({ key }, i) => {
    const value = model.benchmarks[key];
    return value === null ? null : polar(i, radius * value / (key === 'arenaWebDev' ? 2000 : 100));
  });
}

function profilePath(points: (Point | null)[]) {
  if (points.every(Boolean)) return 'M' + points.join('L') + 'Z';

  // Leave missing results open. Draw an isolated measurement as a short tick.
  const n = points.length;
  return points.map((point, i) => {
    if (!point) return '';
    const next = points[(i + 1) % n];
    if (next) return 'M' + point + 'L' + next;
    if (points[(i + n - 1) % n]) return '';
    const angle = i * 2 * Math.PI / n;
    const dx = Math.cos(angle) * 7, dy = Math.sin(angle) * 7;
    return `M${point[0] - dx},${point[1] - dy}l${2 * dx},${2 * dy}`;
  }).join('');
}

// Only put prices inside the chart when every measured edge and isolated
// point clears the padded price area. Missing values are never treated as zero.
function hasPriceSpace(points: (Point | null)[]) {
  const [x, y] = priceCenter;
  return points.every((p, i) => {
    if (!p) return true;
    if (Math.abs(p[0] - x) < 72 && Math.abs(p[1] - y) < 62) return false;
    const q = points[(i + 1) % points.length];
    if (!q) return true;
    const dx = q[0] - p[0], dy = q[1] - p[1];
    return dx * (y - p[1]) - dy * (x - p[0]) > 62 * Math.abs(dx) + 72 * Math.abs(dy);
  });
}

interface DialProps {
  pair: ModelEntry[];
  highlighted: number | null;
  active: Axis | null;
  lens: CostLens;
  costs: (number | null)[];
  onAxis: (axis: Axis | null) => void;
  onHighlight: (index: number | null) => void;
  onSelectModel: (model: ModelEntry, axis: Axis | null) => void;
}

type Hint = { axis: Axis | null; model?: ModelEntry };

export function RadarDial({ pair, highlighted, active, lens, costs, onAxis, onHighlight, onSelectModel }: DialProps) {
  const id = useId();
  const profiles = pair.map(profile);
  const inset = profiles.every(hasPriceSpace);
  const [hint, setHint] = useState<Hint | null>(null);
  const [detail, setDetail] = useState<Axis | 'price' | null>(null);
  const max = costs.every(c => c !== null) ? Math.max(...costs) : 0;

  function focus(label: Hint | null) {
    onAxis(label?.axis ?? null);
    onHighlight(label?.model ? pair.indexOf(label.model) : null);
    setHint(label);
  }

  function clear() { focus(null); }
  function open(axis: Axis | null, model?: ModelEntry) {
    clear();
    if (model) onSelectModel(model, axis);
    else setDetail(axis ?? 'price');
  }

  function actions(axis: Axis | null, model?: ModelEntry) {
    const show = () => focus({ axis, model });
    return {
      'aria-haspopup': 'dialog' as const,
      'aria-describedby': hint && hint.axis === axis && hint.model === model ? id : undefined,
      onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType !== 'touch') show(); },
      onFocus: (e: React.FocusEvent) => { if (e.target.matches(':focus-visible')) show(); },
      onBlur: clear,
      onClick: () => open(axis, model),
    };
  }

  function tooltip(axis: Axis | null) {
    if (!hint || hint.axis !== axis) return null;
    const { model } = hint;
    return (
      <span role="tooltip" id={id} className="axis-tip">
        <b>{model?.name ?? axis?.name ?? COST_LENSES[lens].label}</b>
        {model ? model.provider + ' · ' + model.variant : axis?.info ?? COST_LENSES[lens].plainSummary}
      </span>
    );
  }

  return (
    <>
      <figure className="radar" data-inset={inset} data-long={pair.some(m => shortName(m).length > 6)} aria-label={`Compare ${pair.map(m => m.name).join(' and ')}`}
        onPointerLeave={clear} onKeyDown={e => { if (e.key === 'Escape') clear(); }}>
        <div className="radar-stage">
          <svg viewBox="0 0 700 500" aria-hidden="true">
            <defs>
              <radialGradient id={id + '-fade'}>
                <stop offset=".72" stopColor="black" /><stop offset="1" stopColor="white" />
              </radialGradient>
              <mask id={id + '-mask'} maskUnits="userSpaceOnUse" x="0" y="0" width="700" height="500">
                <rect width="700" height="500" fill="white" />
                <rect x={priceCenter[0]-122} y={priceCenter[1]-98} width="244" height="196" fill={`url(#${id}-fade)`} />
              </mask>
            </defs>
            <g className="radar-grid" mask={inset ? `url(#${id}-mask)` : undefined}
              stroke="currentColor" strokeOpacity=".26">
              {grid.map((ring, i) => <polygon key={i} points={ring.join(' ')} />)}
              {axes.map((axis, i) => (
                <path key={axis.key} d={`M${center}L${polar(i, radius)}`}
                  strokeOpacity={active === axis ? .75 : undefined} />
              ))}
            </g>
            {profiles.map((points, i) => (
              <path key={pair[i].id} className={'profile profile-' + i} d={profilePath(points)}
                fill={points.every(Boolean) ? 'currentColor' : 'none'} fillOpacity=".055"
                opacity={highlighted === null || highlighted === i ? 1 : .16} />
            ))}
            {axes.map((axis, i) => (
              <polygon key={axis.key} points={sectors[i]} fill="transparent" cursor="pointer"
                onPointerEnter={e => { if (e.pointerType !== 'touch') focus({ axis }); }}
                onPointerLeave={clear} onClick={() => open(axis)} />
            ))}
          </svg>
          {axes.map(axis => (
            <div key={axis.key} className="axis-readout" data-axis={axis.key} data-active={active === axis}
              onPointerLeave={clear}>
              <button type="button" className="axis-title" {...actions(axis)}>{axis.label}</button>
              {pair.map((m, i) => (
                <button type="button" className="reading" key={m.id} {...actions(axis, m)}
                  aria-label={m.name + ', ' + axis.label + ' ' + readScore(m, axis) + '. Model details and sources'}
                  data-dim={highlighted !== null && highlighted !== i}>
                  <span>{shortName(m)}</span><b>{readScore(m, axis)}</b>
                </button>
              ))}
              {tooltip(axis)}
            </div>
          ))}
          <div className="radar-prices" onPointerLeave={clear}>
            <button type="button" className="price-title" {...actions(null)}>{priceLabels[lens]}</button>
            {pair.map((m, i) => (
              <button type="button" key={m.id} className="price-row" {...actions(null, m)}
                aria-label={m.name + ', ' + COST_LENSES[lens].label + ' ' + formatUsd(costs[i]) + '. Model details and sources'}
                data-dim={highlighted !== null && highlighted !== i}>
                <span>{shortName(m)}</span><ModelIcon model={m} /><b>{formatUsd(costs[i])}</b>
                {max > 0 && <span className="price-track"><span className="cost-bar"
                  style={{ transform: `scaleX(${(costs[i] ?? 0) / max})` }} /></span>}
              </button>
            ))}
            {tooltip(null)}
          </div>
        </div>
        <figcaption>Scores 0–100 · Web apps 0–2,000 Elo{profiles.some(p => p.includes(null)) && ' · — Not reported'}</figcaption>
      </figure>
      {detail && <RadarMetric axis={detail === 'price' ? null : detail} pair={pair} costs={costs} lens={lens} onClose={() => setDetail(null)} />}
    </>
  );
}
