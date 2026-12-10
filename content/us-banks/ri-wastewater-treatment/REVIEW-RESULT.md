# Wastewater Treatment Facility Operator: review result (2026-12-10)

**Basis.** Rhode Island R.I. Gen. Laws 42-17.4 + general wastewater practice + federal CWA; no published per-topic weights.

## Counts

- 250 questions: 188 conceptual, 62 calculations.
- Difficulty: easy 59, medium 155, hard 36.
- Modules: Rhode Island operator certification rules 20, Preliminary and primary treatment 27, Activated sludge 39, Fixed-film: trickling filters and RBCs 21, Lagoons and ponds 19, Disinfection and dechlorination 25, Nutrient removal 17, Solids thickening, digestion and dewatering 27, Monitoring, process control and NPDES 21, Laboratory 19, Safety 15.
- Answer positions: A 63, B 62, C 62, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 12 (cue 8, factual 2, distractor 1, ambiguous 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 4 items (122, 177, 179, 247).
- Re-review of the rewritten items: 2 flags (items 122, 179).
- Cue flags left as recorded: items 2, 5, 93, 96, 127, 167, 168, 170.

## Limits

- Covers Rhode Island wastewater treatment facility operators under R.I. Gen. Laws 42-17.4 (RI DEM Board) plus general practice (read 2026-12-10). RI drinking water operators use the separate WPI/ABC exam.
- The RI Board publishes grades but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
