# Minnesota Wastewater Facility Operator (Class A-D): review result (2026-12-10)

**Basis.** Minnesota Minn. R. ch. 9400 + general wastewater treatment practice + federal CWA; no published per-topic weights.

## Counts

- 250 questions: 188 conceptual, 62 calculations.
- Difficulty: easy 58, medium 157, hard 35.
- Modules: Minnesota wastewater operator certification rules 20, Preliminary and primary treatment 27, Activated sludge 37, Fixed-film: trickling filters and RBCs 21, Stabilization ponds and lagoons 23, Disinfection and dechlorination 25, Nutrient removal 17, Solids thickening, digestion and dewatering 25, Monitoring, process control and NPDES 21, Laboratory 19, Safety 15.
- Answer positions: A 62, B 63, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 20 of 21.
- Unplanted flags: 18 (cue 12, distractor 4, ambiguous 2).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 6 items (4, 12, 43, 93, 141, 167).
- Re-review of the rewritten items: 1 flags (items 12).
- Cue flags left as recorded: items 13, 17, 18, 25, 27, 37, 40, 49, 127, 129, 162, 181.

## Limits

- Covers Minnesota wastewater facility operators (Class A-D) under Minn. R. ch. 9400 plus general practice (read 2026-12-10). MPCA state exam.
- MPCA publishes class structures but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
