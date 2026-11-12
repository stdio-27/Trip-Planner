# Change notes

## Phase 1
The hidden three-day preference overrode durations typed into the trip description.
The parser and UI did not shorten plans, but mock responses also ignored the requested duration.
Requests now use a 1–14 day limit and the prompt requires exactly numbered days with at most five stops each.
The server retries a nonempty wrong-day response once with the actual returned count and a corrective instruction.
Demo and delayed mocks now respect days and currency; wrong-days exercises the visible failure path.

## Phase 2
The setup now asks explicitly for origin, destination, days, dates, travelers, rooms, pace, interests and food needs.
A shared pure validator applies the same rules in the browser and on the server.
The day selector is always visible and displays the derived number of nights.
Origin hubs can be left blank so the options step can show inferred assumptions.
Currency defaults to INR and text is trimmed before it reaches the model.

## Phase 3
Both API endpoints now use the same cancellation, timeout and stale-response hook.
The new options endpoint estimates travel, stays, local transport and food before an itinerary is built.
Four radio groups support independent choices, presets and editable prices, including custom empty-group fallbacks.
The screen shows inferred hubs, assumptions and an immediately updating estimate summary.
Demo options work without an API key, and Back preserves the entered form values.

## Phase 4
A pure cost function computes round-trip travel, room nights, local transport, food and per-person activities.
Children count as full-price travelers, rooms default from adult count, and contingency adds ten percent.
The selected combination is validated and sent to the model so itinerary routes reflect those choices.
Stops exclude separately budgeted categories, and removing or restoring stops updates the activity estimate.
Changing setup requires new options; successful replacement results reset selections while cancellation preserves the existing plan.

## Phase 5
Regression tests cover explicit day counts, retries, both request lifecycles, option salvage, edits and cost arithmetic.
A seven-day demo completed the browser flow, including keyboard activation and 360px, 390px and 768px overflow checks.
The audit reports zero advisories and the built bundle contains neither the API key variable nor the configured key.
Automated endpoint and hook checks cover failure modes; not every failure mode or OS color scheme was manually exercised.
Optional localStorage persistence is deliberately omitted so this release keeps session data in memory.

## v2 Phase 1 — strict input foundation
The audit traced every field and removed the unused description alias and international shortcuts.
Shared Zod schemas now reject unknown keys, numeric coercion, out-of-range dates and invalid enum choices.
Numeric controls keep raw edits, block exponent/sign input, clamp on blur and show accessible field errors.
Core/server checkJs now passes; the remaining UI typing categories are listed separately for later work.
The app still uses illustrative demo hubs; Phase 2 waits for real source files instead of inventing geographic data.

## v2 Phase 2 — reproducible data layer
The build downloads and fingerprints public source files automatically, so no manual raw-file placement is required.
LGD state and district totals are compared to the source, and large railway schedules are streamed twice.
Station state inference, junction selection and compressed graph construction are documented with source limits.
The server validates and indexes the committed processed datasets once, with no runtime downloads.
The QA report lists every state, unresolved coverage and isolated junctions before any picker or journey UI is added.

## v2 Phase 3 — places API
The server serves states, districts, airports and major junctions from the bundled snapshots.
Place search uses a replaceable Open-Meteo provider with a five-second deadline.
A bounded cache reuses place lookups while each request applies its own state filter.
Nearby hubs use straight-line distance and search ranks exact codes ahead of name matches.
Validation, mock outages and upstream errors are covered by API regression tests.

## v2 Phase 4 — place and hub pickers
The form now selects origin state and district and commits a destination from the place list.
The shared combobox supports keyboard navigation and ignores responses from superseded searches.
Nearby hub lists and bundled search let users select or opt out of each mode.
The server validates geographic references and resolves selected hub names from the snapshots.
Tests cover keyboard selection, state resets, Back, outage fallback, stale results and request validation.

## v2 Phase 5 — journey engine
The server builds journeys from the bundled rail graph, flight hints and estimated road connections.
Each leg records its evidence, source year and planning buffer so the interface can explain the estimate.
Journey ranking balances duration, changes and a mode-based cost heuristic and limits the result to five candidates.
Gemini receives leg facts for fares while failed estimates leave the route structure available for a fare-only retry.
Fixture and HTTP tests cover rail changes, flight connections, historic evidence, fare validation and north-east coverage.

## v2 Phase 6 — journey selection and travel costs
Journey cards show the route, timing, changes and dated availability evidence before fares load.
Travelers can change the fare tier, edit leg prices and choose a one-way or return journey.
The travel total uses passenger fares or one vehicle per four travelers, with a breakdown by leg.
Fare retries keep the selected journey and edited fares, and changed trip inputs reset the selection.
Stay, local transport and food estimates remain available alongside the travel breakdown.

## v2 Phase 7 — journey timing and itinerary generation
The trip form accepts morning, afternoon, evening or night departure preferences.
Journey timing shows an approximate arrival day and time, and a leave-by time for returns.
The server rebuilds the selected journey, verifies its hubs and computes the timing itself.
The itinerary prompt uses that timing, the selected local transport and the costs already budgeted.
Tests cover the timing instructions, invalid selections and itinerary lengths of one, three, seven and fourteen days.

## v2 Phase 8 — hardening and verification
The production server compresses static assets and uses separate request budgets for lookups and planning.
Place pickers load separately, and keyboard focus follows the active planning step.
Failure mocks and retry controls preserve trip input and previously usable results.
The README describes setup, data attribution, fare evidence, and the recovery paths.
Live Gemini and browser verification results are recorded in the QA documents.

## Stage 1 — baseline and hygiene
We tagged the starting version and checked the same code three times after a clean install.
We measured five server starts with one command and recorded the results and their limits.
We checked tracked data, local files, environment settings and secret patterns without exposing values.
We added temporary-file ignore rules, clarified environment comments and archived two historical documents.
We verified a keyless fresh clone through the full demo flow and recorded the evidence in the baseline report.

## Stage 2 — independent QA audit
We checked the existing requirements and linked each judgment to code or test evidence.
We reproduced an extreme-fare validation gap with an expected-failure regression.
We recorded request retry, demo labeling and accessibility gaps without changing product code.
We saved five representative route outputs with their complete legs and illustrative fares.
We marked physical-device, geographic and live-service judgments that still need verification.

## Stage 3a — audit fixes
We reproduced the high-severity fare overflow before editing the fare schema.
We capped provider fares at the same maximum already used by editable estimates.
We changed the expected-failure regression into a normal passing test.
We preserved tier normalization and the existing partial-failure recovery path.
We recorded the fix against its original QA finding.

## Stage 3b — rate limits and error recovery
We added a visible countdown from the server retry delay and blocked early retries.
We cached normalized place and hub lookups in session memory for ten minutes.
We kept cancellation and stale-response guards around every lookup.
We supplied a safe retry header for provider quota errors without forwarding provider text.
We tested cache expiry, query reuse, countdown completion and sanitized retry headers.

## Stage 3c — fare plausibility warnings
We proposed broad INR warning ranges before adding the documented constants.
We compared each fare per kilometer with the median for the same mode and tier.
We added relative checks for other currencies and skipped division for zero-distance legs.
We preserved flagged estimates and kept every fare editable and every journey selectable.
We tested normal, high, low, single-leg and non-INR cases.

## Stage 3d — configuration clarity
We added a secret-free warning when live generation has no configured key.
We made health responses identify demo or live mode without returning configuration.
We added a visible Demo data badge driven by the backend mode.
We documented keyless and live startup and the changing behavior of latest model aliases.
We tested health shapes, the badge and the startup-warning conditions.

## Stage 3b follow-up — local lookup budget
We checked repeated new queries as well as cached queries against the server limit.
We capped one page at twenty-four uncached lookup requests per minute.
We show the existing countdown while a local request slot is unavailable.
We preserve query cancellation and never spend a slot on a cache hit.
We documented that other tabs and shared IP addresses can still reach the server limit.

## Stage 3e — accessibility and UI checks
We added automated accessibility checks for setup, options and itinerary.
We moved step-change focus to a heading and strengthened visible keyboard focus.
We kept reduced-motion rules and enlarged interactive targets where needed.
We added source credits and a working data-source document link in both serving modes.
We resolved the UI diagnostics and included production UI files in the blocking type check.

## Stage 4 — safety net and refactor plan
We tagged the production state before adding refactor safety tests.
We exercised the full demo flow against a real Node HTTP server.
We captured API response contracts and five fixed cost snapshots.
We measured coverage, source sizes, dependency cycles and static-analysis findings.
We wrote a concrete refactor plan and requested the approval required by the prompt pack.

## Stage 8a — README
We rewrote setup instructions for both keyless demo and live generation.
We documented the actual request flow, scripts and six environment variables.
We listed every fault mode and explained what the traveler can retry.
We linked source licenses, current limits and the code-reading order.
We left the user's authorship confirmation and real time spent as explicit placeholders.

## Stage 8b — architecture and interview preparation
We mapped the actual modules and request paths to source references.
We explained validation, stale responses, cost arithmetic and historical route evidence.
We separated measured behavior from the still-pending refactor proposals.
We wrote module questions, bug-spotting exercises and feature practice drills.
We kept cleanup and refactor logs explicit about the outstanding approval gate.

## Stage 8c — demo recording script
We wrote a three-minute-forty-five-second walkthrough of the current app.
We included setup, route choices, estimate edits and itinerary editing.
We supplied isolated PowerShell commands for the fault demonstrations.
We included cancellation during a slow request and a narrow viewport.
We left recording and physical-device checks as tasks for the user.

## Stage 3e follow-up — focus and labeled targets
We reviewed selector specificity around the keyboard-focus outline.
We changed the original control rule so the darker focus color actually wins.
We expanded labeled radio and checkbox targets without changing their values.
We retained the existing cream, orange and sketch presentation.
We reran tests, UI type checking and the production build before this polish commit.

## Stage 3e follow-up — focus after loading
We reproduced focus falling back to the document after the loading heading disappeared.
We added a regression that failed against the previous behavior.
We now focus the current result heading when generation reaches its next state.
We made result, error and empty headings accept programmatic focus.
We kept cost and stop edits from triggering unrelated focus movement.

## Stage 5 — approved YAGNI cleanup
We removed the unused legacy budget component after confirming it had no caller.
We removed only the CSS selectors rendered by that obsolete component.
We removed two travel-choice exports that had no remaining references.
We kept provider seams, declaration packages and uncertain CSS with their documented reasons.
We preserved the golden demo path, API contracts and fixed cost snapshots.

## Stage 6a — responsibility boundaries
We moved planning transport and provider logic out of the HTTP application factory.
We kept mock responses in a dedicated adapter and preserved their response descriptors.
We moved pure distance arithmetic out of the Express router dependency.
We extracted client orchestration and the existing step markup without changing the DOM.
We kept the golden path, API contracts and cost snapshots as the acceptance boundary.

## Stage 6b — dependency wiring
One composition root now selects live, demo and fault providers.
Routes and services receive their dependencies without reading environment settings.
The public app factory and documented mock modes retain their existing interfaces.
A common HTTP contract runs against demo and HTTP-mocked live planning, places and fares.
All 271 tests, the blocking typecheck and production build pass (stage6b-fixed-checks.json).

## Stage 6c — guarded open/closed review
The engine does not meet the plan's condition for adding a strategy registry.
Keeping its existing helpers avoids an unnecessary abstraction.
All five saved route arrays match the original JSON byte for byte.
The existing engine tests and cost snapshots remain unchanged.
All 271 tests, typecheck and build pass; metrics are in REFACTOR_LOG.md.

## Stage 6d — client interfaces and folders
Existing screens now live beside their features, and pure costs live under lib.
Step screens receive only their view fields and actions.
The planner hook keeps reducer dispatch and pending request refs private.
All 271 tests, typecheck and build pass; browser remove/undo and responsive checks pass.
REFACTOR_LOG.md records the small total bundle growth as an unmet acceptance target.

## Stage 7 — final re-verification
A clean install and three consecutive runs passed all 271 tests.
All sixteen browser mock modes and the fresh-clone demo flow were checked.
All six live scenarios passed after bounded retries for provider 503 errors.
Five startup samples, bundle growth and remote-clone limits are recorded honestly.
Physical-device checks, remote release verification and human fare judgment remain unverified.

## Stage 8 — final documentation alignment
README and architecture notes now describe the approved composition root and feature folders.
The interview guide points to the final planner hook, services and cost module.
The existing timed demo script remains applicable to the verified browser flow.
Historical verification is labelled clearly, and real authorship/time fields remain for the user.
All 32 local Markdown links resolve; unavailable public source links are recorded as unverified.

## Stage 9 — local freeze
The final clean-install, test, typecheck, build and audit gate is recorded.
The submission tag identifies the final local commit without pushing it.
The report preserves provider failures, bundle growth, timing variance and remote limits.
The checklist explains the remaining phone, GitHub, recording and authorship work.
No additional features were added during the freeze.

Price model — Task 1
Fares, stays, and local transport now store an amount and its source.
Legacy numeric prices become AI estimates, and provider output cannot claim traveler verification.
Edited amounts carry traveler verification while the original estimates remain available for reset.
Cost arithmetic reads the amount and confidence counts include missing selected prices.
Validation: 284 tests passed; typecheck and production build passed (artifacts/stage1/price-model-checks.json).

Compare links — Task 2
Train, flight, bus, cab, and stay builders return public search entry points.
No documented public prefill contract was established, so every link deliberately omits query parameters.
No booking site is called, scraped, or given affiliate identifiers by these builders.
Tests cover every builder, independent returned objects, and raw and URL-encoded Unicode input isolation.
Validation: 290 tests passed; typecheck and build passed (artifacts/stage1/price-links-checks.json).

Price entry UI — Task 3
Journey legs, stays and local transport show AI or traveler verification badges and labeled numeric inputs.
A valid edit updates costs; clearing or Reset restores the original estimate, and negative or excessive amounts are rejected.
Each journey leg and stay has isolated-tab comparison links and the requested price-change reminder.
The selected-price count explains self-reported verification; browser checks covered keyboard reset, 360/390px layouts and demo itinerary completion.
Validation: 294 tests passed including entry, reset, tier isolation and axe checks; typecheck and build passed (price-ui-final-checks.json).

Price limitations and sources — Task 4
The README explains self-reported prices, units, session-only edits, reset behavior, and the exact verification count scope.
The data sources document identifies comparison pages as outbound links, with no fetched dataset or affiliate identifiers.
The verification report lists every provider, confirms that none is prefilled, and records the documentation limits.
The report preserves browser evidence, unverified remote and accessibility checks, and five fragile implementation areas.
Validation: 294 tests in 31 files passed; typecheck and build exited 0 (artifacts/stage1/price-docs-checks.json).

## Super Travel — visual redesign
The landing page now uses geometric League Spartan typography, muted rose and warm off-white surfaces.
A fixed glass navigation, oversized hero, three-column approach and staggered photo gallery replace the sketch theme.
The existing planner, choices, budget, itinerary and packing controls share the new visual language.
Scroll reveals respect reduced motion and keyboard focus, and local photos include source credits.
Functional tests and responsive browser observations are recorded in SUPER_TRAVEL_UI.md.

## Super Travel and price comparison integration
The Super Travel design is now present on the active price comparison branch.
The rose palette, local League Spartan fonts, photographs and editorial sections replace the Buzz landing page.
Price sources, comparison links, manual inputs, original-estimate resets and confidence counts are preserved.
Desktop and 360/390px browser checks confirmed the new design and keyboard reset without horizontal overflow.
Validation: 295 tests passed; typecheck and build passed, with evidence in super-travel-price-integration-checks.json.
