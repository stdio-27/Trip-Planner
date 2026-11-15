# Deployment readiness — Stage A

Audit date: 2026-11-15 (Asia/Calcutta). **Overall: FAIL — do not deploy yet.**

Stage A is report-only. Stages B–E are pending the user's **go**. No application fixes, commits, push, platform login, token use, or deployment commands were performed. No platform settings are proposed here; official Render/Vercel documentation verification and citations in `docs/DEPLOYMENT.md` belong to the later authorized stages.

## Scope and reproducibility

- HEAD: `0cdd57e` (`style(ui): integrate Super Travel with price comparison`). Existing uncommitted changes were present in `.env.example`, README, data documentation, server startup/composition/app/config/fare/Gemini code and tests, plus new LLM provider modules and comparison files. These were preserved. Results for the working tree must not be mistaken for results for the committed checkout.
- Local runtime: Node `v24.22.0`, npm `11.19.1`, Windows. Linux hosting behavior remains unverified.
- Working-tree `npm test -- --reporter=dot`: **32 files, 364 tests passed** after running with local execution access. Initial sandbox run failed due to loopback EACCES and a module-resolution error; the successful rerun supersedes it. React fetchPriority and jsdom canvas warnings remain.
- Working-tree `npm run build`: PASS (166 modules; main JS 343.82 kB, gzip estimate 109.04 kB). Rollup removed two unsupported purity annotations from Zod.
- Clean local clone under ignored `artifacts/deployment-clean-verified`: `npm ci --include=dev` followed by `npm run build` both exited zero. This checks committed HEAD, without the existing working-tree changes. Initial sandbox clone attempts failed; local execution succeeded. No remote checkout, push, or deployment occurred.
- `npm audit --json`: PASS, zero vulnerabilities across all severities. Initial sandbox registry DNS failure was superseded by a successful public-registry query.

## Required checks

| # | Result | Evidence and remaining work |
| --- | --- | --- |
| 1 Production server | **FAIL** | `node server/index.js` starts only Express; `PORT` is read, default 8787. `start:prod` unnecessarily rebuilds; `start` launches Vite and Express. `app.js` serves module-relative `dist/` and API. Production-mode probes returned 200 HTML at `/` and `/deep/link`, JSON 404 at `/api` and `/api/missing`; fallback does not swallow API paths. `server/index.js` calls `listen(port)` without explicit `0.0.0.0`; an explicit application-level bind is missing. No SIGTERM listener, request drain, or bounded graceful shutdown exists. Probe listener explicitly used `0.0.0.0` and is not proof that the normal entry point meets that requirement. |
| 2 Proxy awareness | **FAIL** | No `app.set('trust proxy', 1)` or production branch exists. With `NODE_ENV=production`, `app.get('trust proxy')` returned `false`. Forwarded-IP behavior requires a regression test. |
| 3 Build | **FAIL** | Clean committed checkout install/build passed; `package-lock.json` is tracked. `package.json` engines is `^22.22.2 || >=24.15.0`. `.nvmrc` is absent. No root postinstall exists. Lockfile marks esbuild and optional fsevents install scripts; esbuild's `install.js` contains npm-install/direct-download fallback if its optional binary package is missing. Normal clean install succeeded, but an unconditional guarantee that all dependency postinstalls never require network is not established. Keep optional dependencies and distinguish npm dependency download from postinstall fallback. npm 11 also warned that esbuild's install script was not covered by allowScripts, so this machine does not prove lifecycle execution on a host. |
| 4 Runtime data | **PASS (source checkout)** | All nine JSON inputs and the compressed graph read by `server/data/index.js` are tracked: `states`, `districts`, `stations`, `airports`, `majorJunctions`, `flightRoutes`, `stateAliases`, `report`, `provenance`, plus `junctionGraph.json.gz`. `readData` uses `new URL(..., import.meta.url)`; `loadData` validates and caches them. Runtime imports do not require `data/raw`; raw data is a build-data input and is ignored. Runtime also serves `docs/DATA_SOURCES.md` and `dist/` via module-relative paths. **Serverless bundling is UNVERIFIED:** filenames are dynamically composed, so source-relative paths alone do not prove nft inclusion. Stage D must trace all JSON and gzip files and explicitly include them if necessary. |
| 5 Config | **FAIL** | See inventory below. Unset MOCK with no Gemini key throws `GEMINI_API_KEY is required by LLM_PROVIDERS.` But `readLlmConfig({}, {mockMode:'off'})` and `{mockMode:'typo'}` both accept missing keys, while `serverMode` treats these as live. Every nonempty MOCK bypasses required key/model checks. Empty or malformed provider lists also need deliberate validation. `.env.example` covers currently read application variables, but lacks the required production NODE_ENV documentation and needs validation aligned with supported modes. Provider logs inspected use provider names/status and fixed error messages, not keys or raw upstream bodies; tests exercise redaction. |
| 6 Security and hygiene | **FAIL** | Bounded pattern scan found no matching key/private-key strings across all 68 reachable commits and 191 current-tree files (including dist, excluding dependencies, git metadata and audit clones). This is evidence, not proof against arbitrary or unknown secret formats. `.env*` ignored except `.env.example`. `x-powered-by` disabled and absent in HTTP probes. Root/deep-link HTML and hashed main JS returned `Cache-Control: public, max-age=0`: missing explicit HTML `no-cache` and hashed-asset immutable caching. Main JS gzip observed. Compression filter explicitly excludes `/api/`; one states response nevertheless advertised gzip in the probe, so reconcile API compression behavior before claiming broad coverage. Generic error middleware hides internals; provider tests verify upstream details/key strings do not escape. JSON body limit 10 KB; rate limits 10/30/60 per minute and standard rate headers are configured and tested. Audit: zero vulnerabilities. Secret-pattern coverage and install-hook limitations above remain explicit. |
| 7 Behaviour | **PASS (local and simulated)** | Health returned exactly `{"ok":true,"mode":"demo","providers":["gemini"]}` with no key material. Unknown health query returned 400 `INVALID_QUERY`; states list 200, rate limit header 30; health header 60. Keyless 14-day demo POST `/api/plan` returned 200 and exactly 14 days in about 250 ms (one measurement, not slowest-case evidence). Provider tests cover network errors, timeout, quota, auth/config errors, primary fallback, all-down behavior, and sanitized failure responses. No real live provider calls or credentials were used. Real-provider latency, outages and slowest 14-day timing remain UNVERIFIED for Stage D. |

## Complete environment inventory

This lists code-read application variables, including dynamically selected provider fields. No environment values or credentials were printed. `dotenv/config` loads `.env`; local HTTP probes explicitly used keyless demo configuration with an empty provider environment.

| Variable | Purpose/default | Secret | Evidence |
| --- | --- | --- | --- |
| `LLM_PROVIDERS` | Ordered comma-separated names; default `gemini`. Supported: gemini, groq, mistral, openrouter, cerebras | No | `server/llm/config.js` |
| `LLM_PROVIDER_TIMEOUT_MS` | Per-provider attempt, default 12000; integer 1–28000. Fallback client also has a hardcoded 28000 ms total budget | No | `server/llm/config.js`, `fallback.js` |
| `GEMINI_API_KEY` | Required when live and Gemini selected | **Yes** | `server/llm/config.js` |
| `GEMINI_MODEL` | Default `gemini-flash-lite-latest` | No | same |
| `GROQ_API_KEY`, `MISTRAL_API_KEY`, `OPENROUTER_API_KEY`, `CEREBRAS_API_KEY` | Required when corresponding provider selected in live mode | **Yes** | Dynamic `${prefix}_API_KEY` in same |
| `GROQ_MODEL`, `MISTRAL_MODEL`, `OPENROUTER_MODEL`, `CEREBRAS_MODEL` | Explicit model required for selected live provider, no default | No | Dynamic `${prefix}_MODEL` in same |
| `MOCK` | Unset means live; `demo` supplies keyless responses; multiple failure simulations supported | No | `server/composition.js`, `config.js`, demo planner |
| `MOCK_STAGE` | Optional `plan` isolates mock to itinerary generation | No | `server/composition.js`, demo planner |
| `PORT` | Express port and Vite proxy target; default 8787 | No | `server/index.js`, `vite.config.js` |
| `VITE_DEV_PORT` | Development frontend requested port; default 5173 | No | `vite.config.js` |
| `NODE_ENV` | Required production setting; currently no explicit application read or production trust/cache branch. Framework/dependency behavior may read it | No | Source search; missing from `.env.example` |

No optional POI-key integration or POI-key environment read exists. Open-Meteo geocoding is keyless and remains a network dependency even in ordinary demo mode. No rate-limit environment variables exist: limits and the 60-second window are fixed in `server/middleware.js`. No additional client `import.meta.env` application reads were found. NODE_VERSION is not currently application configuration; platform pinning must be verified in Stage C. Do not invent unused secret variables in platform setup.

## Authorized next work, after go

1. Fix production bind/shutdown and add startup tests; provide a server-only start command.
2. Add production trust proxy and test forwarded-client rate limiting.
3. Pin Node with `.nvmrc`; reconcile dependency lifecycle behavior and validate the final committed checkout.
4. Validate supported MOCK/provider configuration before listening; align `.env.example` and test missing keys/models, invalid modes/lists and safe messages.
5. Add explicit HTML/hashed-asset cache policies, settle compression coverage, and test static/SPA/API boundaries and secret hygiene.
6. Continue Stages C–E with official documentation checks, Blueprint validation, isolated Vercel function and nft tracing, timing measurements, smoke script, deployment guide and README. One small commit per fix as requested; do not fold pre-existing user edits into unrelated commits.

## Pending verification

No Stage B–E implementation or commits yet. Render Blueprint schema/settings, Vercel entry paths/rewrites, Hobby duration/Fluid limits, Linux SIGTERM, dataset cold-load timing, serverless traced files, exact final production entrypoint in a clean clone, hosted compression/cache/proxy behavior and actual deploys remain unverified. A secret pattern scan cannot certify that every possible secret is absent. No actual-host claims are made.

**Gate: wait for the user's go before any fixes or deployment setup.**

## Stage B–E local resolution (15 November 2026)

The Stage A FAIL table above is preserved as a historical snapshot. The user authorized fixes with go and specified strict MOCK validation, normal npm ci acceptance, explicit cache/compression policies and a bounded shutdown. Existing LLM work was committed separately before the deployment branch was created. See [deployment verification](DEPLOY_VERIFICATION.md) for hashes and full-suite results and [manual deployment guide](DEPLOYMENT.md) for official platform citations.

| Original check | Post-fix local result | Evidence |
| --- | --- | --- |
| 1 Production server | **PASS locally** | Server-only node server/index.js; explicit 0.0.0.0 + validated PORT; clean-clone build/start/smoke; production.test.js static/SPA/API/404 assertions; shutdown.test.js real HTTP drain, repeated signals and five-second bound. Actual Linux delivery of SIGTERM remains UNVERIFIED. |
| 2 Proxy awareness | **PASS locally** | Production trust proxy=1, development false; tests exhaust one forwarded client while another remains allowed and reject earlier spoofed-hop separation. Actual platform forwarding topology remains UNVERIFIED. |
| 3 Build | **PASS locally** | Final clean clone a6f74ae: npm ci --include=dev && npm run build; tracked lockfile; dependency-matched engines and .nvmrc=24.22.0. Node 24 and 26 tested. Normal npm ci is accepted per user; esbuild investigation explicitly waived. |
| 4 Runtime data | **PASS locally** | All ten processed assets tracked; raw nft trace includes every JSON and gzip file, no warnings; Vercel-specific literal references and includeFiles added; raw data unnecessary. Hosted bundle remains UNVERIFIED. |
| 5 Configuration | **PASS locally** | Exact MOCK allowlist (off/typos rejected); nonempty distinct known provider lists always validated; selected live keys/models required; NODE_ENV/PORT/MOCK_STAGE validation; startup process tests before listening; .env.example aligned. Key validity itself requires real provider calls. |
| 6 Security and hygiene | **PASS for checked controls** | Known-pattern history/tree/dist scan; no findings. x-powered-by absent, HTML no-cache, hashed assets immutable, API no-store, consistent gzip negotiation tested. Error redaction, 10 KB body limit and rate limits tested; npm audit zero vulnerabilities including dev tools. Pattern scans cannot prove absence of every arbitrary secret format. |
| 7 Behaviour | **PASS locally/simulated** | Health safe mode/provider names, keyless demo and 14-day output validated; provider outages/fallback covered by tests and timed injected outage. No live credentials used. Live latency/reliability, actual platform cold starts and browser deadline margin remain UNVERIFIED. |

Prepared, not deployed. No platform login, tokens, push or deploy command was used. Render/Vercel manual actions are left to the owner. The exact remaining checklist and five fragile areas are in DEPLOYMENT.md and DEPLOY_VERIFICATION.md.
