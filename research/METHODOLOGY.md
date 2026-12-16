# AI Model Radar — Neutral Daily Research Methodology

This document defines the strict neutrality, verification, and update rules followed by the daily research automation that maintains `public/data/models.json` and `public/data/changelog.json`.

## 1. Core Principles

1. **Zero reliance on memory.** Every price, benchmark score, context limit, and token count must be verified from a live source fetched during the run. Never guess or extrapolate missing values — leave unverified fields as `null`.
2. **Global balance (Western + Eastern labs).** Always check both Western labs (OpenAI, Anthropic, Google DeepMind, xAI, Meta, Mistral, Amazon, Cohere) and Chinese / East Asian labs (DeepSeek, Alibaba Qwen, Moonshot Kimi, Zhipu AI / Z.ai, MiniMax, StepFun, Tencent, Baidu, Xiaomi, ByteDance Seed/Doubao, Upstage, LG/Naver/Sakana).
3. **Independent benchmarks over vendor marketing.** Never treat a vendor launch blog chart as equivalent to an independent evaluation. If a newly released model has no independent eval yet, set `verificationStatus` to `"vendor-only"` or `"pending"` and clearly note it in `caveats`.
4. **Diff-only updates.** Do not rewrite untouched entries from scratch. Only modify models where a primary source shows a verified price change, new checkpoint, new benchmark score, or new hosting endpoint.
5. **Dual pricing honesty.** For Chinese/Eastern models, track **both** official direct API pricing (`pricing.direct`) and US/EU-hosted inference pricing (`pricing.westernHosted`, e.g. Fireworks US-only, Together AI, AWS Bedrock US, Google Vertex, Modal, DeepInfra). Never silently mix direct Asia pricing with US-residency pricing.
6. **List price over temporary promos.** Plot standard list prices so short-term promotional discounts or contributor data-training tiers do not distort comparisons; document promos and off-peak discounts transparently in `notes` and `caveats`.

## 2. Primary Sources Checked Daily

- **Independent Intelligence & Real Task Cost:**
  - Artificial Analysis Intelligence Index & Models Leaderboard (`https://artificialanalysis.ai/leaderboards/models`)
  - BenchLeader Token Usage / Reasoning Share (`https://www.benchleader.com/leaderboards/tokens-per-task`)
  - LiveBench 2.0 (`https://livebench.ai/`)
  - LMArena Text & WebDev (`https://lmarena.ai/` / `https://www.modelany.app/benchmarks/`)
- **Official Direct Pricing Pages:**
  - OpenAI (`https://developers.openai.com/api/docs/pricing`)
  - Anthropic (`https://docs.anthropic.com/en/docs/about-claude/pricing`)
  - Google Gemini (`https://ai.google.dev/gemini-api/docs/pricing`)
  - xAI (`https://docs.x.ai/docs/models`)
  - Meta Model API (`https://dev.meta.ai/docs/pricing-rate-limits`)
  - Mistral (`https://mistral.ai/pricing`)
  - DeepSeek (`https://api-docs.deepseek.com/quick_start/pricing/`)
  - Alibaba QwenCloud (`https://docs.qwencloud.com/developer-guides/getting-started/model-prices`)
  - Zhipu AI / Z.ai (`https://docs.z.ai/guides/overview/pricing`)
  - MiniMax (`https://platform.minimax.io/docs/pricing/overview`)
  - StepFun (`https://platform.stepfun.ai/docs/en/guides/pricing/details`)
  - Upstage (`https://console.upstage.ai/docs/models/solar-mini-4-5`)
- **US/EU Multi-Host Routing & Pricing Audits:**
  - Fireworks (`https://fireworks.ai/pricing`)
  - Together AI (`https://www.together.ai/pricing`)
  - `pricing.fru.dev/llms-full.txt` & OpenRouter catalog

## 3. Cost Lens Formulas (Computed Client-Side)

1. **Standard Blended (3:1):** `(3 * input + 1 * output) / 4` ($ per 1M tokens).
2. **Reasoning-Adjusted (Real Task Cost):** Measured `reasoning.costPerTaskUsd` from Artificial Analysis' standardized hard suite (includes hidden thinking + multi-turn cache costs).
3. **Agentic Coding (Cached + Thinking-Adjusted):** Models a realistic 20-turn coding agent session: `150k` input tokens (`80%` cached input + `20%` fresh input) + `15k * verbosityMultiplier` output tokens, where `verbosityMultiplier` scales with the model's measured `outputTokensPerTaskK` relative to the median (`113k`, clamped to `0.45x–2.5x`, defaulting to `1.0x` when unmeasured).
4. **Heavy Writing / Chat (1:1):** `(input + output) / 2` ($ per 1M tokens).

## 4. Validation Gate

Before opening a PR or committing updates, run:

```bash
npm run validate && npm run build
```

Any change that fails schema validation or TypeScript build must not be merged.
