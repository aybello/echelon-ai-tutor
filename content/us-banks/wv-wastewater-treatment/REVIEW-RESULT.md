# Wastewater Treatment Works Operator: review result (2026-12-10)

**Basis.** West Virginia W. Va. Code 16-1-9G + general wastewater practice + federal CWA; no published per-topic weights.

## Counts

- 250 questions: 188 conceptual, 62 calculations.
- Difficulty: easy 57, medium 158, hard 35.
- Modules: West Virginia operator certification rules 20, Preliminary and primary treatment 27, Activated sludge 39, Fixed-film: trickling filters and RBCs 21, Lagoons and ponds 19, Disinfection and dechlorination 25, Nutrient removal 17, Solids thickening, digestion and dewatering 27, Monitoring, process control and NPDES 21, Laboratory 19, Safety 15.
- Answer positions: A 63, B 63, C 62, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 20 of 21.
- Unplanted flags: 24 (cue 22, ambiguous 2).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 2 items (79, 215).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 2, 4, 6, 12, 13, 16, 17, 18, 49, 58, 59, 74, 90, 91, 115, 143, 154, 159, 165, 175, 181, 213.

## Limits

- Covers West Virginia wastewater treatment works operators under W. Va. Code 16-1-9G plus general practice (read 2026-12-10). WV DEP administers its own certification exam.
- WV publishes certification levels but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
