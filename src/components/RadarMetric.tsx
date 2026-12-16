import { ArrowUpRight } from 'lucide-react';
import type { CostLens, ModelEntry } from '../types';
import { COST_LENSES, formatScore, formatUsd } from '../utils/metrics';
import { Modal } from './Modal';
import { ModelIcon } from './ModelIcon';
import { methodology } from './Research';

const leaderboard = { label: 'Artificial Analysis · Models', url: 'https://artificialanalysis.ai/leaderboards/models' };
export const axes = [
  { key: 'aaIndex', label: 'Overall', name: 'AA Intelligence Index',
    info: 'Combined performance across several independent tests.',
    detail: 'Artificial Analysis combines tasks in coding, science, reasoning and knowledge work. A higher score in points means a stronger result across the suite.',
    source: leaderboard },
  { key: 'frontierCode', label: 'Coding', name: 'FrontierCode-AA 2.0',
    info: 'How often an AI agent solves a software task.',
    detail: 'The agent changes code in real open-source projects. The score is the share of tasks where the change meets the standard for a maintainer to merge it.',
    source: { label: 'Artificial Analysis · FrontierCode', url: 'https://artificialanalysis.ai/evaluations/frontiercode-2-0' } },
  { key: 'hleDiamond', label: 'Expert Q&A', name: 'HLE-Diamond',
    info: 'Accuracy on expert questions across disciplines.',
    detail: 'This version of Humanity’s Last Exam includes 1,000 questions on reasoning and specialist knowledge. The model gets one attempt per question without tools. The score is the percentage of correct answers.',
    source: { label: 'Artificial Analysis · HLE-Diamond', url: 'https://artificialanalysis.ai/evaluations/hle-diamond' } },
  { key: 'liveBench', label: 'New tasks', name: 'LiveBench 2.0',
    info: 'Performance on regularly refreshed tasks.',
    detail: 'LiveBench refreshes its questions to reduce overlap with training data. A higher score means the model performed better on these newer tasks. Compare the effort settings as well as the scores.',
    source: { label: 'LiveBench · Leaderboard', url: 'https://livebench.ai/' } },
  { key: 'arenaWebDev', label: 'Web apps', name: 'WebDev Arena',
    info: 'Which web apps people prefer in blind comparisons.',
    detail: 'People compare two web apps made for the same prompt without seeing the model names. A higher Elo rating means voters tend to prefer that model’s work. This rating measures preference. The Coding test covers software engineering tasks.',
    source: { label: 'Arena · WebDev leaderboard', url: 'https://arena.ai/leaderboard/code/webdev' } },
] as const;

export type Axis = typeof axes[number];

const names: Record<string, string> = {
  'MiniMax-M4': 'MiniMax', 'Kimi K3.1 Pro': 'Kimi', 'Qwen4 Max': 'Qwen Max',
  'DeepSeek V4.1 Flash': 'DeepSeek', 'Amazon Ergo 1.0': 'Ergo', 'ERNIE 5.5 Flash': 'ERNIE',
  'MiMo-V2.6-Pro': 'MiMo', 'Mistral Large 4': 'Mistral', 'Qwen4 35B A3B': 'Qwen 35B',
  'Solar Mini 4.5': 'Solar', 'Muse Ember 1.1': 'Ember', 'Muse Wonder': 'Wonder',
  'Tencent Hy4': 'Hy4',
};

export function shortName({ name }: ModelEntry) {
  return names[name] ?? name
    .replace(/^Claude (.+) [\d.]+$/, '$1')
    .replace(/^(?:GPT-[\d.]+|Gemini \d+) /, '');
}

export function readScore(model: ModelEntry, axis: Axis) {
  const value = model.benchmarks[axis.key];
  if (value === null) return '—';
  return axis.key === 'arenaWebDev' ? String(value) : formatScore(value, axis.key);
}

export function difference(pair: ModelEntry[], { key }: Axis) {
  const [a, b] = pair.map(model => model.benchmarks[key]);
  if (a === null || b === null) return null;
  const gap = Number(Math.abs(a-b).toFixed(1));
  if (!gap) return { gap, unit: '' };
  const unit = key === 'arenaWebDev' ? 'Elo' : key === 'frontierCode' || key === 'hleDiamond' ? 'percentage points' : 'points';
  return { gap, unit: gap === 1 ? unit.replace(/s$/, '') : unit };
}

interface MetricProps {
  axis: Axis | null;
  pair: ModelEntry[];
  lens: CostLens;
  costs: (number | null)[];
  onClose: () => void;
}

export function RadarMetric({ axis, pair, lens, costs, onClose }: MetricProps) {
  const cost = COST_LENSES[lens];
  const source = axis?.source ?? (lens === 'reasoning' ? leaderboard : { label: 'Calculation method', url: methodology });
  const gap = axis && difference(pair, axis);
  const note = axis ? axis.detail : cost.plainSummary + ' ' +
    (lens === 'reasoning' ? 'The bars compare the average direct API bill for the same set of tasks.' : cost.formulaText);
  return (
    <Modal title={axis?.name ?? cost.label} onClose={onClose}>
      <div className="radar-metric">
        <p>{note}</p>
        <dl>
          {pair.map((model, i) => {
            const value = axis ? readScore(model, axis) : formatUsd(costs[i]);
            const caveat = axis?.key === 'liveBench' && model.caveats.find(t => t.includes('LiveBench'));
            return (
              <div key={model.id}>
                <dt><ModelIcon model={model} />{model.name}</dt>
                <dd>{value === '—' ? 'Not reported' : value + (axis?.key === 'arenaWebDev' ? ' Elo' : '')}</dd>
                {caveat && <dd className="metric-note">{caveat}</dd>}
              </div>
            );
          })}
        </dl>
        {gap && <p>{gap.gap ? gap.gap + ' ' + gap.unit + ' apart' : 'Same score'}</p>}
        <h3>Sources</h3>
        <a href={source.url} target="_blank" rel="noopener noreferrer">{source.label}<ArrowUpRight size={15}/></a>
        {!axis && lens === 'agentic' && <a href="https://www.benchleader.com/leaderboards/tokens-per-task"
          target="_blank" rel="noopener noreferrer">BenchLeader · Tokens per task<ArrowUpRight size={15}/></a>}
        <a href="./data/models.json" target="_blank" rel="noopener noreferrer">Radar data &amp; model sources<ArrowUpRight size={15}/></a>
      </div>
    </Modal>
  );
}
