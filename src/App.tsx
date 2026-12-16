import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { ArrowUpRight, Moon, Sun } from 'lucide-react';
import type { ChangelogDocument, ModelEntry, ModelsDocument } from './types';
import { computeParetoFrontier, formatScore, formatUsd, getLensCost } from './utils/metrics';
import { ChangelogSection } from './components/ChangelogSection';
import { Filters, defaults } from './components/Filters';
import { GlossarySection } from './components/GlossarySection';
import { ModelDetailModal } from './components/ModelDetailModal';
import { ModelRadar } from './components/ModelRadar';
import type { Axis } from './components/RadarMetric';
import { ModelTable } from './components/ModelTable';
import { Research, repository } from './components/Research';
import { ScatterPlot } from './components/ScatterPlot';
import { ThinkingTaxChart } from './components/ThinkingTaxChart';

const sections = [
  ['frontier-chart', 'Frontier'],
  ['compare', 'Compare'],
  ['comparison-table', 'Models'],
  ['thinking-tax', 'Thinking'],
  ['changelog', 'Changes'],
  ['glossary', 'Glossary'],
] as const;

type Page = typeof sections[number][0];

function currentPage(): Page {
  return sections.find(([id]) => location.hash === '#' + id)?.[0] ?? 'frontier-chart';
}

// The legacy key also held automatic light defaults. Only remember explicit choices.
const themeChoiceKey = 'ai-model-radar-theme-choice';

function Header({ page }: { page: Page }) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [page]);
  const [light, setLight] = useState(() => {
    try {
      return localStorage.getItem(themeChoiceKey) === 'light';
    } catch {
      return false;
    }
  });

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('light', light);
  }, [light]);

  function toggleTheme() {
    const nextLight = !light;
    setLight(nextLight);
    try {
      localStorage.setItem(themeChoiceKey, nextLight ? 'light' : 'dark');
    } catch {
      // Keep the switch usable when the browser blocks storage.
    }
  }

  return (
    <header className="main-nav" onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}>
      <a href="#frontier-chart" className="brand" onClick={() => setOpen(false)}><span>&gt;_</span>tharum</a>
      <nav aria-label="Sections" className={open ? 'open' : ''} id="sections">
        {sections.map(([id, label]) => (
          <a href={'#' + id} key={id} aria-current={page === id ? "page" : undefined} onClick={() => setOpen(false)}>{label}</a>
        ))}
      </nav>
      <div className="nav-end">
        <button className="icon-button" aria-label={light ? 'Dark mode' : 'Light mode'} onClick={toggleTheme}>
          {light ? <Moon size={18} /> : <Sun size={18} />}
        </button>
        <a className="outline" href={repository} target="_blank" rel="noopener noreferrer">GitHub</a>
        <button aria-expanded={open} aria-controls="sections" aria-label="Menu" className="open-menu" onClick={() => setOpen(!open)}><i /><i /></button>
      </div>
    </header>
  );
}

function Highlights({ models, onSelect }: {
  models: ModelEntry[];
  onSelect: (model: ModelEntry) => void;
}) {
  const ranked = models.filter(m => m.benchmarks.aaIndex !== null);
  const asia = models.filter(m => m.region === 'China / East Asia');
  const value = ranked.filter(m => m.benchmarks.aaIndex! >= 50 && m.reasoning.costPerTaskUsd !== null)
    .sort((a, b) => a.reasoning.costPerTaskUsd! - b.reasoning.costPerTaskUsd!)[0];
  const items = [
    { title: 'Highest AA Index', model: ranked[0] },
    { title: 'Lowest cost · AA ≥ 50', model: value },
    { title: 'Top in China / East Asia', model: ranked.find(m => m.region === 'China / East Asia') },
  ];
  return (
    <div className="stats" aria-label="Direct API overview">
      <div>
        <span>Coverage</span>
        <strong>{models.length} models</strong>
        <span>{models.length - asia.length} US / Europe · {asia.length} East Asia</span>
      </div>
      {items.map(({ title, model }) => model && (
        <button key={title} onClick={() => onSelect(model)}>
          <span>{title}</span>
          <strong>{model.name}<ArrowUpRight size={16} /></strong>
          <span>{formatScore(model.benchmarks.aaIndex, 'aaIndex')} pts · {formatUsd(model.reasoning.costPerTaskUsd)} / task</span>
        </button>
      ))}
    </div>
  );
}

function Section({ id, label, title, intro, children }: {
  id: string; label: string; title: string; intro: ReactNode; children: ReactNode;
}) {
  return (
    <section id={id} className="block">
      <div className="intro">
        <div>
          <p className="section-label"><span>//</span>{label}</p>
          <h1>{title}</h1>
        </div>
        <div className="intro-copy">{intro}</div>
      </div>
      {children}
    </section>
  );
}

async function loadDocument<T>(name: string): Promise<T> {
  const response = await fetch(`./data/${name}.json`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function RadarPage({ data, changes }: { data: ModelsDocument; changes: ChangelogDocument }) {
  const [settings, setSettings] = useState(defaults);
  const [selected, setSelected] = useState<{ model: ModelEntry; view: typeof settings; radarAxis?: Axis | null }>();
  const [showFrontier, setShowFrontier] = useState(true);
  const [page, setPage] = useState(currentPage);
  const [pair, setPair] = useState<string[]>([]);
  const { metric, lens, hostingMode, license, region } = settings;
  const showModel = (model: ModelEntry) => setSelected({ model, view: settings });
  const showDirect = (model: ModelEntry) => setSelected({ model, view: defaults });

  // Hash routes work on the static GitHub Pages deployment and preserve old links.
  useLayoutEffect(() => {
    function navigate() {
      setSelected(undefined);
      setPage(currentPage());
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);

  useLayoutEffect(() => {
    document.title = sections.find(([id]) => id === page)![1] + ' · AI Model Radar · tharum';
    window.scrollTo(0, 0);
  }, [page]);

  const ranked = [...data.models].sort((a, b) => (b.benchmarks.aaIndex ?? -1) - (a.benchmarks.aaIndex ?? -1));
  const query = settings.search.trim().toLowerCase();
  const models = data.models.filter(model =>
    (region === 'ALL' || model.region === region) && (license === 'ALL' || model.license === license)
    && [model.name, model.provider, model.country, model.variant].join(' ').toLowerCase().includes(query)
  );
  const scored = models.filter(model => model.benchmarks[metric] !== null);
  const reference = data.models.flatMap(model => {
    const score = model.benchmarks[metric];
    const { value, scaledForWesternHost } = getLensCost(model, lens, hostingMode);
    return score === null || value === null || value <= 0 ? [] : [{ model, cost: value, score, scaledForWesternHost }];
  });
  const empty = (
    <div className="empty" role="status">
      <p>No models match your filters.</p>
      <button className="underline" onClick={() => setSettings({ ...settings, region: 'ALL', license: 'ALL', search: '' })}>Reset filters</button>
    </div>
  );

  const research = <Research date={data.lastUpdated} verified={ranked.every(model => model.verificationStatus === 'independent' && model.lastVerified === data.lastUpdated)} />;
  return (
    <>
      <Header page={page} />
      <main className="wrap" data-page={page} key={page}>
        {page === 'frontier-chart' && (
          <ScatterPlot points={computeParetoFrontier(reference.filter(p => models.includes(p.model)))} settings={settings} onChange={setSettings}
            count={models.length} scored={scored.length} total={data.models.length}
            showFrontier={showFrontier} onToggle={() => setShowFrontier(!showFrontier)}
            onSelectModel={showModel} research={research} />
        )}

        {page === 'compare' && (
          <section id="compare" aria-label="Compare models">
            <ModelRadar models={ranked} ids={pair} setIds={setPair} lens={lens}
              onLensChange={lens => setSettings({ ...settings, lens })}
              onSelectModel={(model, radarAxis) => setSelected({ model, view: { ...defaults, lens }, radarAxis })} />
            <details className="dataset-facts">
              <summary>Highlights across all {ranked.length} models</summary>
              <Highlights models={ranked} onSelect={showDirect} />
            </details>
          </section>
        )}

        {page === 'comparison-table' && (
          <ModelTable models={models} value={settings} onChange={setSettings}
            reference={reference} onSelectModel={showModel} />
        )}

        {page === 'thinking-tax' && (
          <Section id={page} label="Thinking tax" title="Thinking tokens."
            intro="Providers bill hidden reasoning as output. See the split between hidden tokens and the visible answer.">
            <Filters modelsOnly value={settings} onChange={setSettings} />
            {models.length ? <ThinkingTaxChart models={models} onSelectModel={showDirect} /> : empty}
          </Section>
        )}

        {page === 'changelog' && (
          <Section id={page} label="Changes" title="What changed."
            intro="New releases, pricing changes and benchmark results. Each update links to its source.">
            <ChangelogSection entries={changes.entries} models={data.models} onSelectModel={showDirect} />
          </Section>
        )}

        {page === 'glossary' && (
          <Section id={page} label="Glossary" title="Behind the numbers."
            intro="Scores measure performance on specific tests. Prices depend on how many tokens a model reads, writes and reuses.">
            {research}
            <GlossarySection />
          </Section>
        )}
      </main>
      {selected && (
        <ModelDetailModal model={selected.model} hostingMode={selected.view.hostingMode} lens={selected.view.lens}
          metric={selected.view.metric} radarAxis={selected.radarAxis} onClose={() => setSelected(undefined)} />
      )}
    </>
  );
}

export default function App() {
  const [documents, setDocuments] = useState<[ModelsDocument, ChangelogDocument]>();
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([loadDocument<ModelsDocument>('models'), loadDocument<ChangelogDocument>('changelog')])
      .then(result => { if (active) setDocuments(result); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);

  if (error) return <div className="state" role="alert">Couldn’t load models. <button className="underline" onClick={() => location.reload()}>Retry</button></div>;
  if (!documents) return <div className="state" role="status">Loading models…</div>;
  return <RadarPage data={documents[0]} changes={documents[1]} />;
}
