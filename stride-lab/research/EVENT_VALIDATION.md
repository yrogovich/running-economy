# Automatic event-detection audit — 2026-11-16

## What the research can supply

- [FootNet, 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8351929/) predicts treadmill contact phases from a trained recurrent model using distal tibia velocity, ankle angle and foot-centre velocities. Those calibrated kinematic inputs differ from our normalized 2D image tracks. A direct checkpoint transplant would not inherit its reported accuracy.
- Its [Bath archive](https://researchdata.bath.ac.uk/965/) supplies processed input features, targets and force data. It is useful for the original pipeline, but does not directly validate our video-to-pose pipeline. No archive or checkpoint was installed in the app.
- [Reenalda et al., 2021](https://ris.utwente.nl/ws/portalfiles/portal/293251185/1_s2.0_S0021929021001998_main.pdf) tested peak downward pelvis velocity against force in treadmill running. Optical/inertial pelvis signals and filtering differ from the app’s projected hip midpoint. The study’s accuracy cannot be assigned to a differentiated 2D pose trace.
- A [2026 synchronized marker-based/markerless dataset](https://pubmed.ncbi.nlm.nih.gov/42457734/) includes running and could support a future validation route. Raw video access, event labels and compatibility have not been established. Full-text access was blocked during this audit; no data or model from it was used.
- The [2026 smartphone event paper](https://pubmed.ncbi.nlm.nih.gov/42614455/) studies perturbed walking. Walking performance is not evidence of running-event accuracy; it is not used as a running benchmark here.

## Reproducible feasibility check

Run `node research/audit_event_methods.mjs` against the existing native-frame export. It compares current ankle-based late-swing suggestions with an experimental projected-pelvis derivative rule on one public ten-second clip. The derivative prototype uses a centred five-sample moving average and central difference; it is explicitly not a reproduction of the 3D pelvis method.

Read `event-method-audit.json` for counts and candidate times. The nearest-candidate disagreement is large enough that the methods cannot be treated as interchangeable. It is NOT a timing-error measurement: there is no independent event truth for this clip. This check does not establish which detector is correct and does not justify an automatic initial-contact claim.

## Reference-event evaluation contract

Run:

```
python3 research/event_validation.py research/event-validation-example.json /tmp/event-result.json
python3 research/test_event_validation.py
```

The bundled example is entirely synthetic. Its metrics test the evaluator, not the app’s detection accuracy. Deployment approval always remains false.

For actual evaluation, supply pseudonymous runner/trial codes, detector events and explicit reference events on a common video clock. `offsetToVideoSeconds` means add this value to reference time to obtain video time. Preserve the annotation/force acquisition method, protocol, camera rate and synchronization evidence outside the JSON alongside the data. Do not silently call a candidate or app-generated timestamp “reference”.

Reference methods are `force`, `expert_video`, or `synthetic`; each requires explicit reviewed attestation. The evaluator does not verify that attestation. Force events and expert frame labels are different reference standards and must be reported separately.

Specify event kind (`initial_contact` or `toe_off`) and leg. Set the tolerance before opening held-out test results. The example’s 33 ms is just a software fixture setting, not a clinical acceptance criterion. Use a justified tolerance for the acquisition/reference uncertainty and intended use.

Within each trial/leg/event kind, order-preserving matching maximizes one-to-one matches, then minimizes total absolute timing difference. Duplicate predictions cannot match one reference twice. Outputs include TP/FP/FN, precision, recall, F1, matched-only MAE, signed bias and RMSE. Inspect missed/extra events alongside timing error; a detector can otherwise look accurate by producing only easy events. Runner-level averages prevent a long trial from dominating a participant’s summary, but no clinical acceptability is inferred.

Use independent runners for training/tuning/test and do not tune event thresholds on the evaluation set. Report camera-view, speed, strike-category and occlusion failures. Validate timing against independent annotations first, and force-synchronized events before claiming laboratory contact accuracy. Then validate foot-strike category and joint angles separately; timing validity alone does not validate biomechanics.


## Source access findings, 2026-11-16

[BioCV](https://researchdata.bath.ac.uk/1258/) is a strong force/video reference candidate but requires an access request and agreement to terms; neither was performed. The [open synchronized release, latest record 19720803](https://zenodo.org/records/19720803) was inspected using HTTP ZIP ranges. Its two data archives contain TRC/CSV coordinates and no raw video. One matching running-named pair was inspected as text. This does not establish raw-video access, camera calibration compatibility or automatic temporal alignment. Provenance and indexes are retained under research/validation-sources.

The app now contains a separately labelled experimental knee-extension phase estimator inspired by a [2026 thesis](https://dspace.vut.cz/server/api/core/bitstreams/a0b4c946-9a0c-443e-a8d5-21453ef67f37/content). It is an independent simplified implementation without transfer of source accuracy. Prototype events have confirmed=false and are excluded from reviewed-contact summaries. They can be evaluated by this contract once independent references are available.
