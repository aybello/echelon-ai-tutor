# Biological Wastewater Treatment Operator, Grades WW-1 to WW-4: review result (2026-12-10)

**Basis.** North Carolina 15A NCAC 08G + 90A Art. 3 + general operator practice + federal CWA; no published per-topic weights.

## Counts

- 250 questions: 188 conceptual, 62 calculations.
- Difficulty: easy 59, medium 156, hard 35.
- Modules: North Carolina wastewater operator certification rules 20, Preliminary and primary treatment 27, Activated sludge 39, Fixed-film: trickling filters and RBCs 21, Lagoons and ponds 19, Disinfection and dechlorination 25, Nutrient removal 17, Solids thickening, digestion and dewatering 27, Monitoring, process control and NPDES 21, Laboratory 19, Safety 15.
- Answer positions: A 63, B 63, C 62, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 17 (cue 13, ambiguous 3, factual 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 4 items (106, 140, 141, 232).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 12, 13, 14, 25, 30, 31, 36, 68, 78, 84, 89, 93, 97.

## Limits

- Covers North Carolina biological wastewater treatment (WW-1 to WW-4) operators, organized by the NC certification framework (15A NCAC 08G) plus general operator practice (read 2026-12-10).
- NC publishes Commission-approved study guides but not per-topic exam weights, so module sizes are chosen for coverage. No numeric passing score is stated in items. Not affiliated with or endorsed by NC DEQ.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
