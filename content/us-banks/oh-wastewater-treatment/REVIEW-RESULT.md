# Water Reclamation (Wastewater Treatment) Operator: review result (2026-12-10)

**Basis.** Ohio OAC 3745-7 + WPI/ABC Need-to-Know Criteria (wastewater treatment) + general operator practice.

## Counts

- 250 questions: 188 conceptual, 62 calculations.
- Difficulty: easy 59, medium 159, hard 32.
- Modules: Ohio operator certification rules 20, Preliminary and primary treatment 27, Activated sludge 39, Fixed-film: trickling filters and RBCs 21, Lagoons and ponds 19, Disinfection and dechlorination 25, Nutrient removal 17, Solids thickening, digestion and dewatering 27, Monitoring, process control and NPDES 21, Laboratory 19, Safety 15.
- Answer positions: A 62, B 62, C 63, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 11 (cue 6, ambiguous 3, distractor 1, factual 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 5 items (31, 54, 111, 123, 186).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 7, 18, 19, 45, 81, 97.

## Limits

- Covers Ohio Water Reclamation (wastewater treatment) operators, aligned to the WPI/ABC Need-to-Know task domains and Ohio Admin. Code Chapter 3745-7 (read 2026-12-10). Ohio administers the standardized WPI/ABC exam (100 scored multiple-choice questions, 180 minutes).
- Module sizes follow the WPI/ABC task domains and general practice; no numeric passing score is stated in items. Not affiliated with WPI/ABC or Ohio EPA.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
