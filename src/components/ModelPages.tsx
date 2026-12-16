import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const pageSize = 8;

export function useModelPages(total: number, selection: string) {
  const [page, setPage] = useState(0);
  const [showAll, setShowAll] = useState(false);
  useEffect(() => setPage(0), [selection]);

  const paged = total > pageSize && !showAll;
  const start = paged && page * pageSize < total ? page * pageSize : 0;
  const end = paged ? Math.min(start + pageSize, total) : total;
  const controls = total <= pageSize ? null : (
    <div role="group" aria-label="Model pages" className="model-pages">
      {paged && <>
        <button type="button" aria-label="Previous page" disabled={start === 0} onClick={() => setPage(page - 1)}>
          <ChevronLeft size={16} />
        </button>
        <span role="status">{start + 1}–{end} / {total}</span>
        <button type="button" aria-label="Next page" disabled={start + pageSize >= total} onClick={() => setPage(page + 1)}>
          <ChevronRight size={16} />
        </button>
      </>}
      <button type="button" onClick={() => { setPage(0); setShowAll(!showAll); }}>
        {paged ? 'Show all' : 'Show fewer'}
      </button>
    </div>
  );
  return { start, end, controls, firstPage: () => setPage(0) };
}
