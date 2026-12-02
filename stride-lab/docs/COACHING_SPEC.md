# Actionable running estimates and matched trial feedback

Reviewed 2026-11-16. Audience: intermediate/recreational runners seeking comfortable, efficient running. This adds coaching decisions to the experimental 2D observations; it does not validate the pose measurements or provide a personal video-to-metabolic model.

## What the runner receives

Each important spec has a current estimate or explicit missing-input state, a coaching decision, a measurable next task, a success check, and an evidence-linked economy outlook. Main cards show these decisions rather than an empty automatic technique grade. The five manual review labels remain available for a runner or coach.

| Spec | Decision and measurable task | Economy interpretation |
|---|---|---|
| Cadence | After verifying the estimate, optional target = round(baseline × 1.05). Begin with 3 × 30 s comfortable familiarization, with 60 s at habitual cadence between. Hold speed fixed. | Small changes may improve, leave unchanged or worsen oxygen cost. Reduced knee mechanical work is not metabolic savings. |
| Landing position | At least 3 reviewed contacts per visible leg before and after; compare same-leg median ankle–hip offset in percentage points of projected leg length. | A smaller forward offset describes a mechanical response, not proven lower braking or oxygen cost. Zero is not an ideal landing target. |
| Strike | Classify at least 3 distinct contacts per visible leg and preserve habitual contact during the cadence trial. | Switching heel-to-forefoot contact has no established economy advantage and may worsen short-term economy. |
| Torso posture | Record habitual projected angle; avoid imposing extra bend while testing cadence. If a runner deliberately forces a lean, compare comfortable relaxed posture. | More imposed lean can increase energy cost. A study condition is not a diagnosis or a penalty assigned from this torso angle. |
| Knee motion / recovery | Preserve natural movement; repeat 2 matched clips and record geometry and comfort. Do not force a locked knee, deeper bend, high-knee action or heel-to-butt kick. | These proxies do not identify an optimal angle or a reliable metabolic direction; larger/smaller is not automatically better. |
| Pelvis line (front/rear) | Repeat 2 clips with level, centred camera; add side view for rhythm/landing. | No personal energy penalty or strength prescription follows from this projected line. |

Two clips, 3 contacts, the 5% cadence test and its bout durations are product comparison rules, not universal performance norms or validated clinical thresholds. Measurements remain experimental and require visible landmark review. Running discomfort suppresses the trial recommendation; no rehabilitation is prescribed.

## Exact mechanical calculation

Let c be estimated steps/min and v speed in km/h. Trial cadence t = round(1.05c). Mean distance per step at baseline is 1000v/(60c); trial distance is 1000v/(60t). Relative change = 100(c/t − 1) percent. Use the rounded metronome target in the calculation, so the displayed change can differ slightly from 5%. This is a speed–cadence identity, not a stride-length measurement from calibrated imagery. Without speed, relative shortening is available but metres per step are not. Logging a matched trial requires recorded baseline speed.

## Response log and directional decisions

A logged comparison snapshots the recorded baseline speed, estimated/verified-by-runner cadence, settled heart rate if supplied, effort (0–10) and comfort. The runner enters date, observed trial cadence, speed, settled HR if available, effort and comfort, and attests matched conditions and at least 3 minutes in each observation. The introductory 30-second bouts are familiarization, not the observations used here. Three minutes does not prove metabolic steady state. The runner should use settled observations and the same final-minute window for HR/effort.

- Required: baseline effort/comfort/speed, valid date, trial speed within 0.2 km/h, observed cadence within 3 steps/min of the calculated target, explicit matched-condition attestation. These tolerances are product rules.
- A date can be logged once; delete it to correct values. Aggregate feedback counts distinct dates, not repeated clicks. Dates and observation conditions remain self-reported.
- Higher trial effort or uncomfortable running: return to habitual rhythm.
- Lower/equal effort but higher HR: mixed response; repeat before keeping a cue.
- Comfortable, no higher effort/HR, and at least one lower: promising response. Missing HR allows effort-only feedback, with HR change left null. Unchanged effort without HR cannot count as improvement.
- Last 3 distinct comparable days promising: promising repeated response; continue testing rather than claim energy savings.
- No clear response: keep habitual rhythm. Conflicting observations are not averaged into a reassuring score.

Feedback shows signed effort and HR differences. It never converts HR or effort percentages into oxygen-cost percentages. No statistical significance, calibrated uncertainty or personal metabolic benefit is asserted. Heat, fatigue, cardiac drift, wind, training state and trial order can confound comparisons. The runner can alternate condition order across sessions and repeat under matched conditions; this is not a controlled trial.

## Research and transfer boundaries

1. [Heiderscheit et al., 2011](https://pmc.ncbi.nlm.nih.gov/articles/PMC3022995/), step-rate manipulation: supports mechanical rationale for a small cadence trial at fixed speed. Knee energy absorption/work is not whole-body oxygen cost.
2. [Postural-lean intervention, 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11135760/): 16 runners, about 8% higher metabolic cost in the larger imposed postural-lean condition. Their postural-lean definition and controlled interventions differ from our 2D torso output; there is no 8% penalty model, per-degree coefficient, or automatic instruction to straighten every torso.
3. [Foot-strike meta-analysis](https://pubmed.ncbi.nlm.nih.gov/31823338/): no established habitual non-rearfoot economy advantage; a forced change may be detrimental initially.
4. [Biomechanics/economy systematic review, 2024](https://pubmed.ncbi.nlm.nih.gov/38446400/): observational associations do not define universal joint-angle or recovery targets. No personal coefficients are derived from correlations.
5. [Six-month feedback trial, 2024](https://onlinelibrary.wiley.com/doi/10.1111/sms.14565): average economy improvement 6.1% control and 7.7% feedback, with no significant between-group difference. These are group training outcomes, not the benefit of this app or of a particular form adjustment.

All personal economy-change fields remain null. Study effects are explicitly scoped to the study. Source references and decisions export with the report. There is no validated five-level automatic technique score, lab equivalence claim, or predicted race-time improvement.

## Verification and implementation

- dist/coaching.js: deterministic targets, decisions, input contract and response classification.
- dist/coaching-view.js: action table, per-feature targets and local trial workflow.
- tests/coaching.test.js: calculation invariants, unsupported and uncomfortable inputs, missing data, invalid/mismatched trial inputs, distinct-day evidence, adverse/mixed/unchanged/promising outcomes and null personal metabolic percentages.
- QA.md records browser checks and illustrative test-only artifacts. UI test HR/effort entries are not physiological data.
- The last 100 numeric trial records are saved in local browser storage under stride-trials-v1-VIEW. They are revalidated when restored; feedback filters to the current speed, target cadence and surface. Records can be removed individually or cleared using Clear saved trial history. If browser storage is unavailable, the app keeps the current entry in session memory and advises export. Annotated video images remain in session memory. No server upload or model training is introduced.
