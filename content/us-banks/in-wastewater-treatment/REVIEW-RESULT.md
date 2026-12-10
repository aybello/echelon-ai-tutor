# Indiana Wastewater Treatment Operator (municipal classes I-SP to IV): review result (2026-12-10)

**Basis.** Indiana 327 IAC 5-23 + general wastewater treatment practice + federal CWA; no published per-topic weights.

## Counts

- 250 questions: 188 conceptual, 62 calculations.
- Difficulty: easy 59, medium 153, hard 38.
- Modules: Indiana wastewater operator certification rules 20, Preliminary and primary treatment 27, Activated sludge 39, Fixed-film: trickling filters and RBCs 21, Lagoons and ponds 19, Disinfection and dechlorination 25, Nutrient removal 17, Solids thickening, digestion and dewatering 27, Monitoring, process control and NPDES 21, Laboratory 19, Safety 15.
- Answer positions: A 63, B 63, C 62, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 12 (cue 7, ambiguous 3, distractor 2).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 5 items (6, 13, 39, 124, 187).
- Re-review of the rewritten items: 2 flags (items 6, 187).
- Cue flags left as recorded: items 1, 9, 40, 41, 45, 62, 148.

## Limits

- Covers Indiana municipal wastewater treatment operators (classes I-SP to IV) under 327 IAC 5-23 plus general practice (read 2026-12-10). Indiana classifies collection within the treatment facility (no separate collection license). Industrial classes are not separately targeted.
- IDEM publishes grade structures but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
