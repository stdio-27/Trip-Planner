# Deployment verification and handoff

**Historical preparation snapshot:** the timing findings and 30-second browser deadline below predate the shared-budget fix. See the current [time-budget policy and measurements](DEPLOYMENT.md#duration-cold-starts-and-instance-state).

15 November 2026. Branch: `deploy/render-vercel`. **Local preparation is complete; neither host has been deployed.** Runtime verification target is `a6f74ae`; the subsequent documentation commit does not change runtime code. The [deployment guide](DEPLOYMENT.md) contains official source citations and the exact manual checklist.

## Stages, commits and checks

The planned grouping was shown before committing. Price comparison and UI integration were already committed at the start; no duplicate or empty commits were created. Each new commit below followed a successful full suite; failed attempts were corrected before committing. No deployment changes were included in the first two commits on `feature/price-compare`.

| Stage / group | Commit(s) | Full-suite evidence and other checks |
| --- | --- | --- |
| Existing price comparison | `618ddfa`, `4719008`, `1825ed7` | Already in history before this task; no new uncommitted price code |
| Existing UI integration | `0cdd57e` | Already in history before this task; no new uncommitted UI code |
| Existing LLM fallback | `f2685ab` | 32 files / 364 tests passed before commit |
| Existing docs/config | `813570a` | New separate full run: 32 / 364 passed before commit |
| A historical audit | `eafe642` | New branch created after existing-work commits; 32 / 364 passed |
| B Node engines/pin | `a7cdd1a` | 32 / 364; pin satisfies every locked package engine |
| B startup validation | `c1e7fc8` | 33 / 376; real-process config rejection; typecheck |
| B listener/shutdown | `c7e8d88` | 34 / 378; draining and five-second bound; typecheck |
| B production proxy | `3aa3942` | 35 / 380; forwarded-client separation and nearest-hop tests |
| B caching/compression | `8004b7d` | 35 / 382; static/SPA/API/404, no-cache/immutable/no-store, gzip/identity; typecheck |
| C Render | `9c88e47` | 35 / 382; official unchanged Blueprint schema validation; clean clone exact install/build/start and 21 smoke checks |
| D Vercel | `977da94` | 36 / 384; public config schema with three equivalent draft adaptations; rewrite compiler; exported handler; raw nft includes every data asset; zero audit findings |
| E smoke/measurements | `a6f74ae` | 36 / 384 on Node 26.13.1; build/smoke/typecheck; prior Node 24.22.0 full run also 384; final clean-clone install/build/start/smoke/trace/audit |
| E documentation | This report, DEPLOYMENT.md, README and audit resolutions | Full-suite rerun before documentation commit; no app changes |

Routine warnings: React fetchPriority casing, jsdom's unimplemented canvas call, two removed Zod purity annotations during build, and npm 11's esbuild allowScripts notice. They did not fail the verified runs. No esbuild investigation was continued after the user waived it.

## Reproducible local evidence

Ignored artifacts are not required for runtime and are intentionally not committed:

- `artifacts/precommit-*.log`: separate precommit full-suite runs.
- `artifacts/deployment-validation/render-result.json`: official schema URL/hash and valid result.
- `artifacts/deployment-validation/vercel-result.json`: original schema hash, three equivalent draft-04 bound conversions, valid result.
- `artifacts/deployment-validation/vercel-traced-files.txt`: complete raw nft list (not a manually augmented list).
- `artifacts/deployment-validation/vercel-trace.json`: 538 files, no missing data and no warnings. Byte counts vary slightly with Git CRLF conversion; final clean-clone result was 8,085,836 bytes.
- `artifacts/deployment-validation/timings.json`: five cold dataset loads, cold function entry and five HTTP samples.
- `artifacts/deployment-final-clean/`: clean local clone at a6f74ae, npm ci --include=dev && npm run build, exact node server/index.js start, keyless production 21-check smoke, nft and npm audit verified.

Public schemas were downloaded without authentication. nft runs offline after installation. The patched and original Vercel rewrite compilers produced identical complete routes/headers for this configuration. The patch is scoped to the offline developer utility, not Express's runtime router.

`npm audit` found zero vulnerabilities after a compatible path-to-regexp 6.3.0 override fixed the new rewrite tool's pinned vulnerable dependency. The secret-pattern scanner found no known key/private-key patterns in tracked tree/dist or all 78 reachable commits at that scan (later scans can include the new commits). It prints paths/counts, not matching secret values. This is a bounded heuristic check; ignored local environment files are not uploaded or certified by it.

## Timing findings

All measurements were keyless, on Windows Node 24.22.0; no real provider was called. Three normal 14-day demo responses took 102.5, 24.1 and 13.7 ms. The deliberate slow mock returned a valid 14-day result in 40.015 seconds. A three-provider injected outage returned a sanitized 502 in 42.677 seconds, exceeding the code's intended 28-second timer budget; the measurement alone does not establish the cause. The worst observed request fits the configured Vercel 60-second limit, but it would miss the existing browser's 30-second deadline.

Dataset import cost was 151–168 ms; load/gunzip/validation/index cost 414–515 ms across five fresh processes, adding approximately 116–117 MiB RSS. Whole Vercel entry initialization measured 988 ms, or 1,093 ms including process launch, with about 174 MiB process RSS. These exclude hosting provisioning and suspension/resume delays. See the cited duration/Fluid limits and timeout follow-up in DEPLOYMENT.md.

## UNVERIFIED

1. Real Render/Vercel deployment success, URLs, dashboard/account/plan availability and final Linux runtime versions.
2. Actual CDN-to-function original-path/query forwarding, static cache/gzip behavior, function packaging and all hosted smoke checks.
3. Real client IP/proxy topology on each host and behavior across multiple Vercel instances. In-memory caches/rate counters are per instance, not shared quotas.
4. Actual OS-delivered Linux SIGTERM and startup/cold-start costs on hosting hardware; Windows process termination is not equivalent evidence.
5. Live provider/model/key availability, live fourteen-day latency and outage handling before the browser's 30-second timeout. No credentials were used and no live latency was invented.
6. Unknown/arbitrary secret formats beyond the scanner's patterns; audit status and platform documentation can change after this verification date.
7. Custom domains, TLS/DNS, hosted rollback controls and automatic-deploy pause behavior in the owner's accounts.

## Five most fragile parts

1. **Timing margin:** intended 28-second server budget versus 30-second browser abort, plus cold load and possible late timers. Observed outage took 42.7 seconds. Measure live before claiming reliability; a later tested budget reduction is the smallest corrective step if this persists.
2. **Dataset bundling:** the shared dynamic filenames were invisible to raw nft until explicit Vercel-only references were added. Keep references, includeFiles and the trace check aligned when datasets change.
3. **Proxy/instance boundaries:** trust exactly one production hop; verify the host actually supplies that topology. Vercel's in-memory limiter is per instance and cannot enforce a global provider quota.
4. **Node selection:** Render pins 24.22.0; Vercel may select 26.x from engines and update patches independently. Both tested majors work locally, but hosted versions remain to verify.
5. **Platform cold starts and routing:** Render Free sleeps; Vercel must initialize datasets on cold instances and route API paths ahead of SPA. A loading/protection page can look like an API failure. Hosted smoke is the acceptance gate.

## Exact manual handoff

Follow the ordered [owner checklist](DEPLOYMENT.md#owners-next-checklist). Review commits, push the branch yourself when ready, create one Render service with the documented settings, and run hosted smoke plus a browser 14-day demo. Optionally repeat on Vercel using the reviewed branch, Other/dist/single function, Fluid and 60 seconds. Verify two real client IPs and cold starts. Only then enter live credentials yourself and measure the live browser flow. Replace URL placeholders and keep auto-deploy paused until you choose to enable it.

No pushes, deployments, platform logins, provider calls with real keys, or token use occurred during preparation.

## Shared time-budget fix — 15 November 2026

This follow-up supersedes the earlier timing policy above. One shared aggregate AbortSignal and monotonic expiry checks cover provider attempts, correction retries and response-body reads. LLM_TOTAL_BUDGET_MS defaults to 40000, validates integer 1–44999, and is always below the 45000 ms plan/journeys browser deadline. Options keep a 30000 ms browser deadline and cap their effective server budget at 28000 ms. Lookup behavior and Cancel are preserved. MOCK=slow now waits 50000 ms. Vercel remains at 60000 ms, above every accepted server budget.

Final local validation: **397 tests in 37 files passed on Node 24.22.0 and Node 26.13.1**; typecheck, production build, 21-check production smoke, offline platform-schema validation and raw nft tracing passed. The real-timer HTTP test exhausts three providers within a short aggregate budget; other tests cover aggregate expiry, shared signal identity, no later starts/late successes, second-provider success after a slow first, streaming cancellation, browser endpoint deadlines, Cancel and startup validation.

Re-run `npm run measure:deployment`: the injected three-provider outage returned a sanitized 502 in **36.019 seconds**, below the 40-second server budget and 45-second browser deadline (previously 42.677 seconds). The intentional slow mock returned a 14-day result in **50.015 seconds** and still exceeds the browser deadline. Current measurements and the updated environment tables are in DEPLOYMENT.md; raw timings include the configured deadline metadata. Final nft trace: 540 files / 8,089,425 bytes, no missing datasets or warnings. No hosted deployment, real provider credentials, push or login was used. Event-loop/OS suspension cannot be preempted by JavaScript timers; late-result guards prevent further attempts or accepted success once execution resumes.
