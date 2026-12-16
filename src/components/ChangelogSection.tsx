import { ArrowUpRight } from 'lucide-react';
import type { ChangelogEntry, ModelEntry } from '../types';
import './Reference.css';

interface ChangelogSectionProps {
  entries: ChangelogEntry[];
  models: ModelEntry[];
  onSelectModel: (model: ModelEntry) => void;
}

const categories = {
  new_model: 'New release',
  price_change: 'Price change',
  benchmark_shift: 'Benchmark shift',
  caveat: 'Methodology',
};

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});

export function ChangelogSection({ entries, models, onSelectModel }: ChangelogSectionProps) {
  const modelsById = new Map(models.map(model => [model.id, model]));

  if (!entries.length) return <p>No updates yet.</p>;

  return (
    <div className="radar-feed">
      {entries.map(entry => (
        <details key={entry.date + entry.title} className="change-entry">
          <summary>
            <span className="feed-date">
              <time dateTime={entry.date}>{dateFormat.format(new Date(entry.date))}</time>
              <span>{categories[entry.category]}</span>
            </span>
            <span className="change-title">{entry.title}</span>
          </summary>
          <div className="change-copy">
            <p>{entry.summary}</p>
            <div className="feed-links">
              {entry.models.map(id => {
                const model = modelsById.get(id);
                return model && (
                  <button type="button" className="reference-link" key={id} onClick={() => onSelectModel(model)}>
                    {model.name}
                  </button>
                );
              })}
              <a className="reference-link" href={entry.sourceUrl} target="_blank"
                rel="noopener noreferrer" aria-label={`Primary source for ${entry.title}`}>
                Primary source <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </div>
          </div>
        </details>
      ))}
    </div>
  );
}
