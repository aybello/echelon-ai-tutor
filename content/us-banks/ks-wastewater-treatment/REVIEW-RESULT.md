# Kansas Wastewater Operator (Small, Class 1-4): review result (2026-12-10)

**Basis.** Kansas K.A.R. Article 28-16 (wastewater) + general wastewater treatment practice + federal CWA; no published per-topic weights.

## Counts

- 250 questions: 188 conceptual, 62 calculations.
- Difficulty: easy 58, medium 155, hard 37.
- Modules: Kansas operator certification rules 20, Preliminary and primary treatment 27, Activated sludge 39, Fixed-film: trickling filters and RBCs 21, Lagoons and ponds 19, Disinfection and dechlorination 25, Nutrient removal 17, Solids thickening, digestion and dewatering 27, Monitoring, process control and NPDES 21, Laboratory 19, Safety 15.
- Answer positions: A 62, B 63, C 62, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 20 of 21.
- Unplanted flags: 20 (cue 15, ambiguous 2, distractor 2, factual 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 5 items (5, 12, 134, 151, 162).
- Re-review of the rewritten items: 2 flags (items 134, 151).
- Cue flags left as recorded: items 7, 9, 16, 41, 45, 118, 126, 129, 130, 143, 153, 155, 156, 157, 166.

## Limits

- Covers Kansas wastewater operators (Small, Class 1-4) under K.A.R. Article 28-16 plus general practice (read 2026-12-10). KDHE state exam.
- KDHE publishes class structures but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
