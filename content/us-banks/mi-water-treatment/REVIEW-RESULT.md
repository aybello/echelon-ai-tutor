# Water Treatment Operator (limited and complete treatment): review result (2026-12-10)

**Basis.** Michigan 1976 PA 399 + general drinking water treatment practice + federal SDWA; no published per-topic weights.

## Counts

- 250 questions: 190 conceptual, 60 calculations.
- Difficulty: easy 60, medium 157, hard 33.
- Modules: Michigan drinking water operator certification rules 20, Source water and water quality 22, Coagulation, flocculation and sedimentation 30, Filtration 31, Disinfection and CT 33, Corrosion control, fluoridation and softening 25, Iron, manganese and specialized treatment 21, Chemical feed and process control 25, Monitoring, regulations and reporting 17, Laboratory 13, Safety 13.
- Answer positions: A 63, B 62, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 20 of 21.
- Unplanted flags: 18 (cue 14, distractor 2, ambiguous 2).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 4 items (68, 110, 188, 213).
- Re-review of the rewritten items: 1 flags (items 188).
- Cue flags left as recorded: items 2, 6, 14, 17, 18, 20, 54, 82, 86, 104, 129, 132, 154, 180.

## Limits

- Covers Michigan drinking water treatment operators (limited and complete treatment) under the Safe Drinking Water Act (1976 PA 399) plus general practice (read 2026-12-10).
- EGLE publishes class structures but not per-topic exam weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
