# Phase 2 data sources

The build fetches published datasets into ignored `data/raw/`. The app reads only committed processed files in `server/data/` at startup. No runtime geocoder, live availability provider or paid service was added in this phase.

| Source | Inputs and license | Retrieval and limits |
| --- | --- | --- |
| [datameet/railways](https://github.com/datameet/railways) | `stations.json`, `trains.json`, `schedules.json`; README states **CC0** | Retrieved 11 November 2026 IST; pinned revision `e0c538a1e41ae5eace454d2818902e1065608e16`, 8 August 2016. Historical data. Coordinates, station labels and services may be missing or outdated. |
| [Local Government Directory](https://lgdirectory.gov.in/) via [ramSeraph report mirror](https://ramseraph.github.io/opendata/lgd/archives/) | Approved LGD state and district master lists, **GODL-India** for the data. Mirror repository code license: not stated here; no mirror code is incorporated. | Retrieved 11 November 2026 IST. Matching 10 November 2026 reports; GitHub release archive checksums verified. CSV state and district counts match the source exactly. |
| [OurAirports](https://ourairports.com/data/) | `airports.csv`, `regions.csv`; **public domain** | Retrieved 11 November 2026 IST. Scheduled-service flag is directory metadata, not proof of a flight on a date. Region names are joined to LGD codes. |
| [OpenFlights](https://openflights.org/data.php#license) | `airports.dat`, `routes.dat`; database **ODbL 1.0**, individual contents **DbCL 1.0** | Retrieved 11 November 2026 IST. Route snapshot ended June 2014. Filtered directional direct pairs are historical hints only. `server/data/flightRoutes.json` is distributed under ODbL 1.0 with attribution to OpenFlights; individual contents retain DbCL 1.0. |

Exact URLs, UTC retrieval timestamps, source dates where available, sizes and SHA-256 fingerprints are in `server/data/provenance.json`. The LGD archives are from the mirror's main `lgd-latest` release; the supplementary release had no assets. The published reports were downloaded directly; no CAPTCHA or undocumented endpoint was used.

Licenses: [CC0](https://creativecommons.org/publicdomain/zero/1.0/), [GODL-India](https://www.data.gov.in/government-open-data-license-india), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), [DbCL 1.0](https://opendatacommons.org/licenses/dbcl/1-0/).

## Station and graph processing

Datameet stations/trains are GeoJSON FeatureCollections; station coordinates are `[longitude, latitude]`, station identifiers are `properties.code`, and train identifiers are `properties.number`. Schedules are a flat JSON array with `station_code`, `train_number`, `arrival`, `departure`, `day` and `id`. The builder streams the array twice: first to count distinct halting trains, then to keep only selected junction stops. It skips null geometry, out-of-bounds coordinates, explicit foreign labels and duplicate codes, recording each exclusion.

State labels are normalized against LGD names and documented aliases. Unmatched labels use the nearest original labelled station within 50 km, marked with the source station and distance. The method is approximate near state/national borders and cannot repair obsolete 2016 state labels. Telangana is absent as a station state label; the snapshot labels some present-day Telangana stations Andhra Pradesh. Modern statewide rail coverage is **not** established by this output. Unassigned stations remain unassigned.

The national junction rule is train count ≥ T, or name contains JN/JUNCTION/CENTRAL/TERMINUS and train count ≥ T/2. The builder chooses integer T to get as close to 400 as possible, then adds the three busiest evidenced stations per labelled state/UT (or all if fewer). This avoids excluding a state's primary hub when suburban stop counts dominate nationally. This run selected T=179. A zero count means a coverage gap in this source, not that a state has no trains today.

Graph edges are directional and require a common scheduled train that visits A before B. The elapsed duration uses source day and times, adjusts a departure crossing midnight, rejects nonpositive/outlier durations, and takes the median across distinct trains. Distances are straight-line distances between station coordinates, not rail track distances. The gzip graph is under 3 MiB; the runtime expands it once. No edge implies current operation, seats, or fares.

See [DATA_QA.md](DATA_QA.md) for the measured counts and isolated junctions. Review the gaps before using the data to build regional route suggestions.

## Phase 3 geocoding

[Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) was checked on 11 November 2026. The hosted free endpoint is for non-commercial use. Location data comes from [GeoNames](https://www.geonames.org/export/), licensed CC BY 4.0. The server requests up to ten Indian matches, caches successful responses for up to 24 hours, and maps state names to bundled LGD codes. State filtering happens after the provider limit, so a local match can be absent from the returned candidates. District names come from provider admin2 labels and may differ from LGD spellings.

## Traveler-entered prices and external comparison pages

Fare tiers, stay prices and local transport prices use `{ amount, source, verifiedAt? }`. Model/demo amounts are `ai-estimate`; legacy numbers or records without a source default to that source. The existing Gemini response boundary forces generated amounts to AI estimates even if the model claims verification. Manual edits are `user-verified`; the timestamp records entry time, not a provider quote timestamp. These are self-reported values, not independently verified or live data. Food/activity estimates keep their existing numeric contracts.

Prices change often. Check the site, then enter the price you find.

These providers are outbound search links only; no content or price dataset from them is incorporated, fetched or scraped by this feature. No API, affiliate identifier, payment flow or additional service is introduced. Source license: **not applicable to outbound links**; this feature does not acquire or redistribute provider data. Traveler-entered values have no third-party dataset license asserted by the app.

| Provider | Use | Prefilled | URL-format documentation relied upon |
| --- | --- | --- | --- |
| IRCTC | Train search | No | None; generic public search entry point only |
| Google Flights | Flight search | No | None; generic public search entry point only |
| Skyscanner | Flight search | No | None; generic public search entry point only |
| redBus | Bus search | No | None; generic public search entry point only |
| Booking.com | Stay search | No | None; generic public search entry point only |
| Hotels.com | Stay search | No | None; generic public search entry point only |
| Uber | Cab search | No | None; generic public search entry point only |

No documented public consumer prefill format was established in this review. Developer search results for [Booking Demand accommodations](https://developers.booking.com/demand/docs/accommodations/search-examples) and [Skyscanner FAQs](https://developers.skyscanner.net/docs/faqs) concern API/partner flows, not a public handcrafted consumer-search contract used here. Those API flows were not adopted. No remote booking landing page was opened or validated. Generic links deliberately ignore both raw and URL-encoded names rather than relying on undocumented query parameters. Exact addresses and offline URL tests are in `src/lib/compareLinks.js` and `src/lib/compareLinks.test.js`.

## Super Travel presentation photographs

These locally served, optimized WebP assets are inspiration imagery only, not route, fare or availability data. Each source page identifies the photograph as free under the [Unsplash License](https://unsplash.com/license).

| Local asset | Photographer | Original photograph |
| --- | --- | --- |
| public/images/agra.webp | Julian Yu | [Taj Mahal, Agra](https://unsplash.com/photos/photo-of-taj-mahal-_WuPjE-MPHo) |
| public/images/kerala.webp | Jayanth Muppaneni | [Kerala backwaters](https://unsplash.com/photos/houseboat-on-palm-lined-kerala-backwaters-GfSRwUeGcc0) |
| public/images/ladakh.webp | Vivek | [Pangong Lake](https://unsplash.com/photos/a-large-body-of-water-surrounded-by-mountains-MEaPZmSKyws) |
| public/images/jaipur.webp | Dewang Gupta | [Hawa Mahal, Jaipur](https://unsplash.com/photos/intricate-facade-of-hawa-mahal-in-jaipur-india-AP-b1xyQwSo) |

The images are grayscale through CSS by default; hover or keyboard focus reveals their original colour. They are downloaded at 1100px width and served locally rather than depending on third-party image requests at runtime.

League Spartan is self-hosted from the Google Fonts distribution, with Latin, Latin Extended (including currency glyphs), and Vietnamese subsets. Its SIL Open Font License 1.1 is included at public/fonts/OFL.txt. Source: [Google Fonts League Spartan](https://fonts.google.com/specimen/League+Spartan) and [official font license](https://github.com/google/fonts/blob/main/ofl/leaguespartan/OFL.txt).

## LLM API contracts — verified 12 November 2026

These are server-only inference integrations, not evidence of live schedules or prices. All use non-streaming requests and strict local Zod validation after JSON extraction. No account, subscription or paid service was created. Model availability, free-tier access and per-minute quotas require account-specific live verification.

| Provider | Verified base URL | Output token field | JSON request option | Official sources |
| --- | --- | --- | --- | --- |
| Gemini | `https://generativelanguage.googleapis.com/v1beta` | `generationConfig.maxOutputTokens` (16384 plan/options; 4096 fares) | `responseMimeType: application/json`; existing itinerary `responseSchema` | [GenerateContent reference](https://ai.google.dev/api/generate-content) documents model `:generateContent`, `contents[].parts[].text`, `x-goog-api-key`, generationConfig and candidates content parts. |
| Groq | `https://api.groq.com/openai/v1` | `max_completion_tokens` | `response_format: {type: json_object}` | [API reference](https://console.groq.com/docs/api-reference) documents POST chat/completions, model, messages, completion-token limit, JSON mode, stream and choices message content. [OpenAI compatibility](https://console.groq.com/docs/openai) documents base URL and bearer authentication. |
| Mistral | `https://api.mistral.ai/v1` | `max_tokens` | `response_format: {type: json_object}` | [Chat reference](https://docs.mistral.ai/api/endpoint/chat) documents messages/model, max_tokens, response_format, stream and choices. [Official key quickstart](https://docs.mistral.ai/getting-started/quickstarts/studio/activate-and-generate-api-key) verifies the full endpoint and bearer authentication. |
| OpenRouter | `https://openrouter.ai/api/v1` | `max_tokens` | `response_format: {type: json_object}` | [Quickstart](https://openrouter.ai/docs/quickstart) verifies base URL and bearer authentication; [API overview](https://openrouter.ai/docs/api_reference/overview) documents chat/completions, messages/model, stream and choices; [parameters](https://openrouter.ai/docs/api_reference/parameters) documents max_tokens and JSON mode. |
| Cerebras | `https://api.cerebras.ai/v1` | `max_completion_tokens` | `response_format: {type: json_object}`, `stream: false` | [OpenAI compatibility](https://inference-docs.cerebras.ai/resources/openai) verifies base URL and key use; [chat reference](https://inference-docs.cerebras.ai/api-reference/chat-completions) documents bearer authentication, messages/model, token field, JSON mode and choices. |

The compatible clients send only model, one user message, the provider's single token field, response_format and stream=false. All prompts explicitly request JSON only. Groq deprecates max_tokens in favor of max_completion_tokens. Cerebras accepts max_tokens as an alias but says not to send both; JSON-object mode requires a JSON instruction and non-streaming. Mistral and OpenRouter document max_tokens. OpenRouter and model-specific backends may differ in parameter support: select a JSON-capable model; unsupported-parameter 400s are terminal configuration/request failures, never silently stripped or retried against another provider. JSON mode does not establish schema, currency or exact-day correctness.
