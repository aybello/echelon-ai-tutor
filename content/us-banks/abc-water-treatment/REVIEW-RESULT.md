# WPI/ABC Water Treatment Operator (multi-state reference): review result (2026-12-10)

**Basis.** WPI/ABC Water Treatment Need-to-Know Criteria + general drinking water treatment practice + federal SDWA.

## Counts

- 250 questions: 190 conceptual, 60 calculations.
- Difficulty: easy 60, medium 158, hard 32.
- Modules: WPI/ABC program overview 16, Source water and water quality 21, Coagulation, flocculation and sedimentation 31, Filtration 31, Disinfection and CT 35, Corrosion control, fluoridation and softening 25, Iron, manganese and specialized treatment 21, Chemical feed and process control 27, Monitoring, regulations and reporting 17, Laboratory 13, Safety 13.
- Answer positions: A 63, B 62, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 20 of 21.
- Unplanted flags: 22 (cue 17, ambiguous 3, distractor 1, factual 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 5 items (52, 88, 94, 139, 249).
- Re-review of the rewritten items: 2 flags (items 88, 139).
- Cue flags left as recorded: items 2, 4, 6, 14, 27, 28, 45, 47, 54, 83, 90, 91, 127, 137, 146, 153, 156.

## Limits

- Multi-state reference bank aligned to the WPI/ABC water treatment Need-to-Know task domains and general operator practice (read 2026-12-10). It contains no state-specific rules; adopting states add their own licensing rules and (via the WPI Program-Specific Module) up to 10-20 local questions.
- Module sizes follow the WPI/ABC task domains; no numeric passing score is stated in items. Not affiliated with or endorsed by Water Professionals International.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
