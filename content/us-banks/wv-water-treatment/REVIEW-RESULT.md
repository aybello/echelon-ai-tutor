# Water Treatment Operator: review result (2026-12-10)

**Basis.** West Virginia W. Va. Code 16-1-9G + general practice + federal SDWA; no published per-topic weights.

## Counts

- 250 questions: 190 conceptual, 60 calculations.
- Difficulty: easy 60, medium 155, hard 35.
- Modules: West Virginia operator certification rules 20, Source water and water quality 22, Coagulation, flocculation and sedimentation 30, Filtration 31, Disinfection and CT 33, Corrosion control, fluoridation and softening 25, Iron, manganese and specialized treatment 21, Chemical feed and process control 25, Monitoring, regulations and reporting 17, Laboratory 13, Safety 13.
- Answer positions: A 63, B 62, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 16 (cue 11, ambiguous 3, distractor 2).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 5 items (23, 56, 61, 137, 188).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 6, 18, 35, 40, 67, 97, 106, 114, 127, 182, 184.

## Limits

- Covers West Virginia water treatment operators under W. Va. Code 16-1-9G plus general practice (read 2026-12-10). WV administers its own certification exam.
- WV publishes certification levels but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
