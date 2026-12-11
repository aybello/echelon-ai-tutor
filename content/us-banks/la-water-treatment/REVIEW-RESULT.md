# Louisiana Water Treatment Operator (Class 1-4): review result (2026-12-10)

**Basis.** Louisiana LDH five-category framework (Classes 1-4) + general practice + federal SDWA; no published per-topic weights.

## Counts

- 250 questions: 190 conceptual, 60 calculations.
- Difficulty: easy 60, medium 157, hard 33.
- Modules: Louisiana operator certification rules 20, Source water and water quality 22, Coagulation, flocculation and sedimentation 30, Filtration 31, Disinfection and CT 33, Corrosion control, fluoridation and softening 25, Iron, manganese and specialized treatment 21, Chemical feed and process control 25, Monitoring, regulations and reporting 17, Laboratory 13, Safety 13.
- Answer positions: A 63, B 62, C 62, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 14 (cue 11, ambiguous 3).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 3 items (11, 214, 218).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 4, 18, 27, 79, 86, 94, 97, 102, 108, 123, 161.

## Limits

- Covers Louisiana water treatment operators (Class 1-4 by population) under the LDH Operator Certification Program plus general practice (read 2026-12-10).
- LDH publishes categories/classes but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
