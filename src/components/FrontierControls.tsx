import { useEffect, useLayoutEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowUp, ArrowUpLeft, Check, ChevronDown, CircleHelp, SlidersHorizontal } from 'lucide-react';
import type { CostLens, IntelligenceMetric } from '../types';
import { COST_LENSES, INTELLIGENCE_METRICS } from '../utils/metrics';
import { defaults, examples, ModelFilters, SearchModels, type FilterProps, type Settings } from './Filters';
import { Modal } from './Modal';
import { axes } from './RadarMetric';
import AnimatedList from './react-bits/AnimatedList';

function Picker({ label, name, className, children, hint }: {
  label: ReactNode;
  hint?: string;
  name: string;
  className: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  const focusOption = useRef(false);
  function focusCurrent() {
    ref.current?.querySelector<HTMLElement>('[aria-pressed=true],select')?.focus();
  }
  useLayoutEffect(() => {
    if (open && focusOption.current) focusCurrent();
    focusOption.current = false;
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  return (
    <div className={'plot-picker ' + className} ref={ref}
      onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={event => {
        if (event.key === 'Escape' && open) close();
        if (event.key === 'ArrowDown' && event.target === trigger.current) {
          event.preventDefault();
          if (open) focusCurrent();
          else {
            focusOption.current = true;
            setOpen(true);
          }
        }
      }}>
      <button type="button" className="picker-trigger" ref={trigger} aria-label={name} aria-expanded={open}
        aria-describedby={!open && hint ? id : undefined} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>{label}</button>
      {!open && hint && <div className="picker-hint" role="tooltip" id={id}>{hint}</div>}
      {open && <div className="picker-menu" id={id}>{children(close)}</div>}
    </div>
  );
}

const scores: Record<IntelligenceMetric, string> = {
  aaIndex: 'Overall', frontierCode: 'Coding', hleDiamond: 'Expert Q&A',
  liveBench: 'New tasks', arenaText: 'Text votes', arenaWebDev: 'Web apps',
};
const costs: Record<CostLens, [string, string]> = {
  reasoning: ['Per task', 'Includes hidden reasoning'],
  blended: ['Blended 3:1', '1M tokens · 3 in, 1 out'],
  writing: ['Writing 1:1', '1M tokens · 1 in, 1 out'],
  agentic: ['Coding session', 'Estimate · 20 turns'],
};

export function AxisPicker({ value, onChange, axis }: FilterProps & { axis: 'x' | 'y' }) {
  const score = axis === 'y';
  const metric = INTELLIGENCE_METRICS[value.metric];
  const current = score ? value.metric : value.lens;
  const label = score ? scores[value.metric] : costs[value.lens][0];
  const unit = score ? metric.shortLabel : COST_LENSES[value.lens].unit;
  const title = score ? 'Score' : 'Cost';
  const items: { id: IntelligenceMetric | CostLens; label: string; description: string }[] = score
    ? Object.values(INTELLIGENCE_METRICS).map(m => ({ id: m.id, label: scores[m.id], description: m.label }))
    : Object.values(COST_LENSES).map(c => ({ id: c.id, label: costs[c.id][0], description: costs[c.id][1] }));

  return (
    <Picker name={`${axis.toUpperCase()} axis · ${title} · ${label} · ${unit}`} className={'select-axis axis-' + axis}
      hint={score ? axes.find(a => a.key === value.metric)?.info ?? metric.description : COST_LENSES[value.lens].plainSummary}
      label={<>
        {score ? <ArrowUp size={17} /> : <ArrowLeft size={17} />}
        <span>{title}</span><b>{label}</b>
        <small>{score ? unit : value.lens === 'reasoning' ? 'USD' : value.lens === 'agentic' ? 'Est. USD' : 'USD / 1M tokens'}</small>
        <ChevronDown size={16} />
      </>}>
      {close => (
        <AnimatedList items={items} selected={current} renderItem={item => (
          <>{item.label}{item.id === current && <Check size={16} />}<small>{item.description}</small></>
        )} onItemSelect={item => {
          if (score) onChange({ ...value, metric: item.id as IntelligenceMetric });
          else onChange({ ...value, lens: item.id as CostLens });
          close();
        }} />
      )}
    </Picker>
  );
}

function Guide({ settings: { metric, lens }, onClose, research }: {
  settings: Settings; onClose: () => void; research: ReactNode;
}) {
  const benchmark = INTELLIGENCE_METRICS[metric];
  const cost = COST_LENSES[lens];
  const source = axes.find(axis => axis.key === metric)?.source;
  return (
    <Modal title="Reading the frontier." onClose={onClose}>
      <div className="plot-guide">
        <p><ArrowUpLeft size={20} />Look for models toward the top left. They score higher and cost less. Select a model for details and sources.</p>
        <h3>Frontier line</h3>
        <p>The dashed line connects models that offer the highest score at their price. A move up and to the right buys a higher score at a higher cost.</p>
        <h3>Y · {benchmark.label}</h3>
        <p>{benchmark.description} {source && <a className="underline" href={source.url} target="_blank" rel="noopener noreferrer">{source.label} ↗</a>}</p>
        <h3>X · {cost.label}</h3>
        <p>{cost.plainSummary} Doubling the price always moves a point the same distance to the right.</p>
        <p>{cost.formulaText}</p>
        <p>{examples[lens]}</p>
        {research}
      </div>
    </Modal>
  );
}

export function FrontierHeader({ value, onChange, shown, total, research }: FilterProps & {
  shown: number; total: number; research: ReactNode;
}) {
  const [guide, setGuide] = useState(false);
  const filters = [
    value.hostingMode !== 'direct' && 'US/EU host',
    value.region !== 'ALL' && value.region,
    value.license !== 'ALL' && (value.license === 'open-weights' ? 'Open weights' : 'Proprietary'),
  ].filter(Boolean);
  const reset = () => onChange({ ...defaults, lens: value.lens, metric: value.metric });
  return (
    <>
      <header className="frontier-head">
        <h1>AI Model Radar.</h1>
        <span className="model-count" role="status">{shown !== total ? shown + ' / ' + total : total} models</span>
        <div className="chart-actions">
          <SearchModels value={value} onChange={onChange} />
          <Picker name="Filters" className="filter-picker" label={<>
            <SlidersHorizontal size={16} />Filters{filters.length > 0 && ' (' + filters.length + ')'}
          </>}>
            {close => (
              <div className="fields">
                <ModelFilters value={value} onChange={onChange} />
                <button className="underline" onClick={reset}>Clear filters</button>
                <button className="outline" onClick={close}>Done</button>
              </div>
            )}
          </Picker>
          <button className="guide-button" aria-label="How to read the chart" aria-haspopup="dialog" onClick={() => setGuide(true)}>
            <CircleHelp size={18} /><span>Guide</span>
          </button>
        </div>
        {filters.length > 0 && <div className="filter-status">{filters.join(' · ')} <button onClick={reset}>Clear ×</button></div>}
      </header>
      {guide && <Guide settings={value} research={research} onClose={() => setGuide(false)} />}
    </>
  );
}
