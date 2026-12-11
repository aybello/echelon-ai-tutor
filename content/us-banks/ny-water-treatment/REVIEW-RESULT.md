# Water Treatment Operator (surface & groundwater): review result (2026-12-10)

**Basis.** New York 10 NYCRR Subpart 5-4 + general drinking water treatment practice + federal SDWA; no published per-topic weights.

## Counts

- 250 questions: 190 conceptual, 60 calculations.
- Difficulty: easy 60, medium 156, hard 34.
- Modules: New York water operator certification rules 20, Source water and water quality 22, Coagulation, flocculation and sedimentation 30, Filtration 31, Disinfection and CT 33, Corrosion control, fluoridation and softening 25, Iron, manganese and specialized treatment 21, Chemical feed and process control 25, Monitoring, regulations and reporting 17, Laboratory 13, Safety 13.
- Answer positions: A 63, B 63, C 62, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 20 of 21.
- Unplanted flags: 19 (cue 15, ambiguous 2, distractor 2).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 4 items (59, 90, 165, 215).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 6, 10, 11, 13, 14, 25, 61, 88, 95, 96, 150, 151, 159, 162, 164.

## Limits

- Covers New York water treatment operators (surface & groundwater) under NYSDOH 10 NYCRR Subpart 5-4 plus general practice (read 2026-12-10). NY wastewater is a separate NYSDEC/ABC program.
- NYSDOH publishes grade structures but not per-topic exam weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
