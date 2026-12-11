# Louisiana Wastewater Treatment Operator (Class 1-4): review result (2026-12-10)

**Basis.** Louisiana LDH five-category framework (Classes 1-4) + general practice + federal CWA; no published per-topic weights.

## Counts

- 250 questions: 188 conceptual, 62 calculations.
- Difficulty: easy 59, medium 157, hard 34.
- Modules: Louisiana operator certification rules 20, Preliminary and primary treatment 27, Activated sludge 39, Fixed-film: trickling filters and RBCs 21, Lagoons and ponds 19, Disinfection and dechlorination 25, Nutrient removal 17, Solids thickening, digestion and dewatering 27, Monitoring, process control and NPDES 21, Laboratory 19, Safety 15.
- Answer positions: A 62, B 63, C 62, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 12 (cue 11, distractor 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 1 items (24).
- Re-review of the rewritten items: 1 flags (items 24).
- Cue flags left as recorded: items 11, 42, 60, 74, 96, 97, 124, 146, 167, 174, 177.

## Limits

- Covers Louisiana wastewater treatment operators (Class 1-4) under the LDH Operator Certification Program plus general practice (read 2026-12-10).
- LDH publishes categories/classes but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
