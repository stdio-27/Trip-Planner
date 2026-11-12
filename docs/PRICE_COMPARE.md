# Price sources and comparison verification

Branch: `feature/price-compare`, created directly from `master` (`ff857a3`). `git merge-base --is-ancestor master HEAD` exited 0. This was the initial feature baseline. Super Travel styling from `87ee462` has now been integrated on this branch while retaining the price comparison controls; unrelated deployment changes remain outside this integration. See `docs/SUPER_TRAVEL_UI.md` for the integration checks.

## Architecture (8 lines)

1. React renders setup, options/journeys, and itinerary screens through `src/App.jsx` and `src/features/`.
2. `src/hooks/useTripPlanner.js` owns trip requests, choices, edited options, and retained response baselines.
3. `src/hooks/useGenerate.js` handles request cancellation, retries, timeouts, and stale responses.
4. `shared/optionsSchema.js`, `shared/journeys.js`, and `shared/prices.js` normalize shared client/server contracts.
5. `src/lib/costs.js` calculates travel units, room-nights, daily costs, and contingency from numeric amounts.
6. `server/app.js` assembles Express routes and serves the built frontend; `server/composition.js` selects services.
7. `server/llm/geminiPlanner.js` and `server/journeys/fares.js` normalize existing Gemini/demo estimate output.
8. `server/data/` supplies processed routing data, while compare builders create static outbound links without requests.

## Task and check record

Each task ran `npm test`, `npm run typecheck`, and `npm run build` through `node artifacts/stage1/check-task.mjs <label>`. Ignored local evidence is in `artifacts/stage1/<label>-checks.json` and matching command logs. These are measured runs, not inferred passes.

| Task | Status | Commit | Tests / checks label |
| --- | --- | --- | --- |
| 1. Source model, legacy migration, contracts, amount-based totals | PASS | `618ddfa` | 284 tests / 29 files; typecheck and build exit 0; `price-model` |
| 2. Offline compare builders and encoding isolation | PASS | `4719008` | 290 tests / 30 files; typecheck and build exit 0; `price-links` |
| 3. Editing, clearing, Reset, confidence and accessible UI | PASS | `1825ed7` | 294 tests / 31 files; typecheck and build exit 0; `price-ui-final` |
| 4. Copy, limitations, sources and report | PASS | Documentation commit containing this report | 294 tests / 31 files; typecheck and build exit 0; `price-docs` |

Every task appends five explanatory lines to `CHANGE_NOTES.md`. No dependency or paid service was added. Existing cost snapshots and the HTTP golden demo flow still pass. Evidence: `src/costSnapshots.test.js`, `src/goldenFlow.test.jsx:25`, and the check logs above.

## Behavior and tests

- Legacy numeric and source-less price records default to `ai-estimate`. Model output cannot claim traveler verification. Evidence: `shared/prices.test.js:23,107`; `shared/optionsSchema.js:74`; `server/journeys/fares.js:5`.
- User edits accept zero through 1e9, attach an entry timestamp, and become `user-verified`. Negative, nonfinite, excessive amounts, unknown sources and malformed timestamps fail validation. Evidence: `shared/prices.test.js:32,49,141`; `src/components/PriceEditor.test.jsx:18,37`.
- Reset uses the original options response retained separately from edits (`src/hooks/useTripPlanner.js:180`) or removes the selected fare-tier override. Clearing performs the same reset immediately. Evidence: `src/components/PriceEditor.jsx:6`; `src/App.test.jsx:336` asserts the entire summary equals its pre-edit value after all resets.
- Costs use only amounts, retaining all existing passenger/vehicle, room-night and round-trip multipliers. Evidence: mixed-source 1840-total assertion in `shared/prices.test.js:72` and unchanged cost snapshots.
- Confidence counts the selected tier of unique journey legs, overnight stay when charged, and daily local transport. Missing fares remain unverified. It excludes unused options, food and activity costs; it does not multiply the count by passengers or the return journey. Evidence: `shared/prices.js:51`, `shared/prices.test.js:60`, `src/features/options/OptionsPicker.jsx:179` and `src/App.test.jsx:336`.
- Link groups include the exact requested price-change reminder and isolated-tab attributes. Evidence: `src/components/ComparePrices.jsx:1` and `src/components/PriceEditor.test.jsx:51`.

## Provider links and prefill policy

No links are prefilled. No public consumer prefill contract was established for these implementations, so no undocumented place/date parameters are used. This is the requested generic-search fallback, not a claim that no provider documentation exists anywhere. No affiliate IDs are present. No booking website was opened, called, scraped or used to obtain prices during implementation/verification.

| Provider | Search entry point in builder | Prefilled | Format documentation used |
| --- | --- | --- | --- |
| IRCTC | `https://www.irctc.co.in/nget/train-search` | No | None: generic search page |
| Google Flights | `https://www.google.com/travel/flights` | No | None: generic search page |
| Skyscanner | `https://www.skyscanner.net/` | No | None: generic search page |
| redBus | `https://www.redbus.in/` | No | None: generic search page |
| Booking.com | `https://www.booking.com/` | No | None: generic search page |
| Hotels.com | `https://www.hotels.com/` | No | None: generic search page |
| Uber (cab legs) | `https://m.uber.com/` | No | None: generic search page |

Documentation search results for Booking Demand accommodations and Skyscanner developer FAQs concern API/partner flows and do not establish the handcrafted public prefill contract needed here; see `docs/DATA_SOURCES.md` for those documentation references. No API or partner flow was adopted.

Because generic URLs contain no place names, URL-encoding is deliberately inapplicable. Every builder is tested with both raw and `encodeURIComponent`-encoded Unicode names and query/fragment injection characters; output remains the fixed, parameter-free HTTPS address. Evidence: `src/lib/compareLinks.test.js:7`; constants in `src/lib/compareLinks.js:3`. This avoids inventing a prefill syntax to satisfy an encoding example.

## Browser and accessibility evidence

A local built-app harness (`artifacts/price-compare/browser.mjs`, port 8923) supplied demo planning and a deterministic local geocoder. No booking link was followed. Browser DOM inspection found 17 compare links across the demo route/stay cards, all with `_blank`, `noopener noreferrer nofollow`, and zero query strings.

The demo Delhi–Guwahati flow loaded options, changed the selected stay to 1250, and displayed 1 of 5 verified prices on the three-leg route. Clearing it and selecting the train changed the denominator to 3. Entering train fare 900 displayed 1 of 3 verified and travel 1800 for the return journey. Tab focused Reset; Enter restored 0 of 3. After another stay edit, building the itinerary succeeded with heading “A trip to Guwahati” and three day tabs. Browser error log inspection returned an empty array. These are demo results, not live quotes.

At 390×844 and 360×800, measured document widths were 375 and 345 respectively (no horizontal overflow). The 390px screenshot shows the input, source badge, comparison copy and Reset fitting the card. The default browser viewport was restored after checks. Local screenshots: `artifacts/price-compare/mobile.jpg` and `artifacts/price-compare/desktop.jpg` (the latter is the default desktop-app browser panel, not a 1280px viewport).

Automated axe checks pass in `src/components/PriceEditor.test.jsx:51` and `src/App.test.jsx:314`. JSDOM lacks canvas support; existing axe color-contrast checks are disabled there. These checks do not certify all accessibility requirements.

## UNVERIFIED

- Provider landing-page uptime, redirects, locale behavior, authentication and booking results: deliberately not called under the no-booking-site rule.
- Live Gemini generation with a real key and actual quote accuracy: no live price provider or new API is used; verification uses demo/mocked responses.
- Physical phone, screen-reader use and automated color-contrast verification; browser widths and keyboard reset were checked, but not these environments.
- Persistence across reloads is not provided by this existing session-based planner. Original estimates are retained only while that generation remains in state.

## Five fragile parts

1. **Original estimate retention:** Reset depends on an untouched original response and matching option IDs; merging edited state into that baseline would destroy reset behavior (`useTripPlanner.js:180`).
2. **Fare identity and tier keys:** Shared leg IDs intentionally share overrides, while tier keys isolate prices; changing IDs or reset triggers can leak or lose edits (`JourneyStep.jsx`, `src/App.test.jsx:336`).
3. **Confidence denominator:** Missing fares count as unverified, and food/activity estimates are excluded. Future costing groups must update the UI scope and confidence calculation together (`OptionsPicker.jsx:179`).
4. **External URL drift:** Static search pages can change or require login. Offline builder tests protect safe URL construction, not remote availability (`compareLinks.js:3`).
5. **Numeric draft and provenance boundaries:** Browser partial-number validity must not overwrite a valid price, and generated JSON must never promote itself to user verification (`PriceEditor.jsx:6`, `shared/prices.test.js:107`).

