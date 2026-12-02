# Validation — 2026-11-10

- `npm test`: 5/5 passing. Tests include 120–220 spm signals; global autocorrelation harmonic bug found and fixed.
- `node --check dist/app.js`: passed.
- Browser: rendered at 1440 × 1000 and 390 × 844; layout inspected, no observed overflow in the primary workspace.
- Actual pinned MediaPipe 0.10.32 WASM and model loaded successfully in the browser.
- A generated 6-second H.264 no-person clip was selected through the file chooser and analyzed. Result: 0% usable frames, no invented metrics, recording-improvement advice.
- JSON export downloaded and was read back; contained quality failure and null cadence/angles.
- Lab calculator UI: 35 mL/kg/min at 10 km/h produced 210 mL/kg/km.
- Final sampling loop adjusted to include 150 samples for a 5-second clip; syntax and unit tests rerun. A second browser test with an exactly 5-second H.264 clip completed successfully and correctly returned 0% usable frames.
- Real runner video and measurement accuracy have not been validated. No user footage was supplied. Safari/iOS/Android native devices, HEVC support, CPU fallback, offline failure, and multi-clip runtime performance remain unverified.

The screenshot `preview.jpg` records the desktop empty state, not an analyzed athlete.

## Validation export increment

- 8/8 unit tests pass; JavaScript syntax check passes.
- Validation contract tests verify absence of filenames/blob URLs, preservation of missing frames and 33 landmarks, explicit lab attestation, retained raw lab inputs, unit conversion, and rejection of incomplete/invalid pairing.
- Analysis context is captured at analysis start instead of relabelling an earlier video when standalone calculator inputs change.
- Browser check of new validation panel: analyzed a five-second no-person fixture and downloaded the unlabelled dataset JSON. Readback verified 150 null-pose samples, captured 10 km/h context, and a null lab label. No server upload occurred.
- Public E3V-K5 training fixture smoke test: 10-second real side-view running clip, 299/300 frames returned landmarks, rounded UI usable coverage 100%, projected torso tilt 12.5°. Cadence was conservatively withheld because the signal failed the opposite-half-cycle gate. This is a functional test on one clip, not a measurement-accuracy validation. Pose export was downloaded for analysis at research/data/fixture-poses.json.
- Public label audit: 6,759 running clips / 20 participant codes; 12/5/3 participants in provided train/valid/test splits; no participant overlap or missing annotated archive paths. No estimator has yet been fitted.


## Pace/HR and research evaluation increment

- Project moved to `/Users/ad_workstation_56/yaro/running-economy/stride-lab`; existing files reused.
- Fixed asynchronous preview-loading race with a shared loading guard.
- Added optional HR input and immutable validated context. Twelve app tests and three research-feature tests pass; syntax checks pass.
- Pose pilot: 46 clips extracted, 31 included. Validation-selected model did not beat its baseline on three test runners. Details in `research/pilot-evaluation.json`.
- Pace/HR pilot: corrected missing zero-HR handling, retained one prespecified view instead of merging unequal cross-view metabolic labels. Nested runner-separated evaluation over 2,334 windows / 18 runners produced 23.0% mean runner-relative error and 79.9% worst-runner error. No estimator deployed.
- Original gas-exchange workbooks read without modification. Confirmed units and one example of each sex code; treadmill speed remains inferred from protocol.
- Latest browser check could not execute: automatic browser approval reported workspace credits exhausted. This is not a test pass. Existing local server returned HTTP 200 and was left running because this turn did not own it.


## Leg alignment correction — 2026-11-11

- Replaced full with official MediaPipe heavy model (float16 version 1), bundled locally. Reset temporal model state between views and analysis runs.
- Display refresh uses presented video frame timestamps. Full clip sampling replaces the previous 20-second limit. Longest continuous quality segment now uses a linear scan.
- Low-visibility but geometrically plausible positions are displayed in dashed amber; metric gating remains at 0.65. No coordinates are repositioned by the renderer.
- Same 10-second treadmill fixture analyzed in the in-app browser: 300/300 frames with poses, 0 frames with rejected leg chains in visualization mode. Reviewed all 300 browser-generated frames on 12 contact sheets under research/tracking-review. No prior leg-on-console failure observed; small foot offsets and occluded-knee uncertainty remain. This is visual QA, not ground-truth accuracy validation.
- 16 unit tests pass, covering separate visualization/measurement thresholds and overlay timestamps.
- Full-body measurement coverage is only 6% with the heavy model on this occluded clip; measurements remain withheld. Do not lower measurement gates just to obtain a score.


## Recreational-runner report — 2026-11-12

- 22 unit tests pass, including missing far-leg tolerance, withholding unsupported cadence, evidence timestamps, matched-condition comparisons and missing effort ratings.
- Browser analysis of the same 10-second fixture produced 148 steps/min from the continuously visible leg, 13.2-degree projected torso median, and 119–164-degree central knee-angle range. These are observations, not validated reference measurements.
- Evidence button verified by reading video currentTime = 9.1 seconds. Report styling checked at the browser's narrow viewport (40px metric text).
- Explicit local baseline save/readback showed zero deltas against itself and retained test effort/comfort; test baseline was then cleared. Example speed 10 km/h was entered solely to exercise comparison matching.
- Print/PDF control exists; pagination and PDF output have not yet been visually validated. Latest Update comparison button needs browser verification.
- User selected recreational runners improving comfort and efficiency. Product usefulness and willingness to pay remain untested.


## Annotated evidence and review ratings — 2026-11-14

- Each supported finding captures its actual video frame locally after seeking, highlights the relevant joint chain, and includes a timestamp and review-area legend. Images are kept in clip memory and printed with the report, not saved into baseline storage or JSON pose exports.
- Five rating labels are supported for explicit manual technique review, with reviewer notes escaped and labeled as manual. Automatic five-level ratings describe tracking coverage only. Technique defaults to Not enough evidence; no good/bad cadence or angle cutoffs were fabricated.
- 25 tests pass and app syntax passes. Tests cover rating boundaries, invalid inputs, side-specific joint highlights, aspect-ratio preservation and decoded timestamp attribution. New screenshots/review UI have not yet been verified in a real browser.


## Event-based lab specification increment — 2026-11-16

- Added source-linked research/specification at docs/RUNNING_LAB_SPEC.md, also served at dist/running-lab-spec.md. It names implemented quantities, contact-review requirements, heuristic thresholds and remaining lab-equivalence validation.
- Added unvalidated late-swing suggestions, explicit reviewer-confirmed initial contact, contact ankle–hip offset, knee flexion, torso angle, foot-landmark angle and reviewer-observed foot-strike category. Contact screenshots snap to the measured timestamp. No automatic heel/forefoot category is derived from skeleton angle.
- Added highest-ankle recovery proxy with knee flexion at that moment. Real cached fixture: 65° knee flexion at 6.63 seconds; 12 left-side late-swing suggestions. These are functional outputs without ground-truth accuracy validation.
- Technique defaults now describe a successful measurement rather than saying Not enough evidence on every card. Manual ratings remain clearly attributed.
- 31 unit tests pass; syntax passes. Tests include mirror invariance, missing/degenerate joints, unconfirmed-contact rejection and angle convention. Browser QA complete for the assisted workflow: analyzed the real fixture, rendered four annotated findings, opened a phase suggestion, confirmed a temporary contact, observed its measurements/image, advanced one sample to 0.366666s, and removed the QA contact. The confirmation exercised the workflow, not reference event accuracy. Screenshot: output/playwright/contact-review-20261116.jpg. Only console error observed was missing favicon; MediaPipe emitted its expected delegate warnings. The methods-link addition was made after this browser load and has not been clicked.


## Sampling and timing increment — 2026-11-16

- Removed hard-coded 30 Hz indexing from pose playback, contact stepping, contact timing metadata and validation exports. Binary nearest-timestamp lookup supports fractional and high rates. Five-second gates now use elapsed time rather than sample count.
- 35 tests pass; app syntax passes. Tests cover source-rate capping, required declaration for high-rate analysis, fractional rates, duration gates and timing export fields.
- Browser QA exposed stale context-module caching; versioned all local module imports together and retested successfully.
- Known synthetic 5-second 60 fps black H.264 video: requested 120 Hz, effective 60 Hz. Browser completed with zero findings. Export readback: 300 frames, t=0 through 4.983333s, 0 poses; requested/effective/source rates and unverified user-reported provenance preserved. One MediaPipe warning; no console errors.
- This verifies sampling orchestration, not native frame identity or contact accuracy. Source rate remains user-reported; all angles share its declaration. Native timestamp-preserving decoding, automatic source-rate verification and slow-motion handling remain open.


## Native decoding increment — 2026-11-16

- Pinned/bundled Mediabunny 1.66.0 (MPL-2.0 notice and source/build pointer retained) and moved pose analysis to WebCodecs decoded samples. Per-clip encoded frame timing replaces manual source-rate entry. Distinct presentation timestamps and frame durations are exported separately from sampling requests.
- Browser: known 60 fps / 5-second H.264 fixture detected as constant 60 fps with 300 probed frames. Requested 120 Hz yielded 300 distinct decoded timestamps, no poses/findings; first 0, last 4.983333s, duration 1/60 per frame.
- Browser: real 10-second runner fixture detected as 30 fps / 300 frames, with 300 unique strictly increasing decoded times. Four findings rendered with annotated decoded images: cadence 148, torso median 13.0°, knee range 119–165°, recovery flexion 66° at 4.166667s. Differences from seek-based output are not an accuracy benchmark.
- 37 unit tests pass, including decoded timestamp/export provenance and actual-timestamp review stepping across unequal frame intervals. App syntax passes. Last stepping adjustment has unit coverage but has not been rechecked in browser.
- Browser: known 120 fps / 5-second H.264 fixture automatically detected 600 encoded frames and produced 600 distinct decoded timestamps from 0 to 4.991666s. No poses were produced. Export saved at output/playwright/native-120fps-export.json. Encoded timing does not prove unique pixel content, original sensor capture speed or contact validity. Rotated, variable-rate, unsupported codecs and long high-speed clips need further QA. No reference lab measurements were obtained.


## Repeated-contact interpretation and readable evidence — 2026-11-16

- Runner-focused crop preserves source aspect ratio and remaps overlay coordinates. Full-frame toggle verified in browser. Annotated contact frames include a neutral dashed hip projection; it is not centre of mass or an ideal target.
- Per-side contact summaries require three distinct reviewer-confirmed events for numerical interpretation. A 0.35-second same-side duplicate guard prevents nearby re-clicks from counting independently. Missing metrics/categories are not imputed.
- Browser: three temporary QA review events produced medians/ranges (ankle offset 22.5%, knee bend 14.2°, torso tilt 14.3°). No strike class was assigned. These were workflow tests, not reference initial-contact annotations. All temporary contacts were removed after capture.
- Screenshot artifacts: output/playwright/recovery-closeup-20261116.jpg and repeated-contacts-qa-20261116.jpg. No console errors; two MediaPipe warnings.
- 42 unit tests pass. Crop bounds, independent-event counting, mixed classes/missing measures, and comparison gating verified. New repeated-contact comparison has unit coverage; browser baseline comparison for this increment remains unverified.
- Clinical reference accuracy and automated strike classification remain open.


## Automatic-contact research and validation gate — 2026-11-16

- Reviewed running-specific FootNet and pelvis-velocity papers and source/data access. Did not transfer 3D/IMU performance claims to 2D pose tracks. Walking-only validation was excluded as running evidence.
- Reproducible cached-clip audit: 12 ankle late-swing suggestions, 24 projected-pelvis derivative peaks; nearest-proxy disagreement median 133 ms (range 100–167 ms). There is no independent event truth, so these are not accuracy measurements. No new detector was deployed.
- Added JSON-only reference-event evaluator: explicit source/clock alignment, one-to-one matching, FP/FN preservation, matched-only timing metrics and runner-level results. Eight evaluation tests pass, including duplicates, side/type isolation, clock offset and non-greedy matching. Synthetic end-to-end example produced TP=2, FP=1, FN=1; deploymentApproved=false.
- Existing 42 app tests unchanged by this research increment. Full laboratory event validity still requires independent reference data.

## Independent-source audit and experimental phase preview — 2026-11-16

- BioCV archive owner confirms request/terms access. No access request sent, agreement accepted or recording downloaded.
- Open Zenodo latest record 19720803 inspected via bounded ZIP ranges: 99 TRC and 294 CSV files, no videos in those two archives. One matched running-named text pair inspected; source headers and key columns recorded in research/validation-sources/access-audit.json. Not a validation of MediaPipe/video tracking.
- Added independent experimental knee-extension estimator, inspired by a 2026 academic prototype study. Opt-in collapsed preview displays estimated phase timestamp, knee bend and ankle–hip position. It uses distinct source flags; candidates cannot enter confirmed-contact summaries. No foot-strike or efficiency grade is generated.
- 45 app tests and 8 reference-evaluator tests pass. Phase tests cover mirrored coordinates, stationary/missing input and separation from reviewed events.
- Browser real runner fixture: 24 events (12 pairs), preview/table rendered with uncertainty and source link. Inspect first candidate sought 0.433333s as expected. No console errors; two MediaPipe warnings. Screenshot: output/playwright/experimental-phase-view-20261116.jpg.
- These are prototype outputs, not timing accuracy measurements. Independent running-reference validation remains open.


## Manual shoe/surface measurement — 2026-11-16

- 48 JavaScript tests and 8 reference-event evaluator tests pass. New tests verify bilateral toe-up sign, reversed surface endpoint order, camera-roll correction, degenerate geometry rejection, annotation provenance and deterministic placement sensitivity.
- Browser tested locally with the existing public running fixture: analyzed clip, created a temporary unclassified review entry, opened the four-point dialog, selected surface/sole points, switched full-frame/foot crop, saved and downloaded the report. Source dimensions were 856×480; the QA marks yielded 3.3° and a -2.1° to 9.2° +/-2-pixel placement range. These approximate marks and selected time are UI test data, not expert contact truth or an assessment of the runner.
- Export contains four original-pixel points, image dimensions, timestamp, method source URL and manual_shoe_surface provenance. Strike remains Not visually classified; report JSON contains no embedded image.
- Browser QA exposed a global overlay-canvas style conflict; scoped that rule to #overlay and repeated the flow successfully. Screenshot inspected: output/playwright/shoe-angle-qa-20261116.jpg. Temporary contact removed after QA.
- No console errors; MediaPipe emitted delegate warnings. No data left the local app. This verifies UI/calculations, not angle accuracy, lab equivalence or metabolic economy. Print pagination, mobile touch layout, rotated/VFR codec coverage and independent running-reference validation remain unverified.


## Actionable coaching and matched trial feedback — 2026-11-16

- New per-spec decisions for cadence, reviewed landing, strike, posture, knee/recovery and front/rear pelvis line; each supplies a current estimate, next task and economy outlook with evidence. The default card label now shows a coaching decision. Five-level technique reviews remain manual.
- 57 JavaScript tests pass, including 9 coaching tests: fixed-speed cadence/step-distance identity, absent/front/uncomfortable input gates, matched-trial validation, distinct-day counting, adverse/mixed/unchanged/promising feedback, source flags and null personal metabolic percentages. Python reference-event evaluator: 8 tests pass.
- Browser: public fixture with QA-only input 10 km/h and 145 bpm yielded estimated cadence 148, trial target 155 (+4.7%), calculated average step distance 1.13 to 1.08 m (-4.5%). These values demonstrate the calculation, not a prediction of oxygen savings or measured calibrated step length.
- Logged three test-only dates with effort 4 to 3 and HR 145 to 142: rendered Promising repeated response, effort -1/10 and HR -3 bpm. Export retained all 3 observations, coaching source evidence and null metabolic-change fields. Duplicate date rejected. Fourth QA date with effort 5 and HR 148 rendered Cue felt worse — return to usual rhythm. No actual human trial was performed.
- Inspected desktop action-plan and response screenshots plus the adverse result at 390×844. Phone page scroll width did not exceed the viewport; the four-column plan table uses its own horizontal scroll region. No app console errors after final reload; two MediaPipe delegate warnings. Initial missing favicon was browser-only noise.
- Artifacts: output/playwright/coaching-plan-20261116.jpg, coaching-trial-qa-20261116.jpg, coaching-adverse-mobile-qa-20261116.jpg. All QA trial entries removed afterward; no baseline was saved or real runner outcome claimed.
- Unit tests and UI flows validate implementation only. Personal economy prediction, optimal-angle grading, independent tracking accuracy and inter-rater/contact timing accuracy remain unestablished. Printed PDF pagination and real mobile touch interactions were not tested.

- Multi-day workflow stores only numeric trial records on this device, restores validated entries on a later analysis, and filters feedback to current speed, target cadence and surface. Additional unit tests cover invalid persisted records and context mismatches. Browser restoration/clearing check is recorded below.

- Browser persistence check passed: saved one QA comparison through the form, reloaded, re-uploaded/analyzed the fixture at the same context, and observed the restored response. Clear saved trial history returned the response to No matched trial yet and persisted an empty array. No QA history remains. Missing current speed/cadence and mismatched stored speed/target/surface cannot produce a response for the current report.
