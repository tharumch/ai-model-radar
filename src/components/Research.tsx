import { useState } from 'react';
import { ArrowUpRight, Minus, Plus } from 'lucide-react';
import './Research.css';

export const repository = 'https://github.com/tharumch/ai-model-radar';
export const methodology = repository + '/blob/main/research/METHODOLOGY.md';

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});

export function Research({ date, verified }: { date: string; verified: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <aside className="research" aria-label="Data and sources">
      <div className="research-bar">
        <span><span aria-hidden="true">// </span>Last {verified ? 'verified' : 'updated'} <time dateTime={date}>{dateFormat.format(new Date(date))}</time></span>
        <button type="button" aria-expanded={open} aria-controls="research-notes" onClick={() => setOpen(!open)}>
          {open ? <Minus size={15} /> : <Plus size={15} />} How we research
        </button>
        <a href={methodology} target="_blank" rel="noopener noreferrer">Methodology <ArrowUpRight size={14} /></a>
        <a href={repository} target="_blank" rel="noopener noreferrer">GitHub <ArrowUpRight size={14} /></a>
      </div>
      <dl hidden={!open} id="research-notes">
        <div>
          <dt>Sources</dt>
          <dd>We compare published scores from Artificial Analysis and LiveBench. Arena measures user preferences in blind votes.</dd>
        </div>
        <div>
          <dt>Prices</dt>
          <dd>We use provider price lists and published price comparisons. We show direct API rates and US/EU hosting rates separately.</dd>
        </div>
        <div>
          <dt>Calculations</dt>
          <dd>We use measured task costs, including hidden reasoning. We calculate token mixes from list prices and estimate coding and hosting costs.</dd>
        </div>
        <div>
          <dt>Verification</dt>
          <dd>We check each entry for missing sources and invalid values. Open a model for its sources and caveats, or browse the <a href="./data/models.json" target="_blank" rel="noopener noreferrer">data</a> or <a href="#changelog">changes</a>.</dd>
        </div>
      </dl>
    </aside>
  );
}
