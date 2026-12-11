# Wastewater Collection System Operator: review result (2026-12-10)

**Basis.** Illinois 35 Ill. Adm. Code Part 380 (collection systems) + general collection-system practice + federal CWA; no published per-topic weights.

## Counts

- 250 questions: 206 conceptual, 44 calculations.
- Difficulty: easy 67, medium 155, hard 28.
- Modules: Illinois collection operator certification rules 18, Collection system components and pipe materials 26, Gravity sewers, slope and flow 28, Manholes and appurtenances 16, Lift stations and pumps 34, Force mains 18, Cleaning and maintenance 22, Inspection, CCTV and condition assessment 18, Infiltration and inflow 18, Odor, corrosion and hydrogen sulfide control 18, Safety and confined space 21, Administration, records and regulations 13.
- Answer positions: A 63, B 62, C 62, D 63.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 21 (cue 19, distractor 2).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 2 items (93, 187).
- Re-review of the rewritten items: 1 flags (items 187).
- Cue flags left as recorded: items 6, 13, 14, 15, 27, 33, 36, 43, 45, 74, 78, 80, 82, 85, 89, 145, 157, 184, 204.

## Limits

- Covers the Illinois Wastewater Collection System Operator certification (35 Ill. Adm. Code Part 380) plus general collection-system practice (read 2026-12-10).
- IEPA publishes a Collection Systems exam but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
