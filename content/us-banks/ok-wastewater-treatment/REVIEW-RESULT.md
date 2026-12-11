# Oklahoma Wastewater Works (Treatment) Operator (A-D): review result (2026-12-10)

**Basis.** Oklahoma OAC Title 252 Chapter 710 + general practice + federal CWA; no published per-topic weights.

## Counts

- 250 questions: 188 conceptual, 62 calculations.
- Difficulty: easy 58, medium 150, hard 42.
- Modules: Oklahoma operator certification rules 20, Preliminary and primary treatment 27, Activated sludge 39, Fixed-film: trickling filters and RBCs 21, Lagoons and ponds 19, Disinfection and dechlorination 25, Nutrient removal 17, Solids thickening, digestion and dewatering 27, Monitoring, process control and NPDES 21, Laboratory 19, Safety 15.
- Answer positions: A 63, B 62, C 62, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 20 of 21.
- Unplanted flags: 19 (cue 14, ambiguous 3, factual 1, distractor 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 5 items (38, 79, 136, 189, 231).
- Re-review of the rewritten items: 1 flags (items 136).
- Cue flags left as recorded: items 3, 4, 11, 14, 15, 18, 90, 91, 95, 101, 134, 139, 146, 178.

## Limits

- Covers Oklahoma wastewater works (treatment) operators (levels A-D) under OAC Title 252 Chapter 710 plus general practice (read 2026-12-10). OK DEQ state exam.
- DEQ publishes study guides but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
