# Utah Water Treatment Operator, Grades I-IV (practice bank): review result (2026-12-10)

**Basis.** Utah R309-300 + general drinking water treatment operation + federal SDWA; Utah publishes no treatment exam outline.

## Counts

- 250 questions: 175 conceptual, 75 calculations.
- Difficulty: easy 55, medium 156, hard 39.
- Modules: Utah certification rules 24, Source water and water quality 24, Coagulation and flocculation 24, Sedimentation and clarification 20, Filtration 32, Groundwater and specialized treatment 28, Disinfection and CT 28, Chemical feed and process control 24, Monitoring and regulations 15, Safety 12, Water treatment math 19.
- Answer positions: A 63, B 63, C 62, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 21 (cue 14, ambiguous 5, factual 1, distractor 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 7 items (5, 20, 43, 46, 49, 91, 174).
- Re-review of the rewritten items: 1 flags (items 20).
- Cue flags left as recorded: items 26, 36, 40, 45, 56, 63, 67, 86, 104, 123, 130, 150, 159, 166.

## Limits

- Narrow bank: Utah publishes no treatment exam content outline, so operations items are general drinking water treatment practice at Grade I-IV depth, not a verified Utah blueprint. Rule items use R309-300 (Cornell copy) and the Utah DDW pages.
- Surface and groundwater treatment are covered together since Utah's treatment discipline is not split by source in the certificate.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
