import { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';

const GLOSSARY_ITEMS = [
  {
    term: 'Tokens (Input vs. Output)',
    definition:
      'AI APIs bill by tokens — roughly 1,000 tokens ≈ 750 English words. Input tokens are everything you send in (prompt, files, chat history). Output tokens are everything the AI writes back — and usually cost 3×–5× more than input.',
  },
  {
    term: 'Prompt Caching',
    definition:
      'An automatic billing discount (often 75–98% off input price) when you reuse the exact same beginning of a prompt across turns — huge for coding agents that keep re-reading the same codebase.',
  },
  {
    term: 'Hidden Thinking Tokens ("Thinking Tax")',
    definition:
      'Reasoning models think step-by-step behind the scenes before answering. Those hidden thinking tokens are billed at full output price — so a cheap-looking model that thinks for 200k tokens can cost more per answer than a pricier concise model.',
  },
  {
    term: 'Pareto Frontier (Amber Dashed Line)',
    definition:
      'Connects the best-value models at every price level. Any model sitting below and to the right of the amber line is beaten by another model that is BOTH smarter and cheaper.',
  },
  {
    term: 'Official Direct API vs. US/EU-Hosted Endpoints',
    definition:
      'For open-weights Chinese models (DeepSeek, Kimi, GLM, Qwen), the lab\'s own API is often cheaper, while Western cloud hosts (Fireworks US-Only, Together AI, AWS Bedrock) keep data inside the US/EU under Western billing — sometimes at a 10–120% premium.',
  },
  {
    term: 'Objective Benchmarks vs. Arena Elo',
    definition:
      'AA Intelligence Index, LiveBench 2.0, and FrontierCode grade verifiable right/wrong answers. LMArena Elo measures blind human votes — useful for chat feel, but humans often reward longer, nicer-looking replies even when a shorter answer is more accurate.',
  },
];

export function GlossarySection() {
  const [open, setOpen] = useState(false);

  return (
    <section
      id="glossary"
      className="rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 dark:hover:bg-slate-800/50"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-400">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              New to AI model pricing &amp; benchmarks? Plain-English Glossary
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Quick 1-minute guide to tokens, prompt caching, hidden thinking, Pareto frontier, and US/EU hosting
            </p>
          </div>
        </div>
        {open ? (
          <ChevronUp className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="grid gap-4 border-t border-slate-100 p-5 sm:grid-cols-2 lg:grid-cols-3 dark:border-slate-800">
          {GLOSSARY_ITEMS.map((item) => (
            <div
              key={item.term}
              className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
            >
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {item.term}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {item.definition}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
