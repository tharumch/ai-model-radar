import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const modelsPath = resolve('public/data/models.json');
const changelogPath = resolve('public/data/changelog.json');

const ALLOWED_REGIONS = new Set(['US', 'Europe', 'China / East Asia']);
const ALLOWED_LICENSES = new Set(['proprietary', 'open-weights']);
const ALLOWED_VERIFICATION = new Set(['independent', 'vendor-only', 'pending']);
const ALLOWED_CATEGORIES = new Set(['new_model', 'price_change', 'benchmark_shift', 'caveat']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const errors = [];

function assert(condition, message) {
  if (!condition) errors.push(message);
}

function isValidUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function validatePriceTier(tier, label) {
  assert(typeof tier === 'object' && tier !== null, `${label} must be an object`);
  assert(typeof tier.input === 'number' && tier.input >= 0, `${label}.input must be >= 0`);
  assert(typeof tier.output === 'number' && tier.output >= 0, `${label}.output must be >= 0`);
  assert(
    tier.cachedInput === null || (typeof tier.cachedInput === 'number' && tier.cachedInput >= 0),
    `${label}.cachedInput must be null or >= 0`
  );
  assert(typeof tier.providerLabel === 'string' && tier.providerLabel.length > 0, `${label}.providerLabel required`);
}

const modelsDoc = JSON.parse(readFileSync(modelsPath, 'utf8'));
assert(DATE_RE.test(modelsDoc.lastUpdated), 'models.json lastUpdated must be YYYY-MM-DD');
assert(
  Array.isArray(modelsDoc.models) && modelsDoc.models.length >= 10,
  'models.json must contain at least 10 verified models (anti-wipe guardrail)'
);

const seenIds = new Set();
const seenRegions = new Set();
for (const m of modelsDoc.models || []) {
  const tag = `model[${m.id || 'unknown'}]`;
  assert(typeof m.id === 'string' && /^[a-z0-9-]+$/.test(m.id), `${tag}: id must be kebab-case`);
  assert(!seenIds.has(m.id), `${tag}: duplicate id`);
  seenIds.add(m.id);
  if (ALLOWED_REGIONS.has(m.region)) seenRegions.add(m.region);

  assert(typeof m.name === 'string' && m.name.length > 0, `${tag}: name required`);
  assert(typeof m.provider === 'string' && m.provider.length > 0, `${tag}: provider required`);
  assert(ALLOWED_REGIONS.has(m.region), `${tag}: invalid region "${m.region}"`);
  assert(ALLOWED_LICENSES.has(m.license), `${tag}: invalid license "${m.license}"`);
  assert(ALLOWED_VERIFICATION.has(m.verificationStatus), `${tag}: invalid verificationStatus`);
  assert(DATE_RE.test(m.releaseDate), `${tag}: releaseDate must be YYYY-MM-DD`);
  assert(DATE_RE.test(m.lastVerified), `${tag}: lastVerified must be YYYY-MM-DD`);
  assert(typeof m.contextWindow === 'number' && m.contextWindow > 0, `${tag}: contextWindow must be > 0`);

  assert(m.pricing && m.pricing.direct, `${tag}: pricing.direct required`);
  if (m.pricing?.direct) validatePriceTier(m.pricing.direct, `${tag}.pricing.direct`);
  if (m.pricing?.westernHosted !== null && m.pricing?.westernHosted !== undefined) {
    validatePriceTier(m.pricing.westernHosted, `${tag}.pricing.westernHosted`);
  }

  assert(m.benchmarks && typeof m.benchmarks === 'object', `${tag}: benchmarks required`);
  for (const key of ['aaIndex', 'frontierCode', 'hleDiamond', 'liveBench', 'arenaText', 'arenaWebDev']) {
    const v = m.benchmarks?.[key];
    assert(v === null || (typeof v === 'number' && Number.isFinite(v)), `${tag}.benchmarks.${key} must be number or null`);
  }

  assert(m.reasoning && typeof m.reasoning === 'object', `${tag}: reasoning object required`);
  if (m.reasoning) {
    for (const key of ['costPerTaskUsd', 'outputTokensPerTaskK', 'reasoningSharePct', 'timePerTaskMin']) {
      const v = m.reasoning[key];
      assert(v === null || (typeof v === 'number' && v >= 0), `${tag}.reasoning.${key} must be >= 0 or null`);
    }
    if (typeof m.reasoning.reasoningSharePct === 'number') {
      assert(m.reasoning.reasoningSharePct <= 100, `${tag}.reasoning.reasoningSharePct must be <= 100`);
    }
  }

  assert(Array.isArray(m.sources) && m.sources.length > 0, `${tag}: at least one source URL required`);
  for (const s of m.sources || []) {
    assert(typeof s.label === 'string' && s.label.length > 0, `${tag}: source.label required`);
    assert(isValidUrl(s.url), `${tag}: invalid source URL "${s.url}"`);
  }
}

assert(
  seenRegions.has('US') && seenRegions.has('China / East Asia'),
  'Dataset must maintain balanced global coverage (both US and China / East Asia models required)'
);

const changelogDoc = JSON.parse(readFileSync(changelogPath, 'utf8'));
assert(Array.isArray(changelogDoc.entries) && changelogDoc.entries.length > 0, 'changelog.json must have entries');
for (const [i, entry] of (changelogDoc.entries || []).entries()) {
  const tag = `changelog[${i}]`;
  assert(DATE_RE.test(entry.date), `${tag}: date must be YYYY-MM-DD`);
  assert(ALLOWED_CATEGORIES.has(entry.category), `${tag}: invalid category "${entry.category}"`);
  assert(typeof entry.title === 'string' && entry.title.length > 0, `${tag}: title required`);
  assert(typeof entry.summary === 'string' && entry.summary.length > 0, `${tag}: summary required`);
  assert(isValidUrl(entry.sourceUrl), `${tag}: invalid sourceUrl "${entry.sourceUrl}"`);
  for (const id of entry.models || []) {
    assert(seenIds.has(id), `${tag}: unknown model id "${id}"`);
  }
}

if (errors.length > 0) {
  console.error('Data validation failed:');
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

const regionCounts = modelsDoc.models.reduce((acc, m) => {
  acc[m.region] = (acc[m.region] || 0) + 1;
  return acc;
}, {});

console.log(
  `Validated ${modelsDoc.models.length} models (${Object.entries(regionCounts)
    .map(([r, c]) => `${r}: ${c}`)
    .join(', ')}) and ${changelogDoc.entries.length} changelog entries.`
);
