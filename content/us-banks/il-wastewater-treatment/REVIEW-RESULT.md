# Wastewater Treatment Plant Operator, Class 1-4: review result (2026-12-10)

**Basis.** Illinois 35 Ill. Adm. Code Part 380 + general wastewater treatment practice + federal CWA; no published per-topic weights.

## Counts

- 250 questions: 188 conceptual, 62 calculations.
- Difficulty: easy 58, medium 156, hard 36.
- Modules: Illinois wastewater operator certification rules 20, Preliminary and primary treatment 27, Activated sludge 39, Fixed-film: trickling filters and RBCs 21, Lagoons and ponds 19, Disinfection and dechlorination 25, Nutrient removal 17, Solids thickening, digestion and dewatering 27, Monitoring, process control and NPDES 21, Laboratory 19, Safety 15.
- Answer positions: A 63, B 62, C 62, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 16 (cue 9, distractor 5, ambiguous 2).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 7 items (47, 55, 93, 98, 130, 161, 177).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 4, 9, 11, 41, 65, 75, 94, 183, 235.

## Limits

- Covers Illinois municipal Wastewater Treatment Plant Operators Class 1-4 (35 Ill. Adm. Code Part 380) plus general wastewater treatment practice (read 2026-12-10). Industrial categories (Class K, water-remediation) are not separately targeted.
- IEPA publishes class structures but not per-topic exam weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
