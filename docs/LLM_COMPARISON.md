# LLM comparison

Status: implementation and mocked HTTP verification complete; new live comparison pending user-provided provider keys and explicit model IDs. No comparative measurements or provider ranking have been invented.

| Provider | Six scenarios / fourteen days | HTTP success | Valid JSON rate | Exact day counts | Retries | Latency |
| --- | --- | --- | --- | --- | --- | --- |
| Gemini | Current implementation not yet rerun | Unverified | Unverified | Unverified | Unverified | Unverified |
| Groq | Awaiting key/model | Unverified | Unverified | Unverified | Unverified | Unverified |
| Mistral | Awaiting key/model | Unverified | Unverified | Unverified | Unverified | Unverified |
| OpenRouter | Awaiting key/model | Unverified | Unverified | Unverified | Unverified | Unverified |
| Cerebras | Awaiting key/model | Unverified | Unverified | Unverified | Unverified | Unverified |

Historical Gemini results in [LIVE_RUNS](LIVE_RUNS.md) predate this feature and its shorter provider timeout. They are not a current comparison. Keep the default order `gemini` until isolated live results justify a change. A multi-provider ordering recommendation remains unverified.

Run with one provider in LLM_PROVIDERS, keys/models configured locally, and MOCK unset:

```powershell
$env:LLM_PROVIDERS = "groq"
node scripts/compare-llm.mjs
```

Repeat sequentially for gemini, mistral, openrouter and cerebras. Each run writes LLM_COMPARISON.<provider>.md. The six fixtures match LIVE_RUNS, including the 14-day Kolkata to Guwahati plan. The north-east case also exercises options and fares. Do not treat route timing or generated prices as live booking facts.

Metrics: app HTTP result and each upstream plan attempt's HTTP status; strict JSON.parse successes divided by all plan attempts (HTTP and network failures count as unsuccessful); requested/returned day counts and exact-match flag after Zod validation; internal correction retries; wall-clock plan latency including those retries. This distinguishes JSON validity from accepted schema/day count. Reports do not contain keys, prompts or raw model output. A single six-case run is a small sample; record quota failures rather than hiding them with repeated runs. Check the fourteen-day output for token truncation, deadline failures and account per-minute limits before ranking providers.

Rank only after measuring: prioritize successful validated exact-day responses, then reliability across repeated quota-respecting runs, then latency/retry cost. No paid model should be selected solely to improve a comparison result.

## Local verification

12 November 2026: all 364 tests passed across 32 files with `npm test -- --maxWorkers=2 --reporter=dot`; typecheck and production build passed. The shared mocked HTTP contracts cover all five clients, including response validation, JSON correction, token fields/limits, credentials, network/empty failures and malformed/oversized payloads. Fallback tests cover ordering, terminal failures, safe authentication warnings, exhaustion and the aggregate deadline. The first unrestricted full run had a destination-suggestion timing failure in the UI flow; the two-worker rerun passed. These results do not establish any provider's live success rate.
