# Super Travel visual redesign

Originally implemented and verified on `final/polish` in `87ee462`. The original report below describes that historical run. The integration section at the end records the current `feature/price-compare` verification; deployment-only changes were not included in this integration.

## Architecture in eight lines

1. src/App.jsx:13 retains the three-step workflow and calls the existing useTripPlanner hook.
2. src/features/common/TravelLanding.jsx:45 provides the fixed navigation and safe demo badge.
3. TravelLanding.jsx:127 renders the hero, three approach cards and four destination inspiration cards.
4. TravelLanding.jsx:284 and :302 add the planner introduction and closing invitation; :325 provides the footer.
5. src/features/common/Reveal.jsx:3 manages one-time IntersectionObserver reveals, a 0.15 threshold, cleanup and reduced-motion fallback.
6. src/styles.css:1 defines the palette, typography, responsive layout and shared planner styling.
7. public/fonts and public/images contain locally served font/photo assets, with licenses and source credits.
8. Existing setup/options/journey/itinerary screens retain their controls; step-two focus now targets Getting there above asynchronously inserted route cards.

## Requested design and implementation

| Area | Result | Evidence |
| --- | --- | --- |
| Brand and palette | SUPER TRAVEL, #fdf8f3 page, #f5f0eb secondary, #262626 text, #e4a4bd accent | index.html; TravelLanding.jsx; styles.css root variables |
| Typography | Self-hosted League Spartan variable weights 400–900; synthetic italic styling; no Jakarta/Caveat/Georgia font declarations remain | public/fonts/league-spartan.css, OFL.txt; styles.css font-family rules |
| Navigation and hero | Fixed 80px glass navigation with 12px blur; large two-line headline, rounded image and floating circular badge | TravelHeader/TravelIntro; browser metrics and screenshots |
| Approach and destinations | Three desktop service columns; four 3:4 image cards; alternate desktop column offset 100px | TravelLanding.jsx:127; .services-grid and .destinations-grid rules; measured browser offset |
| Image interaction | Default grayscale; hover or keyboard focus reveals colour and scales to 1.08; centered 96px action circle | .travel-photo/.view-place rules; keyboard-focus browser measurement |
| Motion | Reveal opacity/40px translation using 1s cubic-bezier(0.16,1,0.3,1); floating badge uses the requested four-second bounce | Reveal.jsx; styles.css .reveal-up and bounce-slow |
| Planner and footer | Shared rose/neutral controls, rounded cards, charcoal cost panel, twelve-column footer and working source links | Existing feature components, styles.css and TravelFooter |

Small functional labels use a darker rose (#805366) for legibility; the signature pale rose remains the primary fill and large display accent. Gallery actions read “Plan a trip” and link to the existing planner rather than inventing case-study pages or bookable packages. Footer destinations/resources use real anchors and source links rather than fabricated social profiles or offices.

## Verification

| Check | Result | Evidence |
| --- | --- | --- |
| npm test | 276 passed / 29 files | artifacts/stage1/super-travel-final-artifacts-checks.json; super-travel-final-artifacts-test.log |
| npm run typecheck | Exit 0 | super-travel-final-artifacts-typecheck.log |
| npm run build | Exit 0 | super-travel-final-artifacts-build.log |
| Golden flow, API contracts and five cost snapshots | Existing assertions/files preserved | git diff against a5f1302 for goldenFlow.test.jsx, contracts.test.js and cost snapshot is empty |
| New focus regression | PASS | App.test.jsx “focuses the journey heading before asynchronously loaded route cards” |
| Production static/API smoke | PASS, exit 0 | artifacts/super-travel/smoke.json: all four photos, three WOFF2 subsets, font stylesheet/license, built assets, SPA deep link and API checks |
| Three-step automated axe check | PASS within existing scope | App.test.jsx; JSDOM colour-contrast rule remains disabled |

The named test/type/build logs are under artifacts/stage1/. The final test/type/build commands all exited zero. Earlier checks passed 275 tests before the new focus regression was added. The build retains upstream Zod annotation warnings; these are not reported as zero-warning output.

## Browser observations

At the final desktop viewport of 1440px, client/content widths both measured 1425px, the badge measured 160px, and navigation blur measured 12px. The normal screenshot shows the settled reveal opacity of 1.

The built app was exercised through Express on a task-local verification port with deterministic demo/geocoder providers. This isolates the visual checks from external provider availability; it is not evidence of a new live Gemini run.

- League Spartan was loaded locally; body background measured rgb(253,248,243), header height 80px and default image filter grayscale(1).
- The settled desktop gallery offset measured 100px. Keyboard focus produced grayscale(0), scale 1.08 and visible action overlay.
- Delhi/New Delhi → Guwahati completed all three steps. Comfort fares + premium stay + budget food retained the golden INR 49,556.00 total.
- Remove/undo and keyboard cross-day movement worked; Day 2 showed two stops after the move. Packing add/check showed 1/1 packed.
- The final mobile run focused Getting there after options loaded and A trip to Guwahati after generation.
- Invalid-plan mode displayed the retry error and preserved the entered trip notes when returning to setup. Slow mode Cancel removed loading without producing a retry error.
- Phone/tablet viewport widths 360/390/768 produced content widths equal to client widths: 345/375/753 (scrollbar excluded). The expanded mobile pickers, options and itinerary also had no horizontal overflow.

The first phone check exposed a 35px gap repeated across twelve mobile hero columns, causing 409px content on a 375px client. Mobile column gaps were removed, then all three viewport widths were rechecked. Link targets retain the previous 44px minimum.

Local proof is saved in artifacts/super-travel/browser.json and viewport screenshots. Font and photo origins/licenses are recorded in [DATA_SOURCES.md](DATA_SOURCES.md). Images are local optimized WebP files and fonts are local WOFF2 subsets; no image/font CDN is required at runtime.

## UNVERIFIED

Physical-phone touch behavior, screen-reader behavior, full computed colour contrast over every surface and an operating-system reduced-motion preference toggle were not tested. The CSS/observer reduced-motion paths are implemented, but are not presented as a manual assistive-technology audit. No deployment or new live provider verification was performed for this presentation-only task. The production smoke repeated demo planning and a presence-only configured-live startup/health check without sending a provider request.

## Five fragile touched areas

1. Mobile grid gaps must not exceed the available width; the hero overflow was corrected at the responsive breakpoint.
2. Reveal fallback/cleanup must keep content available without IntersectionObserver and during keyboard focus.
3. Fixed-header offsets and the step-two heading ref must remain above dynamic route-card insertion.
4. Font subsets and local paths must keep currency glyphs available when deployed with dist/.
5. Gallery zoom must stay clipped to rounded frames while focus rings remain visible.


## Integration with price comparison

The Super Travel presentation from `87ee462` is now applied to `feature/price-compare`. Conflicts were resolved by preserving the current price model, inputs, Reset controls, comparison links, confidence summary, and regression tests. The verified badge now uses the muted rose palette. Deployment documentation from the source branch was excluded because those server changes are not part of this UI integration.

| Task | Status | Commit | Verification |
| --- | --- | --- | --- |
| Integrate Super Travel and retain price comparison | PASS | Integration commit containing this section | 295 tests in 31 files, typecheck and build exited 0 |

Command: `node artifacts/stage1/check-task.mjs super-travel-price-integration`. Evidence: `artifacts/stage1/super-travel-price-integration-checks.json` and matching test/typecheck/build logs. The suite includes `tracks selected verified stays, local prices and tier-specific fares without new API calls`, `focuses the journey heading before asynchronously loaded route cards`, and the existing axe checks.

The built app was inspected using a local demo server on port 8923. The 1280px hero showed the new navigation, rose headline, grayscale Taj Mahal image and floating badge. Browser inspection confirmed League Spartan, background rgb(253,248,243), five loaded local images, and content width 1265px. Editing the selected stay to 1250 showed 1 of 5 prices verified; keyboard Tab reached Reset and Enter restored 0 of 5. At 390px and 360px, content widths were 375px and 345px respectively, with no horizontal overflow. The browser viewport was reset afterward. No booking links were followed.

Screenshots: `artifacts/price-compare/super-travel-integrated.jpg` and `artifacts/price-compare/super-travel-price-mobile.jpg`.

UNVERIFIED for this integration: deployed hosting, live Gemini output, physical-phone behavior, screen readers and automated color contrast. Existing historical production checks above do not verify deployment on this feature branch.

Five fragile integration areas:
1. Price-editor styles follow the main theme and must retain readable labels, focus rings and touch targets.
2. Step-two heading refs must stay on Getting there above asynchronously inserted route cards.
3. Reveal effects must keep content visible without IntersectionObserver and with reduced motion.
4. Self-hosted font/image paths and currency glyphs must remain available in the production build.
5. Original estimate state and fare-tier keys must remain intact when changing presentation components.
