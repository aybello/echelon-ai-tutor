# Municipal Wastewater Treatment Operator, Class A-D: review result (2026-12-10)

**Basis.** Michigan Part 41 of NREPA (1994 PA 451) + general wastewater treatment practice + federal CWA; no published per-topic weights.

## Counts

- 250 questions: 188 conceptual, 62 calculations.
- Difficulty: easy 59, medium 155, hard 36.
- Modules: Michigan wastewater operator certification rules 20, Preliminary and primary treatment 27, Activated sludge 39, Fixed-film: trickling filters and RBCs 21, Lagoons and ponds 19, Disinfection and dechlorination 25, Nutrient removal 17, Solids thickening, digestion and dewatering 27, Monitoring, process control and NPDES 21, Laboratory 19, Safety 15.
- Answer positions: A 62, B 63, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 16 (cue 12, distractor 3, factual 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 4 items (15, 23, 127, 169).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 4, 5, 10, 12, 13, 18, 37, 40, 67, 137, 150, 170.

## Limits

- Covers Michigan municipal wastewater treatment operators Class A-D under Part 41 of NREPA (1994 PA 451) plus general practice (read 2026-12-10). Michigan Class A/B municipal exams are essay-format; this multiple-choice bank best fits Class C/D and general preparation. Industrial wastewater (Levels 1-3) is not separately targeted.
- EGLE publishes class structures but not per-topic exam weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
