# Running assessment: evidence and implementation specification

Reviewed 2026-11-16. Audience: recreational runners improving comfort and efficiency. This specification distinguishes a laboratory measurement, a video estimate, and an interpretation. It does not claim equivalence between MediaPipe and a motion laboratory.

## Assessment delivered now

| Question | Implemented output | Interpretation / input needed |
|---|---|---|
| Heel, midfoot or forefoot? | Reviewer records visible first contact for each confirmed event; optional four-point shoe-to-surface angle with annotated frame | Classify shoe contact, not inferred energy efficiency. “Midfoot / near simultaneous” is a contact category, not a balance score. |
| Does the foot land under the body? | Signed horizontal ankle–ipsilateral hip distance / projected thigh-plus-shank length × 100 at reviewer-confirmed contact | Positive = ahead in the inferred toe direction; negative = behind. Hip is not centre of mass. ±5% is a descriptive alignment tolerance, not a validated overstride threshold. |
| Is posture optimal? | Whole-clip torso median and central 80% range; torso tilt at reviewed contact | Shoulder midpoint–hip midpoint relative to image vertical. No universal optimum; compare habitual form, pace and response. Whole-body lean from the ankle is a different quantity. |
| Is leg recovery high enough? | Knee flexion at highest visible ankle position, with timestamp; ankle height relative to hip / projected leg length | Recovery proxy, not proof of swing phase or efficiency. 0° knee flexion means straight; older whole-stride knee card uses included angle (180° straight). |
| What is the natural rhythm? | One-leg periodicity × two steps, with continuous-signal checks | Verify manually. No automatic 180 target. |
| What should change? | Descriptive interpretation, repeatable comparison plan and optional cadence trial | No automatic diagnosis from one angle. Review repeated events and runner response. |

## Research register and transfer limits

1. **Reinking et al., 2018 — controlled video reliability study.** Ten runners, six raters; assessed initial contact, stance and flight variables. Reliability and measurement error vary across variables. Supports the event-based assessment structure; does not validate our landmark detector or provide performance grades. [Full study](https://pmc.ncbi.nlm.nih.gov/articles/PMC6044590/).
2. **Murray et al., 2019 — field video reliability study.** Two raters reviewed 155 videos at 240 Hz. Foot-strike category agreement was high; typical sole-angle error was 2.5°. That error applies to that manual method, not our app. Supports shoe/surface angle at visible initial contact rather than a skeleton angle classifier. [Study](https://www.mdpi.com/2075-4663/7/1/8).
3. **Folland et al., 2017 — laboratory observational regression.** Ninety-seven runners, 3D kinematics and locomotory energy cost. Combined stance-specific variables explained 39% of variation in that sample. Does not make 2D whole-clip proxies interchangeable with those variables. [Study](https://pubmed.ncbi.nlm.nih.gov/28263283/).
4. **Forward lean intervention, 2024.** Increasing forward lean increased metabolic cost in the tested conditions. This argues against prescribing more lean from a screenshot; it is not a universal angle cutoff for all runners. [Study](https://pubmed.ncbi.nlm.nih.gov/38809851/).
5. **Van Hooren et al., 2024 — observational systematic review.** Associations between mechanics and economy are limited and variable. Joint-angle results do not supply five-level good/bad norms. We use it to constrain interpretation, not to manufacture coefficients. [Review](https://pubmed.ncbi.nlm.nih.gov/38446400/).
6. **Anderson et al., 2020 — foot-strike systematic review/meta-analysis.** Evidence does not establish an economy advantage for habitual non-rearfoot striking; imposing a new pattern may worsen short-term economy. Category is descriptive, not a grade. [Review](https://pubmed.ncbi.nlm.nih.gov/31823338/).
7. **Running economy methods.** Oxygen cost is steady-state oxygen uptake divided by speed. Measuring exchange and verifying steady state remain necessary for measured economy. Heart rate and apparent technique are not equivalent measurements. [Methods paper](https://journals.physiology.org/doi/full/10.1152/japplphysiol.00063.2009).

## Capture protocol

- Record habitual easy running after a familiarization/warm-up period, at a documented steady speed. Repeat under matching speed, surface, shoes and camera setup.
- Fixed true lateral camera, optical axis perpendicular to travel; level image and visible surface. Add a posterior view. Independent recordings are not synchronized stereo.
- Full body plus a closer shoe view where available. Avoid treadmill rails across joints, motion blur and another person overlapping the runner.
- Prefer original 120–240 fps for contact evaluation. Keep acquisition rate, encoded playback rate and slow-motion factor separately; a 30 fps slow-motion export is not automatically normal-speed 30 fps footage. Current controls require normal-speed files. Encoded timing is read separately for each uploaded angle. A file can contain duplicated image content even with distinct encoded timestamps.
- For a lab comparison: calibration target in movement plane, source timestamps, synchronized camera/force acquisition and measured belt speed. Camera roll, perspective and distance scaling must be measured, not assumed.
- Review at least three contacts per visible leg as a product repeatability requirement. This sample count is not a universal clinical standard. Inspect variability and outliers instead of choosing a single flattering frame.

## Algorithms and explicit product heuristics

- Landmarks screened at visibility ≥0.65; regional minimum five seconds and ≥80% coverage. These are heuristic gates, not calibrated accuracy probabilities.
- Contact suggestions: forward-most ankle relative to ipsilateral hip, direction inferred from toe relative to ankle; 5-sample local extremum, ≥0.4 seconds separation, contiguous valid samples. This locates late swing. It is NOT initial contact detection. Reviewer must adjust and confirm.
- Confirmed contact: nearest analyzed decoded presentation timestamp within half the average analyzed interval. The requested 30/60/120 Hz rate is capped by each clip’s frame rate computed from encoded packet timestamps; this is resolution, not a confidence interval or known event error.
- Knee angle: aspect-corrected 2D hip–knee–ankle included angle; contact flexion = 180 minus included angle. Degenerate segments rejected.
- Foot landmark angle: atan2(heel y − toe y, absolute horizontal heel–toe separation). Positive means toe above heel. No sole calibration, ground-roll correction or validated angle thresholds: cannot automatically label strike category from it.
- Recovery: maximum ankle height relative to hip among screened frames; knee flexion at that timestamp. This can be affected by outliers and occlusion and requires visual verification.
- Tracking coverage uses five display levels; it is labelled as evidence coverage. Technique grades are manual review only. Default shows a practical coaching decision with a measurable next task rather than an empty automatic grade. It does not imply that the decision is a validated technique rating.

## Laboratory equivalence requirements still open

1. Native decoded presentation timestamps and encoded frame-rate metrics are implemented with pinned Mediabunny 1.66.0 / WebCodecs. Each decoded frame is considered once; analysis subsamples to the requested rate. Per-clip frame rate, CFR/VFR flag, packet count and durations are exported. Camera capture speed, slow-motion edits and duplicate pixel content remain unverified. Contact/toe-off timing still needs error measurement against reference events. Browser codec coverage, rotated/VFR files and longer high-speed footage need broader validation.
2. Manual shoe-sole / surface reference marking is implemented. Its repeatability and contact-frame accuracy still require validation. Automatic strike classification remains unimplemented; compare any future classifier with expert-labelled contacts and pressure/force reference where available.
3. Source-video annotation set from recreational runners across speed, clothing, views, occlusion and strike categories. Split validation by runner, not frames or clips.
4. Joint-angle bias and limits of agreement against synchronized reference motion capture; repeatability and failure rate by metric. Category confusion matrices and event-time errors against reference annotations/force.
5. Contact time, flight time, loading rate, braking impulse and stiffness need validated events plus appropriate sensors/model validation. Force and pressure cannot be read directly from pose coordinates.
6. Metabolic prediction requires paired steady-state gas exchange, speed and physiology with unseen-runner external testing. Existing pilot results failed usefulness checks. No new model accuracy is implied by adding kinematic outputs.

Acceptance gates are to be selected with the validation partner before testing. Passing unit tests proves calculations and gating, not physiological validity. Until these requirements are met, market the output as assisted video technique analysis rather than a substitute for a running laboratory.


## Native decoder implementation (2026-11-16)

Reader uses local BlobSource, scans encoded video timestamps, and iterates decoded samples in presentation order. At a lower requested rate, the first available frame at or after each sampling target is analyzed; its true timestamp is retained separately from the target. Frame resources are closed after use. Evidence images are decoded at the selected analyzed timestamp, rather than relying on the HTML video element’s seek position. Metadata describes the encoded file, not sensor capture history.

Library: [Mediabunny reading-media guide](https://mediabunny.dev/guide/reading-media-files), [VideoSampleSink API](https://mediabunny.dev/api/VideoSampleSink). Bundled license/source/build notice is in dist/vendor.


## Repeated contact report and evidence images

Contact summaries use only explicit reviewer-confirmed contacts and keep left/right data separate. Same-leg events less than 0.35 seconds after the previous retained event are excluded from aggregate counting (a product duplicate guard, not a clinical timing criterion). Numerical summaries require at least three measurements of that quantity. The report shows median and min/max across reviewed contacts, and counts reviewer-supplied strike classes rather than assigning an efficiency grade. Mixed strike categories remain mixed.

Screenshots crop around reliable tracked body bounds for readability, with source aspect ratio and coordinate mapping preserved. A full-frame toggle provides camera context. Confirmed-contact images add a neutral dashed hip projection to visualize ankle offset; the line is not an ideal target or a centre-of-mass estimate. Images remain in session memory. The crop does not validate tracking or repair occluded anatomy.


Matched-run contact comparisons include a median difference only when both sessions contain at least three distinct measurements on the same leg. Speed/view/surface matching rules still apply. Differences are descriptive and do not establish improvement, injury risk or energy savings.


## Automatic event detector gate — 2026-11-16

See research/EVENT_VALIDATION.md for the running-specific source audit and JSON evaluation contract. FootNet’s calibrated kinematics and optical/inertial pelvis-velocity methods cannot be assumed valid for our normalized 2D landmarks. A one-clip comparison of two unvalidated proxies found substantial timing disagreement, without reference event truth. They remain suggestions, not automatic contact measurements.

research/event_validation.py evaluates declared detector events against explicit force/expert-video/synthetic reference events on an aligned clock. It reports one-to-one detection metrics and matched timing error, preserving reference provenance. Synthetic examples verify software only. Automatic deployment remains unapproved until independently reviewed running-event data establish acceptable performance for the intended recording conditions.

## Optional experimental phase estimates

A collapsed preview now offers unreviewed initial-contact and toe-off candidates from knee-flexion minima, disambiguated by foot position. Method inspiration: [Pacalajová, 2026 thesis, chapters 4–6](https://dspace.vut.cz/server/api/core/bitstreams/a0b4c946-9a0c-443e-a8d5-21453ef67f37/content). This is a small academic prototype study, not a clinical norm or validation of our code. Our independent simplification uses a ±40 ms mean, 120 ms prominence window, 3° prominence, 150 ms minimum spacing, alternating event labels and 80–500 ms pair duration checks. These are product heuristics, not published universal thresholds. Default stride reports remain based on regional continuous tracking; the preview is optional.

Each candidate contains source=experimental_knee_extension and confirmed=false, with timestamp, knee bend and ankle–hip position. Complete contact/toe-off pairs only are displayed. No strike class, contact duration, severity, injury or economy claim is derived. They cannot enter reviewed-contact summaries automatically. Review frame timing explicitly before confirming an event in the assisted tool. Detector performance on independent running references remains unestablished.

## Independent data-access audit

BioCV provides the required synchronized running video/marker/force modalities but requires an access request and agreement to data terms. No request was sent and no terms were accepted. The open synchronized Zenodo release was checked at version record 19720803: inspected ZIP indexes contain 99 TRC and 294 CSV files, and no raw video. One matched running-named pair was inspected as text. It can support future coordinate-method research, but it cannot independently validate our raw-video-to-MediaPipe pipeline. Artifact: research/validation-sources/access-audit.json. These are access findings, not accuracy results.


## Shoe-to-surface angle on reviewed contacts — 2026-11-16

The reviewed-contact tool now supports a direct manual image measurement: mark two surface points at the shoe, followed by the heel and toe ends of the sole in the selected decoded contact frame. Yellow marks the surface and blue marks the sole. The initial crop centres on the visible ankle, with a full-frame option; all coordinates map back to original decoded image pixels. Positive angle means the toe is above the marked surface. The two-line construction compensates for in-plane camera roll, but not perspective or out-of-plane rotation. Minimum line lengths (20 px surface, 10 px sole) and rejection of near-vertical references are product usability guards.

Method basis: [Murray et al., Sports 2019, 7(1), 8, section 2](https://www.mdpi.com/2075-4663/7/1/8): first clearly visible contact, manual visual strike classification, and shoe-sole inclination relative to the running surface. Their 240 Hz, perpendicular-camera reliability results do not establish accuracy for this app or lower-rate recordings. The app does not apply Altman–Davis marker-based cutoffs to shoe outlines or MediaPipe landmarks. Heel/midfoot/forefoot remains a separate reviewer observation. Midfoot is not labelled an optimal or metabolically balanced strike.

Each measurement exports the contact timestamp, source=manual_shoe_surface, image dimensions, four original-pixel points and angle. A deterministic +/-2 source-pixel perturbation of each marked coordinate gives a placement-sensitivity range; this is not a confidence interval, total measurement error, or substitute for inter-rater validation. Poor contact visibility, blur, hidden surface and perspective require skipping the measurement. No force, injury risk or economy benefit is inferred. Annotated images stay in session memory; numerical annotations are retained if a baseline is saved or report data downloaded.


## Actionable coaching and response tracking — 2026-11-16

The report now supplies a per-spec estimate, coaching decision, measurable comparison task, economy outlook and success check. Cadence offers a conditional +5% trial with the exact speed–cadence step-distance calculation; landing uses reviewed per-leg contact medians; posture, strike and recovery explain what to preserve and which forced changes lack evidence of benefit. A matched-day trial log distinguishes adverse, mixed, unchanged and promising self-reported responses, showing signed effort and heart-rate deltas. It does not turn those proxies into a personal metabolic percentage. See [the coaching specification](COACHING_SPEC.md) for the full rules, primary evidence and verification scope.
