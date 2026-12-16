import './Reference.css';

const terms = [
  {
    term: 'Benchmarks and Arena Elo',
    definition: 'AA Index, FrontierCode, HLE-Diamond and LiveBench score performance on test tasks. Arena Elo measures which answers or web apps people prefer in blind votes.',
  },
  {
    term: 'Pareto frontier',
    definition: 'On Frontier, higher scores sit at the top and lower costs to the left. The dashed line connects the highest scores available at each budget. Hollow markers show open weights.',
  },
  {
    term: 'Tharum rank',
    definition: 'Rank #1 is closest to the highest benchmark result and the lowest price. We scale benchmark results and logarithmic costs to the same range and give both equal weight. Changing the benchmark, cost lens or hosting can change the ranking. Filtering the list keeps each model’s place.',
  },
  {
    term: 'Input and output tokens',
    definition: 'About 1,000 tokens represent 750 English words. Input includes your prompt, files and chat history. The model generates the output, often priced at 3–5 times the input rate.',
  },
  {
    term: 'Hidden thinking tokens',
    definition: 'A model can generate reasoning tokens before it writes the visible answer. Providers can bill these at the full output rate, so even a low price per token can add up to a high cost per task.',
  },
  {
    term: 'Prompt caching',
    definition: 'A provider can reuse the identical beginning of a prompt, for example when a coding agent reads the same files repeatedly. Discounts on that input can reach 75–98%.',
  },
  {
    term: 'Direct API and US/EU hosting',
    definition: 'Direct prices come from the model developer. US or EU hosts such as Fireworks, Together AI and AWS Bedrock can charge a premium of 10–120%. Check the specific endpoint for data residency.',
  },
];

export function GlossarySection() {
  return (
    <dl className="radar-terms">
      {terms.map(({ term, definition }) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd>{definition}</dd>
        </div>
      ))}
    </dl>
  );
}
