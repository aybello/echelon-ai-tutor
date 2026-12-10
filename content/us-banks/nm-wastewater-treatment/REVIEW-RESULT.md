# New Mexico Public Wastewater Facility Operator (practice bank): review result (2026-12-10)

**Basis.** New Mexico 20.7.4 NMAC Public Wastewater Facility Need-to-Know criteria (WW2 guidebook, 16 content areas) + general wastewater treatment practice + federal CWA secondary treatment.

## Counts

- 250 questions: 186 conceptual, 64 calculations.
- Difficulty: easy 62, medium 155, hard 33.
- Modules: New Mexico wastewater operator certification rules 14, General wastewater facility operation 16, Plant pretreatment and preliminary treatment 18, Primary sedimentation 14, Trickling filters 22, Wastewater treatment ponds and lagoons 18, Disinfection and dechlorination 22, Effluent polishing 8, Solids digestion and handling 18, Mechanical systems and pumps 26, Collection systems 22, Laboratory procedures 15, Cross-connection control 7, Sampling, reporting and regulations 13, Safety 17.
- Answer positions: A 63, B 62, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 8 (cue 5, ambiguous 2, distractor 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 3 items (6, 77, 86).
- Re-review of the rewritten items: 1 flags (items 86).
- Cue flags left as recorded: items 9, 10, 29, 113, 157.

## Limits

- Covers New Mexico Public Wastewater Facility (wastewater treatment) operation, organized by the NMED WW2 Need-to-Know content areas (16 areas, read 2026-12-10). Higher WW levels are not separately targeted.
- Module sizes scale the published WW2 content-area counts. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
