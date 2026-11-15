# Deployment: Render primary, Vercel secondary

Prepared and official documentation checked on **15 November 2026**. All actions below are **manual steps for the owner**. No account login, token use, push, hosted build, or deployment was performed while preparing this branch. Read [the original audit](DEPLOY_READINESS.md) and [verification report](DEPLOY_VERIFICATION.md) for local evidence and limits.

## What is ready

Render runs one Node process serving Vite's `dist/` and Express APIs. Build and start are separate:

```sh
npm ci --include=dev && npm run build
node server/index.js
```

`npm run start:prod` is also server-only. `npm start` retains the normal Vite + Express development workflow. Never use `npm start` as the hosted start command. Production listens on `0.0.0.0` and the supplied `PORT`, trusts one proxy, drains SIGTERM for at most five seconds, and validates configuration before listening.

Vercel serves `dist/` statically and invokes only `api/index.js` for APIs. It exports the same Express app without starting a listener. `api/`, `vercel.json`, tracing tools and their tests are isolated from the Render entry point. No booking, price, itinerary, or UI features were added.

URLs to replace after your deployments:

- Render: `https://<your-render-service>.onrender.com`
- Vercel: `https://<your-vercel-project>.vercel.app`

## Local verification and exact commands

Use Node **24.22.0**, the `.nvmrc` pin and Render `NODE_VERSION` value. Every locked dependency's Node engine accepts it. jsdom 31 and w3c-xmlserializer require `^22.22.2 || ^24.15.0 || >=26.0.0`; the repository now matches that requirement. The requested lower minimum could not be justified without changing dependencies. Node 25 is excluded. Node 26.13.1 also passed the full suite, build and local production smoke.

```sh
npm ci --include=dev && npm run build
npm test -- --maxWorkers=2 --reporter=dot
npm run typecheck
npm run validate:render
npm run validate:vercel
npm run trace:vercel
npm run verify:production
npm run check:secrets
npm audit
```

Schema validation downloads **public, unauthenticated schemas only** and caches them in `artifacts/deployment-validation/`. Later, `npm run validate:render -- --offline` and `npm run validate:vercel -- --offline` reuse those files. Render validation uses its unchanged [published Blueprint schema](https://render.com/schema/render.yaml.json), the method identified by the [Blueprint reference](https://render.com/docs/blueprint-spec#validating-blueprints). Vercel's [published schema](https://openapi.vercel.sh/vercel.json) currently labels itself draft-04 but contains three numeric exclusive bounds from a later draft. The validator translates those three bounds to equivalent draft-04 constraints and records the original schema hash; no project setting or constraint is discarded.

`verify:production` launches the exact Blueprint start command with production/demo settings, a temporary port, and **no inherited provider keys or .env**, runs the smoke checks, and closes its child. It does not deploy. Windows termination is not evidence of Linux OS-delivered SIGTERM; separate tests exercise the handler, active-request draining, repeated signals and the five-second bound.

To start manually in PowerShell after building:

```powershell
$env:NODE_ENV = 'production'
$env:MOCK = 'demo'
$env:PORT = '8787'
node server/index.js
```

In another terminal:

```powershell
$env:BASE_URL = 'http://127.0.0.1:8787'
npm run smoke
```

POSIX equivalent: `BASE_URL=http://127.0.0.1:8787 npm run smoke`. Replace BASE_URL with either hosted origin after deployment. The smoke is safe in demo or live mode: it calls health/states only, never a paid or credential-dependent generation endpoint. It checks 21 conditions, including JS delivery/key patterns, gzip, caching, unknown queries, rate headers and JSON API 404. Any failure exits nonzero. Warm a sleeping Render service and retry if its platform loading page appears.

## Render: Blueprint route (preferred)

First review the local commits. When you decide to publish them, **you** must push the branch to your Git provider; this preparation did not do so. If keeping this branch name, the manual command is `git push -u origin deploy/render-vercel`.

1. Sign in yourself at the [Render Dashboard](https://dashboard.render.com/).
2. Click **New > Blueprint**, connect the repository, and select `deploy/render-vercel`. Use root `render.yaml` and give the Blueprint a name.
3. Review the proposed **single web service** and the settings below. Choose a unique service name if needed.
4. Enter secret values only in Render's prompts. For demo, leave unused keys blank if permitted; if a required prompt insists on text, `unused-in-demo` is a noncredential placeholder. Do not supply real unused keys.
5. Click **Deploy Blueprint** when you are ready for the first real deployment. Watch build/start logs, then open `/api/health` and run the hosted smoke.

These creation controls and branch/path selection are documented in [Render Blueprints](https://render.com/docs/infrastructure-as-code). `sync: false` prompts happen only at creation; add later secrets through the service Environment page. Blueprint-defined values overwrite conflicting dashboard values on a later sync: record demo/live changes in your Blueprint too. See [secret synchronization and service fields](https://render.com/docs/blueprint-spec).

| Blueprint setting | Repository value |
| --- | --- |
| type / runtime / plan | `web` / `node` / `free` |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `node server/index.js` |
| Health Check Path | `/api/health` |
| Auto-deploy trigger | `off` |
| NODE_ENV / NODE_VERSION / MOCK | `production` / `24.22.0` / `demo` |
| All five provider API keys | `sync: false`; no credentials in YAML |

The schema validates these fields. `PORT` is intentionally omitted from YAML: use Render's supplied port. Its web services require `0.0.0.0` and normally expose `PORT=10000`; [port binding](https://render.com/docs/web-services#port-binding) explains this. `NODE_VERSION` takes precedence over `.nvmrc` and package engines according to [Render Node versions](https://render.com/docs/node-version).

## Render: manual service route (alternative)

Do this **instead of** creating a second service with the Blueprint.

1. Dashboard **New > Web Service > Git Provider**; connect/select this repository.
2. Select branch `deploy/render-vercel`, Language **Node**, repository root, and a unique service name. Choose **Free**.
3. Enter the exact build and start commands in the table above.
4. Under **Advanced**, set Health Check Path `/api/health` and the environment variables in the next table. Do not override `PORT`.
5. Click **Create Web Service** when ready. On its Settings page set **Auto-Deploy > Off**. Review logs and run hosted smoke.

The form fields and initial deploy action are verified against [Render Web Services](https://render.com/docs/web-services) and the [Express quickstart](https://render.com/docs/deploy-node-express-app). Auto-deploy **Off** and later **Manual Deploy** actions are documented in [deploy controls](https://render.com/docs/deploys). `free` is suitable for a personal demo: Render explicitly advises against production-critical use. It sleeps after 15 minutes idle and may take about a minute to resume; local timings below exclude that delay. See [Free-service limits](https://render.com/docs/free).

### Render environment table

Manage values on **service > Environment > Add Environment Variable**, then save/redeploy as needed; see [Render environment variables](https://render.com/docs/configure-environment-variables). All names below are server configuration except the development-only port. Never prefix keys with `VITE_`.

| Variable | Secret? | Demo / live value or action |
| --- | --- | --- |
| `NODE_ENV` | No | `production` |
| `NODE_VERSION` | No | `24.22.0` (platform runtime pin) |
| `PORT` | No | Platform supplied; leave unset yourself |
| `MOCK` | No | `demo`; delete/unset or empty for live |
| `MOCK_STAGE` | No | Unset normally; only `plan` accepted if supplied |
| `LLM_PROVIDERS` | No | `gemini` default; e.g. `groq,gemini` after configuring both |
| `LLM_PROVIDER_TIMEOUT_MS` | No | `12000` default; integer 1–28000; capped to remaining aggregate budget |
| `LLM_TOTAL_BUDGET_MS` | No | `40000` default; integer 1–44999, strictly below the plan/journeys 45000 ms browser deadline; options cap at 28000 |
| `GEMINI_API_KEY` | **Yes** | Not needed in demo; required if Gemini selected live |
| `GEMINI_MODEL` | No | `gemini-flash-lite-latest` default; choose an account-supported model |
| `GROQ_API_KEY` | **Yes** | Required only if Groq selected live |
| `GROQ_MODEL` | No | Explicit nonempty account-supported model if Groq selected live |
| `MISTRAL_API_KEY` | **Yes** | Required only if Mistral selected live |
| `MISTRAL_MODEL` | No | Explicit nonempty model if Mistral selected live |
| `OPENROUTER_API_KEY` | **Yes** | Required only if OpenRouter selected live |
| `OPENROUTER_MODEL` | No | Explicit nonempty model if OpenRouter selected live |
| `CEREBRAS_API_KEY` | **Yes** | Required only if Cerebras selected live |
| `CEREBRAS_MODEL` | No | Explicit nonempty model if Cerebras selected live |
| `VITE_DEV_PORT` | No | Local development only, default 5173; do not set on the host |

No optional POI key is read by this application. Open-Meteo is keyless. No rate-limit environment variables exist: planning is 10/minute, lookups 30/minute, health/unknown APIs 60/minute per client, with a 10 KB JSON limit. The `.env.example` inventory matches these application reads; NODE_VERSION is platform-only, not an application read.

## Vercel: static frontend plus one function

The current [Express-on-Vercel documentation](https://vercel.com/docs/frameworks/backend/express) supports default exports and describes its native Express entrypoint names. It also says static serving belongs to the CDN. This repository deliberately uses **Other**, not native Express detection: the Vite output is static and root `api/index.js` is a generic Node Function. The [Node runtime guide](https://vercel.com/docs/functions/runtimes/node-js) and [advanced Node entrypoint reference](https://vercel.com/docs/functions/runtimes/node-js/advanced-node-configuration) document root `api/` files and default function exports. Do not rename the normal server entry to a root `index.js` to trigger a second framework path.

1. Sign in yourself. Dashboard **Add New > Project**, select/import the reviewed repository. Use its repository root, not `src`, `server`, `api`, or `dist`.
2. Select Framework Preset **Other**. Confirm Install Command `npm ci --include=dev`, Build Command `npm run build`, Output Directory `dist`; these are also in `vercel.json`. No start command is needed. See [project creation](https://vercel.com/docs/projects/managing-projects) and [build/output/install settings](https://vercel.com/docs/builds/configure-a-build).
3. Add `NODE_ENV=production`, `MOCK=demo`, and `LLM_PROVIDERS=gemini` for **Production and Preview** before building. Add real keys only when switching that environment to live. See [environment scopes](https://vercel.com/docs/environment-variables).
4. Click **Deploy** for the import when ready. If import uses the repository default branch, do not treat that result as this branch's verification. Open **Settings > Environments > Production > Branch Tracking**, set `deploy/render-vercel`, and save. Then use **Deployments > Create Deployment**, enter `deploy/render-vercel` or the reviewed SHA, choose its production branch configuration, and confirm. Automatic Git deployments remain disabled in the checked-in config. These branch/manual controls are documented in [Git deployments](https://vercel.com/docs/git) and [manual dashboard deployments](https://vercel.com/changelog/manually-create-deployments-by-commit-or-branch-in-the-dashboard).
5. Under **Settings > Functions**, verify Fluid Compute and the resulting function duration. Checked-in `fluid: true` enables it and `functions.api/index.js.maxDuration: 60` sets our limit. See [Fluid configuration](https://vercel.com/docs/fluid-compute) and [duration configuration](https://vercel.com/docs/functions/configuring-functions/duration).
6. Inspect the build output: exactly one Node API function (`api/index.js`) plus static files. Confirm the actual build/runtime Node version. Run hosted smoke and check a 14-day demo in the browser. No hosted result is claimed by this guide.

**Node selection:** Vercel supports major versions and rolls minor/patch versions automatically. A package engine range can override the dashboard and selects its highest available matching major; this range can resolve to **26.x**, even if the dashboard says 24.x. Node 26.13.1 was tested locally. `.nvmrc` and Render's NODE_VERSION do not pin Vercel. To deliberately stay on 24.x later, narrow the repository engine policy in a reviewed change; do not silently assume the dashboard overrides it. See [Vercel Node selection](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).

### Vercel environment table

Set through **project > Settings > Environment Variables**, selecting Production/Preview as appropriate. Changes affect a new deployment, not an already built one; [environment documentation](https://vercel.com/docs/environment-variables) describes the scopes. Keep all keys server-side.

| Variable | Secret? | Vercel value or action |
| --- | --- | --- |
| `NODE_ENV` | No | `production` |
| `NODE_VERSION` | No | Do not set; use Vercel's documented engine selection |
| `PORT` | No | Do not set; functions export a handler, not a listener |
| `MOCK` | No | `demo` initially; unset/empty for live |
| `MOCK_STAGE` | No | Unset normally; only `plan` if supplied |
| `LLM_PROVIDERS` | No | `gemini` default, or configured ordered provider list |
| `LLM_PROVIDER_TIMEOUT_MS` | No | `12000` default; integer 1–28000; capped to remaining aggregate budget |
| `LLM_TOTAL_BUDGET_MS` | No | `40000` default; integer 1–44999, strictly below the plan/journeys 45000 ms browser deadline; options cap at 28000 |
| `GEMINI_API_KEY` | **Yes** | Required if Gemini selected live; absent in demo |
| `GEMINI_MODEL` | No | `gemini-flash-lite-latest` default, or account-supported model |
| `GROQ_API_KEY` | **Yes** | Required if Groq selected live |
| `GROQ_MODEL` | No | Required nonempty model if Groq selected live |
| `MISTRAL_API_KEY` | **Yes** | Required if Mistral selected live |
| `MISTRAL_MODEL` | No | Required nonempty model if Mistral selected live |
| `OPENROUTER_API_KEY` | **Yes** | Required if OpenRouter selected live |
| `OPENROUTER_MODEL` | No | Required nonempty model if OpenRouter selected live |
| `CEREBRAS_API_KEY` | **Yes** | Required if Cerebras selected live |
| `CEREBRAS_MODEL` | No | Required nonempty model if Cerebras selected live |
| `VITE_DEV_PORT` | No | Local development only; do not set on Vercel |

There is no POI key or rate-limit env configuration on this platform either. `BASE_URL` belongs to your local smoke terminal, not either hosted application.

### API rewrites, strict queries and data bundling

`vercel.json` orders API and data-document rewrites before the SPA fallback. `/api` and `/api/(.*)` select `/api/index`; the wildcard is **unnamed**, so Vercel's rewrite compiler adds no `path` query parameter. Named captures would conflict with this app's unknown-query rejection. The [rewrite configuration reference](https://vercel.com/docs/project-configuration/vercel-json#rewrites) documents pattern/query behavior; [rewrites](https://vercel.com/docs/routing/rewrites) explains route selection. Original incoming request paths must reach Express (`/api/health`, not `/health` or `/api/index`); the [official Node handler source](https://github.com/vercel/vercel/blob/main/packages/node/src/serverless-functions/serverless-handler.mts) forwards the incoming request URL. Local tests compile the real rules and separately invoke the exported handler on original paths. Actual edge-to-function forwarding remains a hosted smoke check, not something this offline test can prove.

The frontend is read from `dist`, not Express static middleware. Broad static no-cache plus immutable asset headers are configured in Vercel; Express has matching policies for Render. Vercel negotiates Gzip/Brotli according to [CDN compression](https://vercel.com/docs/how-vercel-cdn-works/compression); smoke explicitly requests gzip.

`functions.api/index.js.includeFiles` covers processed JSON, the gzip graph and `docs/DATA_SOURCES.md`, using the [includeFiles option](https://vercel.com/docs/project-configuration/vercel-json#functions). The API entry also contains explicit existence checks with literal module-relative URLs so **raw nft tracing** sees the shared loader's dynamic filenames without parsing data twice. `data/raw`, tests and frontend files are excluded from the function. No runtime download/build-data step is required.

Run `npm run trace:vercel` offline after npm ci. It calls [nodeFileTrace](https://github.com/vercel/nft), writes the **entire raw file list** to `artifacts/deployment-validation/vercel-traced-files.txt`, and fails on any missing dataset. The verified trace had 540 files, approximately 8.1 MB, no warnings, and all ten required files:

```text
server/data/airports.json
server/data/districts.json
server/data/flightRoutes.json
server/data/junctionGraph.json.gz
server/data/majorJunctions.json
server/data/provenance.json
server/data/report.json
server/data/stateAliases.json
server/data/states.json
server/data/stations.json
```

This is about 7.71 MiB before Vercel's final packaging, under its standard 250 MB uncompressed function limit. Hosted bundle identity is unverified; see [function limits](https://vercel.com/docs/functions/limitations). The offline rewrite utility uses a scoped `path-to-regexp` 6.3.0 override because its original 6.1.0 dependency triggers an audit advisory. Both compilers accept these simple rules; full tests and npm audit pass with the patch.

### Duration, cold starts and instance state

On current **Hobby with Fluid Compute**, maximum function duration is **300 seconds**, also the default. Without Fluid, the older documented Hobby settings are 10 seconds default and 60 seconds maximum. This setup explicitly enables Fluid and sets **60 seconds**, rather than assuming a default. The [current duration reference](https://vercel.com/docs/functions/configuring-functions/duration) documents the Fluid ceiling; [Vercel's limits change](https://vercel.com/changelog/higher-defaults-and-limits-for-vercel-functions-running-fluid-compute) explains the increase. Do not use the Pro/Enterprise 1800-second beta limit for Hobby.

Keyless Windows/Node 24.22.0 measurements from `npm run measure:deployment`:

| Measurement | Observed result |
| --- | --- |
| 14-day demo, three HTTP requests | 91.9 / 22.6 / 13.9 ms; all 200 with 14 days |
| Slow 14-day mock (intentional browser timeout) | 50015 ms; 200 with 14 days |
| Injected three-provider outage, no real network | 36019 ms; sanitized 502, below 40000 ms budget |
| Fresh dataset module import, five child processes | 117–299 ms |
| Dataset parsing, gunzip, validation and indexes | 340–675 ms |
| Dataset load RSS increase | approximately 107–117 MiB |
| Fresh Vercel entry import | 811 ms; 919 ms including process launch |
| Function process RSS after initialization | approximately 195 MiB |

The updated outage time is **36.019 seconds**, compared with 42.677 seconds before this fix. Three 12000 ms per-provider attempts finish before the 40000 ms aggregate deadline; 50000 ms slow-mock timing remains intentionally outside it.

**Time-budget fix:** the previous 42.7-second outage sample exceeded the old intended 28-second budget. The shared aggregate deadline now uses one AbortSignal across all provider attempts, with monotonic time checks before starting attempts, retrying and accepting results. Per-attempt timeout is min(LLM_PROVIDER_TIMEOUT_MS, remaining aggregate time). The signal reaches fetch and response-body readers, including compatible providers; deadline cancellation interrupts stalled reads. Late results cannot become successes or trigger later work.

`LLM_TOTAL_BUDGET_MS` defaults to **40000** and is validated as integer **1–44999**, strictly below the **45000 ms** browser deadline for `/api/plan`, `/api/journeys` and its structure/fares routes. Options retain their **30000 ms** browser deadline with effective provider budget min(configured total, **28000 ms**); lookups keep existing behavior. Cancel still aborts the active browser request and clears its deadline. `MOCK=slow` deliberately waits **50000 ms**, beyond either browser deadline; it is a fault simulation and intentionally bypasses live-provider budgeting. Ordinary demo remains fast.

Vercel maxDuration remains **60 seconds**, exceeding even the largest accepted server budget (44.999 seconds); the 40-second default leaves 5 seconds before the plan/journeys browser deadline. These local measurements exclude hosted provisioning and do not certify live-provider performance. Like all JavaScript timer deadlines, cancellation cannot preempt synchronous event-loop blocking or OS suspension; elapsed-time guards reject late results once execution resumes. Hosted browser/live verification remains required.

Datasets, geocoder caches and default rate-limit counters are **per process/instance**, reset on cold starts, and are not globally shared across scaled Vercel functions. Fluid may run concurrent requests in one instance, but not one global instance: [Fluid global state](https://vercel.com/docs/fluid-compute#isolation-boundaries-and-global-state) describes this. [express-rate-limit's MemoryStore documentation](https://express-rate-limit.mintlify.app/overview) explicitly explains multi-instance inconsistencies. Treat the limiter as per-instance abuse protection, not a global provider-quota guarantee. A shared external store would be the smallest architectural fix for a required global quota, outside this no-new-features task. **Recommend Render as primary** for simpler process/cache/IP behavior; use Vercel as a secondary personal demo unless its live timings and instance behavior meet your needs.

## Switching demo and live

For demo, `MOCK=demo` needs no credentials; normal place search still calls Open-Meteo. For live, configure every selected provider's key and model, then remove/empty MOCK and redeploy. Example order `groq,gemini` requires GROQ_API_KEY, GROQ_MODEL and GEMINI_API_KEY; Gemini has its documented application model default. Provider names must be supported and unique; empty list entries fail. Unknown modes including `off`, case changes, whitespace and typos fail before listening. Missing keys/models fail clearly without printing their values. Invalid API credentials can only be discovered by a real provider call; fallback returns sanitized errors and safe provider-name logs.

Supported MOCK values: `demo`, `jitter`, `slow`, `bad-json`, `bad-shape`, `empty`, `fail`, `wrong-days`, `options-bad-shape`, `options-empty`, `geo-down`, `geo-slow`, `geo-empty`, `fares-bad-json`, `fares-fail`, `journeys-empty`, `llm-primary-down`, `llm-all-down`. NODE_ENV accepts production/development/test; PORT must be an integer 1–65535.

Render: save the Environment changes and deploy; also change Blueprint's MOCK/provider/model values before the next Blueprint sync. Vercel: set the correct Production or Preview scope and create/redeploy that environment. Run hosted smoke and a real itinerary yourself; health lists configured providers, not a credential-validity assertion. Never copy local populated `.env` into Git or the frontend.

## Rollback, pause auto-deploy, and optional domain

**Render rollback:** Service **Deploys > successful earlier deploy > Rollback > Rollback to this deploy**. Only retained artifacts are eligible. A dashboard rollback disables auto-deploy; review environment settings before the next ordinary deployment. See [rollback scope and controls](https://render.com/docs/rollbacks). To pause auto-deploy directly, **Settings > Auto-Deploy > Off**. Blueprint already sets `autoDeployTrigger: off`; manual redeploy remains available. See [auto-deploy settings](https://render.com/docs/deploys#configuring-auto-deploys). Keep live/mock YAML values aligned to avoid a later Blueprint sync reverting dashboard changes.

**Vercel rollback:** Project overview **Production Deployment > Instant Rollback**, choose the eligible prior deploy, Continue, review, **Confirm Rollback**. Hobby can roll back to the immediately previous production deployment; environment values are those of the old build. See [Instant Rollback](https://vercel.com/docs/instant-rollback). To pause automatic Git deployments, keep `git.deploymentEnabled: false` in `vercel.json` (already set), covering all branches. To resume later, change it to true in a reviewed commit yourself. Manual dashboard deployment remains the owner action; see [Git deployment controls](https://vercel.com/docs/project-configuration/git-configuration#turning-off-all-automatic-deployments).

**Optional domains:** Render **service > Settings > Custom Domains > Add Custom Domain**, enter the name, save, configure the DNS records Render displays, then verify; see [Render domains](https://render.com/docs/custom-domains). Vercel **project > Settings > Domains > Add Existing**, enter the name and follow the displayed DNS/verification instructions; see [Vercel domains](https://vercel.com/docs/domains/working-with-domains/add-a-domain). Use dashboard-provided records, not hardcoded example DNS. Test HTTPS and rerun smoke on the domain.

## Troubleshooting

| Symptom | Check and smallest correction |
| --- | --- |
| `vite: not found` during build | Use `npm ci --include=dev`; Vite is a dev dependency even with NODE_ENV=production. Do not omit dev dependencies at build time. |
| Render 502 / no open port | Start `node server/index.js`, not Vite or preview. Do not force a custom PORT; server uses platform PORT and 0.0.0.0. See [port binding](https://render.com/docs/web-services#port-binding). |
| Cold start delay / loading page | Render Free may take about a minute to resume; warm health before smoke. Vercel must import/parse datasets per cold instance; local ~1s initialization excludes platform provisioning. See [Render sleep](https://render.com/docs/free#spinning-down-on-idle) and measured results above. |
| Missing dataset file | Confirm all ten processed files are in Git; do not run data:fetch on the host. Vercel must retain literal asset references plus includeFiles; run trace:vercel, inspect raw list and hosted bundle. See [includeFiles](https://vercel.com/docs/project-configuration/vercel-json#functions). |
| `/api` 404 on Vercel | JSON `API route not found` means Express handled it; HTML/platform 404 suggests routing/root/function detection. Root must contain api/index.js and vercel.json. Confirm /api/health retains /api prefix, API rewrites precede SPA, and no named path query is injected. |
| Vercel function timeout | Confirm Fluid enabled and function maxDuration=60; plan ceiling is 300 on Hobby+Fluid. Check provider logs and measured wall time. The browser has a separate 45s plan/journeys deadline (options 30s). Keep LLM_TOTAL_BUDGET_MS below 45000; raising only maxDuration cannot fix a browser timeout. See [duration settings](https://vercel.com/docs/functions/configuring-functions/duration). |
| Rate limit treats everyone as one IP | Ensure NODE_ENV=production; trust proxy is exactly 1. Verify actual forwarding topology; do not set trust proxy=true. Test two separate clients on host; multiple Vercel instances still have separate counters. |
| Wrong Node version | Render NODE_VERSION overrides .nvmrc/engines; use 24.22.0. Vercel picks the highest matching supported major from engines and controls patches; verify logs rather than assuming 24.x. See the two Node-version references above. |
| Startup rejects MOCK/off or provider list | Unset MOCK for live; use the exact allowlist for faults/demo. Supply all selected live keys/models, remove duplicates/empty entries; do not restore the old validation bypass. |
| Smoke says gzip/cache/health missing | Check whether you received a sleep page, access-protection page or platform error first. Use your public production origin. Then inspect Content-Type, Content-Encoding and Cache-Control; do not weaken the smoke to accept an HTML API response. |
| Vercel branch push did not deploy | Intentional: git.deploymentEnabled=false. Use a reviewed manual Git-ref deployment yourself. Render auto-deploy is also off. |

## Owner's next checklist

- [ ] Review `git log --oneline feature/price-compare..deploy/render-vercel`, diffs, audit resolutions and UNVERIFIED items.
- [ ] Publish the reviewed branch yourself when ready; verify the remote SHA before selecting it in either platform.
- [ ] Create **one** Render Free service with the Blueprint **or** manual route; use NODE_VERSION=24.22.0, keyless demo and the exact commands.
- [ ] Wait for health, run `BASE_URL=<Render origin> npm run smoke`, and test a 14-day demo in a browser.
- [ ] Optionally create the Vercel project, explicitly deploy the reviewed branch, verify Other/dist/single function/Fluid/60s and actual Node version, then run smoke and browser demo.
- [ ] Check two real client IPs, proxy topology, CDN headers/rewrites and cold starts on each deployed host. Local tests cannot certify these.
- [ ] If using live mode, enter credentials yourself, select supported models, unset MOCK, redeploy and measure a real 14-day request plus provider outage behavior. Resolve any browser-deadline problem before claiming live reliability.
- [ ] Record real URLs in README. Keep automatic deployments paused until you choose to enable them; learn the rollback action before sending the URL to others.
