# WPI/ABC Wastewater Treatment Operator (multi-state reference): review result (2026-12-10)

**Basis.** WPI/ABC Wastewater Treatment Need-to-Know Criteria + general wastewater practice + federal CWA.

## Counts

- 250 questions: 188 conceptual, 62 calculations.
- Difficulty: easy 58, medium 158, hard 34.
- Modules: WPI/ABC program overview 16, Preliminary and primary treatment 28, Activated sludge 40, Fixed-film: trickling filters and RBCs 22, Lagoons and ponds 20, Disinfection and dechlorination 25, Nutrient removal 17, Solids thickening, digestion and dewatering 27, Monitoring, process control and NPDES 21, Laboratory 19, Safety 15.
- Answer positions: A 62, B 62, C 63, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 20 of 21.
- Unplanted flags: 12 (cue 8, ambiguous 2, distractor 2).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 4 items (78, 81, 124, 140).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 11, 20, 41, 46, 101, 145, 162, 172.

## Limits

- Multi-state reference bank aligned to the WPI/ABC wastewater treatment Need-to-Know task domains and general operator practice (read 2026-12-10). It contains no state-specific rules; adopting states add their own licensing rules and (via the WPI Program-Specific Module) up to 10-20 local questions.
- Module sizes follow the WPI/ABC task domains; no numeric passing score is stated in items. Not affiliated with or endorsed by Water Professionals International.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
