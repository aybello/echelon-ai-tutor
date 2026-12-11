# Nebraska Water Treatment Operator (practice bank): review result (2026-12-10)

**Basis.** Nebraska Title 179 Chapter 10 + general drinking water treatment operation + federal SDWA; Nebraska publishes no treatment exam outline.

## Counts

- 250 questions: 175 conceptual, 75 calculations.
- Difficulty: easy 55, medium 161, hard 34.
- Modules: Nebraska licensing rules 24, Source water and water quality 22, Coagulation and flocculation 25, Sedimentation and clarification 21, Filtration 31, Groundwater and specialized treatment 27, Disinfection and CT 29, Chemical feed and process control 25, Monitoring and regulations 16, Safety 11, Water treatment math 19.
- Answer positions: A 62, B 63, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 11 (cue 8, ambiguous 2, distractor 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 3 items (144, 160, 162).
- Re-review of the rewritten items: 0 flags.
- Cue flags left as recorded: items 15, 16, 25, 55, 103, 115, 135, 150.

## Limits

- Covers Nebraska water treatment operation using the Title 179 Chapter 10 licensing framework plus general drinking water treatment operation. Nebraska publishes no treatment exam content outline, so operations items are general practice.
- Companion bank ne-water-operator-grade-iv is distribution-focused; this bank targets the treatment stream. No per-topic weights or numeric passing score are claimed.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
