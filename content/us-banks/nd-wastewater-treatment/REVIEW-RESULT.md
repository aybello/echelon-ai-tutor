# North Dakota Wastewater Treatment Plant Operator: review result (2026-12-10)

**Basis.** North Dakota NDAC Article 33.1-19 + general practice + federal CWA; no published per-topic weights.

## Counts

- 250 questions: 188 conceptual, 62 calculations.
- Difficulty: easy 59, medium 160, hard 31.
- Modules: North Dakota operator certification rules 20, Preliminary and primary treatment 27, Activated sludge 39, Fixed-film: trickling filters and RBCs 21, Lagoons and ponds 19, Disinfection and dechlorination 25, Nutrient removal 17, Solids thickening, digestion and dewatering 27, Monitoring, process control and NPDES 21, Laboratory 19, Safety 15.
- Answer positions: A 63, B 62, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 10 (cue 6, ambiguous 3, distractor 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 4 items (9, 48, 113, 117).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 5, 6, 47, 74, 83, 119.

## Limits

- Covers North Dakota wastewater treatment plant operators under NDAC Article 33.1-19 plus general practice (read 2026-12-10). ND DEQ state exam.
- DEQ publishes class structures but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
