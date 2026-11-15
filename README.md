# Super Travel · Trip Planner

An India trip planner built with React and Express, presented through the Super Travel editorial design system. Choose places and transport hubs, compare journeys from bundled transport snapshots, edit fare/stay/local/meal estimates, then generate an itinerary with Gemini. Each journey explains its evidence and buffers, and every fare remains an estimate.

## Quick start

Use Node.js 22.22.2+ in the 22.x line or 24.15.0+, and npm. These commands assume PowerShell and a fresh clone.

### Keyless demo

```powershell
npm install
Copy-Item .env.example .env
$env:MOCK = "demo"
npm start
```

Open [localhost:5173](http://localhost:5173). The header displays **Demo data**. Demo prices and itineraries are deterministic illustrations. Place search still uses Open-Meteo. During an outage, choose hubs from the bundled search.

### Live Gemini

Set the real key in your local .env, leave MOCK unset, and use the configured model.

```powershell
Remove-Item Env:MOCK -ErrorAction SilentlyContinue
npm start
```

The example model is `gemini-flash-lite-latest`. Latest aliases can change behavior over time. Express fails at startup when a configured live provider has no key. Keep the key in the server environment and keep .env ignored.

Vite defaults to port 5173 and proxies API requests to Express on 8787. Change PORT and VITE_DEV_PORT if needed, then restart both processes and reload the browser. Vite may choose another available port.

## Super Travel interface

The interface uses locally served League Spartan, warm off-white/charcoal surfaces and dusty rose accents. A fixed glass navigation leads to the existing planner, with a photographic hero, three-column approach section and staggered destination inspiration. Hover and keyboard focus reveal photo colour. Scroll reveals respect reduced-motion preferences and keep content visible when IntersectionObserver is unavailable. Photos are inspiration rather than predefined packages; gallery links take you to the planner. [Visual verification](docs/SUPER_TRAVEL_UI.md) · [Photo and font credits](docs/DATA_SOURCES.md)

## Features

- State/district and destination pickers, nearby hubs and dataset-only hub search.
- Up to five routes with leg details, duration, transfers and dated evidence.
- Budget, Standard and Comfort fare tiers, manual edits and return/one-way estimates.
- Independent stay, local transport and food choices with a per-leg cost breakdown.
- Approximate arrival/leave-by timing in itinerary generation.
- Editable daily stops, cross-day dragging, keyboard move controls, undo and packing.
- Loading, cancellation, retry, empty states, request cooldowns and cached lookups.
- A visible demo badge and source attribution.

## Architecture and data flow

```mermaid
flowchart TD
  UI[React setup and planner] --> H[Request and lookup hooks]
  H --> API[Express validation and rate limits]
  ROOT[Composition root selects providers] -.-> API
  API --> GEO[Open-Meteo place search]
  API --> DATA[Cached LGD and transport snapshots]
  DATA --> ENGINE[Journey engine and buffers]
  ENGINE --> FARE[Gemini fare estimates and warnings]
  API --> OPTIONS[Gemini stay local and food options]
  ENGINE --> PLAN[Verified journey and approximate timing]
  OPTIONS --> PLAN
  PLAN --> GEMINI[Gemini itinerary JSON]
  GEMINI --> VALIDATE[Server and browser schema validation]
  VALIDATE --> EDIT[Itinerary reducer and cost panel]
```

server/composition.js selects live/demo/fault adapters and dataset access. Routes parse requests and call services; the server calculates route structure and verifies journey IDs and hubs. Gemini receives computed leg facts for fares and verified trip context for itinerary generation. The browser's request IDs prevent stale results from replacing newer ones. [Architecture notes](docs/ARCHITECTURE.md)

## Scripts

| Command | Purpose |
| --- | --- |
| `npm start` / `npm run dev` | Start Vite and Express |
| `npm run start:prod` | Build and serve compressed production assets |
| `npm test` | Unit, UI, HTTP and characterization tests |
| `npm run typecheck` | Blocking production UI, shared and server checkJs |
| `npm run build` | Production frontend build |
| `npm run data:fetch` | Fetch source snapshots into ignored data/raw |
| `npm run data:build` | Build and validate processed snapshots |
| `npm run data:check` | Validate bundled data and print source counts |
| `npm audit` | Check known dependency advisories |

## Environment

| Variable | Purpose and default |
| --- | --- |
| GEMINI_API_KEY | Server-only key, empty in the example |
| GEMINI_MODEL | Defaults to gemini-flash-lite-latest |
| PORT | Express and Vite proxy target, 8787 |
| VITE_DEV_PORT | Requested Vite port, 5173 |
| MOCK | Unset for live generation, demo for keyless illustrations |
| MOCK_STAGE | Optional plan value to isolate generic faults to itinerary generation |

Health returns only `{ ok, mode }`, where mode is demo or live. It contains no credentials.

## Failure handling

Set MOCK in .env or the shell and restart. Add `MOCK_STAGE=plan` to isolate generic faults to the final itinerary stage.

| Mode/case | What the traveler sees and can do |
| --- | --- |
| demo | Demo data badge, illustrative options/fares and a requested-length plan |
| geo-down | Search unavailable, Retry and bundled hub fallback |
| geo-slow | Searching, then the same fallback after the provider deadline |
| geo-empty | No matches, refine the query or use a hub |
| fares-bad-json / fares-fail | Routes remain, edit prices or choose Estimate prices again |
| journeys-empty | A reason for the missing route and Change hubs |
| options-bad-shape / bad-shape | Invalid-response error after one browser retry, then Try again |
| bad-json | Invalid JSON error after one browser retry |
| options-empty / empty | Empty panel with Try again |
| fail | Server error and Try again |
| slow | 50-second server delay; Loading and Cancel, then the 45-second plan/journeys browser deadline (options: 30 seconds) |
| jitter | Loading with stale-response protection |
| wrong-days | A wrong count triggers one corrective browser retry and an error |
| 429 | Retry-After countdown, disabled action until it expires |
| Invalid key/access | Friendly authentication/configuration message |
| Missing model | A model configuration message |
| Provider quota / 5xx / timeout | Friendly quota, temporary-unavailable or timeout message |

Place/hub results are cached in page-session memory for ten minutes per normalized query. One page sends at most 24 uncached lookups per minute, below the server's shared 30-lookup limit. Other tabs and users sharing an IP can still reach that server limit. Planning and journey requests share 10 requests per minute. Health/other API routes have a separate 60-request limit. Requests have a 10 KB JSON cap.

## Costs and fare warnings

Travel sums each selected-tier one-way fare times paying travelers, or times ceil(travelers/4) for vehicle fares. The return toggle doubles travel. Children are charged as adults. Stay is room price × rooms × max(days-1,0). Meals, local transport and activities use the selected pricing basis. The optional contingency adds 10%.

Model fares must be finite, positive and at most 1e9. Unordered tiers are normalized. Unusual per-km estimates receive a non-blocking Check this estimate warning. Relative checks compare the same mode and tier within one response. Broad INR-only diagnostic bounds are documented in [fare references](docs/FARE_REFERENCE_RANGES.md). These ranges require human review and do not establish actual market prices.

## Data sources and licenses

Attribution covers Open-Meteo / GeoNames, OurAirports, datameet railways, OpenFlights and LGD. The committed data license record lists CC BY 4.0 location data, public-domain airport data, CC0 railway data, ODbL/DbCL flight data and GODL-India LGD data. The hosted free geocoder has non-commercial terms. [Sources and license details](docs/DATA_SOURCES.md)

## Known limitations

- Rail matches use a 2016 timetable snapshot, flight hints use 2014 data, and route coverage has regional gaps. [Data QA](docs/DATA_QA.md)
- Availability badges do not establish current service or seats. Verify on IRCTC or the airline/search site.
- Road distances, buffers, fares and activities are approximate. The app performs no currency conversion.
- Four departure buckets use 08:00, 13:00, 18:00 and 22:00 anchors. They are planning approximations.
- An in-progress browser cancellation can leave the server finishing an upstream request.
- Trip edits are held in memory. Reloading clears them. Optional persistence was not implemented.
- JSDOM axe checks do not establish full computed color contrast, assistive-technology behavior or physical-phone usability.
- The type check includes production UI but retains the project's strict:false JavaScript policy.
- Route plausibility, the diagnostic fare ranges, physical-phone checks and user authorship details require human review. [QA report](docs/QA_REPORT.md)

## Where to start reading the code

1. [App.jsx](src/App.jsx) for step state and screen composition; follow its useTripPlanner hook for lifecycle.
2. [TripForm.jsx](src/features/setup/TripForm.jsx) for setup and validation.
3. [useGenerate.js](src/hooks/useGenerate.js) for request lifecycle protections.
4. [shared/schemas.js](shared/schemas.js) for request contracts.
5. [server/app.js](server/app.js) for HTTP mounting; follow server/composition.js for provider selection.
6. [journeys/engine.js](server/journeys/engine.js) for route construction.
7. [costs.js](src/lib/costs.js) for cost arithmetic.
8. [itineraryReducer.js](src/itineraryReducer.js) for editing and undo.

## Verification and interview preparation

Final-structure checks passed 271 tests in 28 files on three consecutive clean-install runs, with passing typecheck/build and zero audit vulnerabilities. All 16 mock modes were checked in the browser and all six live cases eventually passed after provider retries. The full refactor adds 0.35% raw asset bytes, and startup timings vary; those acceptance limits are recorded rather than hidden.

[Final report](docs/MASTER_REPORT.md) · [Baseline](docs/BASELINE.md) · [QA](docs/QA_REPORT.md) · [Refactor plan](docs/REFACTOR_PLAN.md) · [Interview guide](docs/INTERVIEW_GUIDE.md) · [Demo script](docs/DEMO_SCRIPT.md)

## AI usage and authorship

OpenAI Codex implemented and checked the requested repository changes. Its tools included shell/Git, Python PDF extraction, browser automation, Vitest/V8 coverage, axe, Babel source analysis, madge, jscpd and depcheck. Gemini supplies runtime estimates and itineraries.

An earlier README credited Google Antigravity for review and QA. **[USER CONFIRMATION REQUIRED — identify every AI tool you used, its contribution, and the code or reasoning you wrote or changed yourself.]** These authorship details are UNVERIFIED until confirmed.

## Time spent

**[USER TO FILL — actual time spent. No hours have been invented.]**

## Price sources and comparison links

Fares (per tier), stay rates, and daily local transport rates carry `{ amount, source, verifiedAt? }`. Legacy numeric or source-less saved/demo prices load as `ai-estimate`. The model cannot mark its own output as `user-verified`. Food and activity estimates retain their existing numeric model.

Use **Compare prices** to open a provider in a separate tab, then enter **Price you found**. Prices change often. Check the site, then enter the price you find. Enter an amount in the displayed currency and unit: fares are one-way per traveler/vehicle, stays are per room per night, and local transport uses its displayed daily basis. This app does not convert a price copied from another currency or booking total.

An entered amount from 0 to 1,000,000,000 becomes **Verified by you**, with a timestamp. This means the traveler supplied it; the app has not checked the site, quote, availability, taxes, or booking conditions. Clear the input or use **Reset** to restore the retained original AI estimate. Overrides remain in the current planning session; refreshing or generating new options does not persist them.

The cost panel counts selected journey legs at the selected tier, the selected stay when there are overnight nights, and selected local transport. Missing fares count as unverified. Unselected options, food, activities, additional travelers, and return-trip multipliers do not add to this count. A count of fully verified prices is not a guarantee that the entire budget is verified.

Comparison uses public search pages for IRCTC, Google Flights, Skyscanner, redBus, Booking.com, Hotels.com, and Uber for cab legs. All are generic, without prefilled trip parameters or affiliate IDs: a documented public prefill contract has not been established for these implementations. There is no booking API integration, scraping, automatic price lookup, or live-price promise. Remote landing pages and availability were deliberately not tested. See [price comparison verification](docs/PRICE_COMPARE.md) and [data sources](docs/DATA_SOURCES.md).

## Ordered LLM fallback

Gemini remains the default (`LLM_PROVIDERS=gemini`). Set `LLM_PROVIDERS=groq,gemini` to try Groq first. Supported names: `gemini`, `groq`, `mistral`, `openrouter`, `cerebras`. Set each listed provider's `<NAME>_API_KEY` and `<NAME>_MODEL` in the server environment; Gemini retains its existing model default. Other models are deliberately explicit so configuration does not silently select a paid model. No new service or SDK is required; use your existing free-tier keys and model access. Account quotas and pricing remain provider controlled.

Unknown names, missing keys or missing non-Gemini models fail startup. Only the allowlisted `MOCK` modes in `.env.example` bypass required keys/models for keyless testing; provider lists are always validated. Unset or empty `MOCK` selects live mode. `off` and typos fail startup. Never put keys in `VITE_` variables. Health returns `{ ok, mode, providers }` with the configured order and no credentials or models. Answer logs contain only the provider name; credential failures emit a configuration warning.

`LLM_PROVIDER_TIMEOUT_MS` defaults to 12000 (positive integer, maximum 28000). `LLM_TOTAL_BUDGET_MS` defaults to 40000 and must be an integer from 1 to 44999, strictly below the 45-second browser deadline for `/api/plan` and `/api/journeys` (including structure/fares). One shared aggregate AbortSignal covers every provider; each whole attempt, including correction retries and body reading, gets the smaller of its configured timeout and the remaining budget. No later attempt or late success is accepted after expiry. Options retain their 30-second browser deadline and cap the effective server budget at 28000 ms. Lookups retain their existing behavior. Cancel still aborts the browser request. `MOCK=slow` waits 50 seconds so the browser timeout remains testable; ordinary demo remains fast. Vercel maxDuration stays 60 seconds, above every allowed server budget.

Fallback advances only on network failures, timeouts, HTTP 429/5xx and empty bodies. HTTP 401/403 warns and skips the provider. Other HTTP errors and invalid JSON/schema/day counts stop after the existing correction policy. JSON mode is requested, prompts say JSON only, and all output still passes strict validation. The same client handles plans, local options and fare estimates. Caller response shapes and sanitized Retry-After handling stay intact.

`MOCK=llm-primary-down` exercises a failed first provider followed by a successful deterministic second provider; with one configured provider it adds a synthetic mock secondary. `MOCK=llm-all-down` exercises exhaustion. Existing demo/fault modes are retained. These new modes are reported as demo and need no keys.

For isolated live comparison set one provider at a time, leave MOCK unset, and run `node scripts/compare-llm.mjs`. It repeats the six scenarios in [LIVE_RUNS](docs/LIVE_RUNS.md), including fourteen days, and saves `docs/LLM_COMPARISON.<provider>.md`. Optional scenario numbers (1–6) select a subset. Run sequentially to respect per-minute limits; wait for your account's quota reset before rerunning 429s. The report records each plan's upstream/app HTTP result, strict valid JSON fraction across attempts, day counts, internal retries and plan latency. The north-east scenario additionally exercises live options and fares; other scenarios use local options to isolate generation. See [comparison status](docs/LLM_COMPARISON.md) and [official API sources](docs/DATA_SOURCES.md).

## Deployment

Render is the primary target; Vercel is the secondary static frontend + Express Function target. Follow the [manual deployment guide](docs/DEPLOYMENT.md) for the exact settings, environment tables, official documentation citations, demo/live switch, rollback and troubleshooting. See [readiness audit and resolutions](docs/DEPLOY_READINESS.md) and [verification/commit report](docs/DEPLOY_VERIFICATION.md).

Build with `npm ci --include=dev && npm run build`; production starts with `npm run start:prod` (server only). Use Node 24.22.0 / Render `NODE_VERSION=24.22.0`. Initial hosted configuration is `NODE_ENV=production`, `MOCK=demo`; no provider keys are required. Live mode requires every selected provider's credentials/models. `MOCK=off` is invalid.

- Primary URL: `https://<your-render-service>.onrender.com` — not deployed yet.
- Secondary URL: `https://<your-vercel-project>.vercel.app` — not deployed yet.

After deployment run `BASE_URL=<origin> npm run smoke` (PowerShell: `$env:BASE_URL='<origin>'; npm run smoke`). Local checks: `npm run verify:production`, `npm run validate:render`, `npm run validate:vercel`, `npm run trace:vercel`. Automatic deployment is disabled in both configurations. No credentials, push, login or deployment were used in preparing these files.
